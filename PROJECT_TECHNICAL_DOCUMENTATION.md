# Sahayak Web - Technical Project Documentation

## 1. Project Overview

Sahayak Web is a smart public transport web application focused on PMPML bus travel in Pune/Maharashtra. It combines passenger-facing trip tools, driver-side live bus broadcasting, Firebase authentication, Firebase Realtime Database storage, map-based transit visibility, ticket booking simulation, and AI-powered multilingual assistance.

The application is built as a mobile-first React app displayed inside a fixed phone-like viewport. It is designed around two user roles:

- Passenger: search routes, book tickets, track buses, find nearest stops, use AI assistance, and view rewards.
- Driver: go on duty, share live GPS, update passenger crowd count, and send SOS alerts.

The frontend is a Create React App project. The backend is a Node.js/Express API used to protect AI provider keys and proxy requests to Groq and Sarvam AI.

## 2. Repository Structure

```text
sahayak-web/
  src/
    App.js                         Main app shell, role flow, home, rewards, driver panel
    index.js                       React entry point
    index.css                      Global mobile UI styling and design tokens
    screens/
      Login.js                     Firebase phone OTP login and profile setup
      LiveMap.js                   Real-time Leaflet bus map
      NearestStop.js               GPS-based nearest bus stop finder
      Tickets.js                   Ticket booking and ticket history flow
      VoiceChat.js                 AI chat, speech input, AI call, TTS
    components/
      HomeMiniMap.js               Non-interactive mini map on home screen
    firebase/
      config.js                    Firebase app, auth, Realtime DB helpers
    constants/
      data.js                      Route utilities, mock UI data, fare logic
      routeData.js                 Generated PMPML route dataset and route search helpers
      busStops.js                  5,598 PMPML stop coordinates and nearest-stop helpers
      busDepots.js                 Depot coordinate data
      timetableData.js             Timetable lookup data and next-departure helpers
    assets/
      *.png                        App visuals
  backend/
    server.js                      Express server bootstrap
    routes/
      chat.js                      Groq-compatible chat proxy
      voice.js                     Sarvam STT/TTS proxy
    middleware/
      rateLimiter.js               API rate limiting
    Procfile                       Deployment start command
  Dataset/
    BusRoutes.csv                  Source route CSV, 1,030 route rows plus header
    Busstops.kml                   Source stop coordinates
    Busdepots.kml                  Source depot coordinates
    PMPML_Bus_Timetable.pdf        Source timetable PDF
  firebase.json                    Firebase Hosting and database config
  database.rules.json              Firebase Realtime Database security rules
  package.json                     Frontend dependencies and scripts
  backend/package.json             Backend dependencies and scripts
```

`build/`, `node_modules/`, and `backend/node_modules/` are generated/installed artifacts and are not part of the authored application logic.

## 3. Technology Stack

Frontend:

- React 19 with Create React App (`react-scripts`)
- React DOM
- React Router dependency installed, though the current app uses state-driven screen switching instead of route URLs
- Leaflet and React Leaflet for maps
- Firebase JS SDK for Auth and Realtime Database
- Lucide React for icons
- Browser Web APIs: Geolocation, SpeechRecognition/webkitSpeechRecognition, SpeechSynthesis, Audio

Backend:

- Node.js >= 18
- Express 4
- CORS
- Helmet
- dotenv
- express-rate-limit
- multer for in-memory audio upload handling
- Native/fetch-compatible HTTP calls to external AI APIs

External services:

- Firebase Authentication for phone number OTP login
- Firebase Realtime Database for users, buses, tickets, and SOS records
- Firebase Hosting for static frontend deployment
- Groq OpenAI-compatible chat completions API
- Sarvam AI speech-to-text and text-to-speech APIs
- OpenStreetMap tiles and Carto basemap tiles through Leaflet
- QR Server API for generated ticket QR images

## 4. Application Flow

The main flow is controlled in `src/App.js`.

1. App starts and waits for Firebase auth state.
2. If there is no authenticated user, `LoginScreen` is rendered.
3. Once logged in, the user chooses a role:
   - Passenger
   - Driver
4. Driver role opens `DriverScreen`.
5. Passenger role opens a tab-based app:
   - Home
   - Live Map
   - Tickets
   - Voice Chat
   - Rewards
6. A notifications screen is available from home through local state.

The project does not currently use URL-based routing. Navigation is handled through React state such as `activeTab`, `screen`, and `role`.

## 5. Authentication and User Profile

File: `src/screens/Login.js`

Authentication uses Firebase phone auth:

- User enters a 10-digit Indian mobile number.
- App prepends `+91` unless the number already includes it.
- Invisible Firebase reCAPTCHA is initialized with `RecaptchaVerifier`.
- OTP is sent through `signInWithPhoneNumber`.
- OTP input is split into six individual boxes.
- After OTP confirmation:
  - Existing users are loaded from `users/{uid}`.
  - New users are sent to a name collection step.

New user profile data written to Firebase:

```json
{
  "name": "User name",
  "phone": "+91...",
  "ecoPoints": 0,
  "co2Saved": 0,
  "joinedAt": 1710000000000
}
```

The app uses `onAuthStateChanged` in `App.js` to restore sessions and read the user's saved name from Firebase.

## 6. Passenger Features

### 6.1 Home Screen

Implemented inside `src/App.js`.

The home screen includes:

- Personalized greeting using Firebase user data.
- Quick access to bus search and booking.
- Live nearby bus preview through `HomeMiniMap`.
- Route and trip summary cards.
- Stats such as CO2 saved, bus trips, distance, and calories.
- Notification entry point.
- Quick navigation to major tabs.

`HomeMiniMap.js` uses React Leaflet in a non-interactive mode. It displays:

- Current user position if browser geolocation succeeds.
- Live bus dots from Firebase live bus data.
- Crowd-color coding:
  - Green for low crowd
  - Orange for medium crowd
  - Red for high crowd

### 6.2 Live Bus Map

File: `src/screens/LiveMap.js`

The live map is one of the core features. It uses:

- `MapContainer`, `TileLayer`, `Marker`, and `Popup` from React Leaflet
- OpenStreetMap tiles
- Firebase listener for `buses`
- Browser geolocation for the passenger's current position
- PMPML bus stop and depot datasets

What it shows:

- Active buses broadcast by drivers.
- Bus number, current speed, passenger count, capacity, crowd level, and last update time.
- ETA from bus to current user location using `calculateETA`.
- User's current location marker.
- Bus depot markers.
- Bus stop markers when the map zoom is high enough.
- Nearest stop summary panel.
- Bottom overlay with nearest stop and top live bus ETAs.

Active bus filtering:

- Bus must have `status === "active"`.
- Bus must have latitude and longitude.
- Bus update must be recent, currently within about 30 seconds on the map.

Performance optimization:

- Bus stops are only shown at zoom level 13 or above.
- Visible bus stops are filtered by current map bounds.
- Results are sliced to 300 stops to avoid rendering thousands of markers at once.

### 6.3 Nearest Bus Stops

File: `src/screens/NearestStop.js`

The nearest stop screen:

- Requests browser geolocation.
- Searches the `PMPML_BUS_STOPS` array.
- Finds the nearest 8 stops.
- Shows distance and walking time.
- Opens Google Maps for a selected stop.

Helper functions are in `src/constants/busStops.js`:

- `getNearestStops(lat, lng, count)`
- `formatDistance(meters)`
- `getWalkTime(meters)`

The dataset includes 5,598 PMPML stop coordinate records.

### 6.4 Tickets and Booking

File: `src/screens/Tickets.js`

The tickets feature has two tabs:

- Book Ticket
- My Tickets

Booking flow steps:

1. Search
2. Select Bus
3. Details
4. Payment
5. Confirmed

Search uses:

- `PMPML_ROUTES_DATA` for route data.
- `findRoutesBetween(from, to)` for matching.
- `calculatePMPMLFare(km)` and `calculateDuration(km)` from `data.js`.

The current booking flow simulates buses using `generateBuses(...)`. It creates five options with:

- Bus number
- Bus type
- Fare
- Departure and arrival time
- Crowd level
- Seats left
- EcoPoints earned

Passenger details collected:

- Name
- Phone
- Email
- Seat selection
- Passenger count
- Payment method

Payment methods in UI:

- UPI
- Card
- Net banking
- Wallet

Payment is simulated with a delay. After confirmation, a ticket object is pushed to Firebase at `tickets`.

Ticket data includes:

- Booking reference
- From/to/date
- Bus number/type
- Seat
- Departure/arrival
- Fare
- Passenger details
- EcoPoints
- Payment method
- Status
- Booking timestamp
- QR payload

QR display:

- Uses `https://api.qrserver.com/v1/create-qr-code/`
- Encodes booking reference, route, bus, seat, date, and passenger name

My Tickets:

- Reads all tickets from Firebase `tickets`
- Displays latest tickets first
- Shows confirmation status and QR code

Important current note:

- `database.rules.json` validates ticket writes with `from`, `to`, `fare`, and `timestamp`.
- The frontend ticket object currently uses `bookedAt`, not `timestamp`.
- Because the write is fire-and-forget and errors are ignored, a permission/validation failure may not block the UI. This is an implementation gap to fix if Firebase rules are enforced as written.

### 6.5 Rewards

Implemented in `src/App.js` using mock data from `src/constants/data.js`.

The rewards screen shows:

- EcoPoints balance
- CO2 saved summary
- Tree-equivalent impact
- Donation impact
- Progress toward next reward
- Redeemable rewards list

Rewards are currently static/mock UI data, not persisted per user beyond the initial profile fields.

### 6.6 Notifications

Implemented in `src/App.js`.

Notifications use `MOCK_NOTIFICATIONS` from `data.js`.

Features:

- Unread count
- Priority labels
- Mark all read
- Notification card styling by priority

Notifications are currently local state only.

## 7. Driver Features

Implemented in `src/App.js` as `DriverScreen`.

Driver capabilities:

- Select a bus number from available route IDs.
- Start duty.
- Broadcast live GPS location to Firebase.
- Stop duty and remove bus from live map.
- Update passenger count using board/alight controls.
- View crowd level through a circular gauge.
- Send SOS alert with current GPS location.

Live GPS broadcasting:

- `startSendingLocation(busId, busNumber, onUpdate, onError)` in `firebase/config.js`
- Uses `navigator.geolocation.watchPosition`
- Writes to `buses/{busId}`

Live bus payload:

```json
{
  "lat": 18.5204,
  "lng": 73.8567,
  "speed": 24,
  "heading": 0,
  "busNumber": "101",
  "timestamp": 1710000000000,
  "status": "active"
}
```

Passenger count sync:

- `updateBusPassengers(busId, passengers, capacity)`
- Updates the same `buses/{busId}` record with `passengers` and `capacity`

End duty:

- Clears browser geolocation watch.
- Removes the bus record from Firebase.

SOS:

- `sendSOS(busId, lat, lng)`
- Writes to `sos/{busId}_{timestamp}`

## 8. AI Assistant Features

File: `src/screens/VoiceChat.js`

The AI assistant supports:

- Text chat
- Voice input through browser speech recognition
- Text-to-speech output
- Full call-style assistant mode
- Multilingual prompts for Marathi, Hindi, English, and Hinglish
- Live bus data injection
- Route context injection
- Timetable lookup injection for selected routes

### 8.1 Chat Mode

Frontend sends chat requests to:

```text
POST {REACT_APP_BACKEND_URL}/api/chat
```

The frontend builds messages with:

- System context describing Sahayak's role.
- PMPML fare structure.
- Route data context from `buildRouteContext()`.
- Recent chat history.
- Live bus context from Firebase.
- Timetable context if a route number is detected.

Default chat model:

```text
llama-3.1-8b-instant
```

### 8.2 Live Context Injection

`buildLiveContext(buses)` converts active Firebase bus records into text for the model:

- Bus number
- Coordinates
- Speed
- Stopped/running state
- Passenger count and crowd level
- Last update age

This means the assistant can answer questions about currently active buses, but only from the app's Firebase live bus data.

### 8.3 Timetable Injection

The file `src/constants/timetableData.js` contains timetable data for 30 routes. It exposes:

- `getNextDepartures(routeId, direction, currentTimeMinutes)`
- `getTodaySchedule(routeId, direction)`
- `getServiceHours(routeId)`

When the user mentions a known route number, the app injects next departures for both directions.

### 8.4 Voice Input

Voice input uses:

- `window.SpeechRecognition`
- `window.webkitSpeechRecognition`

The app sets recognition language to `hi-IN` because the expected usage includes Hindi, Marathi, English, and code-mixed speech.

Language detection is simple:

- If Devanagari characters are found, use `hi-IN`.
- Otherwise use `en-IN`.

### 8.5 Text-To-Speech

Primary TTS:

- Backend endpoint: `POST /api/sarvam/tts`
- Provider: Sarvam AI
- Model: `bulbul:v3`

Fallback TTS:

- Browser `window.speechSynthesis`

### 8.6 AI Call Mode

AI call mode creates a full-screen call interface:

- Call timer
- Listening/thinking/speaking status
- Transcript history
- Sahayak AI avatar
- End-call control

The call loop is:

1. Speak greeting.
2. Start speech recognition.
3. Send transcript to chat endpoint.
4. Speak response through Sarvam/browser TTS.
5. Resume listening.

The call prompt is shorter and stricter than chat mode:

- No markdown
- No bullets
- 2-3 short sentences
- Match user's language
- Phone-like conversational style

## 9. Backend Implementation

Backend root: `backend/`

### 9.1 Server Bootstrap

File: `backend/server.js`

Responsibilities:

- Loads `.env` using dotenv.
- Creates Express app.
- Applies Helmet security headers.
- Configures CORS from `ALLOWED_ORIGINS`.
- Parses JSON up to 50 KB.
- Applies global API rate limiting to `/api/*`.
- Mounts chat route at `/api/chat`.
- Mounts voice route at `/api/sarvam`.
- Exposes `/health`.
- Handles 404 and global errors.

Health endpoint:

```text
GET /health
```

Response:

```json
{
  "status": "ok",
  "service": "Sahayak Backend",
  "timestamp": "ISO timestamp"
}
```

### 9.2 CORS

Allowed origins come from:

```text
ALLOWED_ORIGINS=http://localhost:3000
```

Multiple origins can be comma-separated for production.

Requests with no origin are allowed for tools like curl, Postman, or mobile clients.

### 9.3 Rate Limiting

File: `backend/middleware/rateLimiter.js`

Global limiter:

- 100 requests per 15 minutes per IP
- Applied to `/api/`

Chat limiter:

- 30 chat requests per minute per IP
- Applied specifically inside the chat route

### 9.4 Chat API Proxy

File: `backend/routes/chat.js`

Endpoint:

```text
POST /api/chat
```

Purpose:

- Proxies frontend chat requests to Groq.
- Keeps `GROQ_API_KEY` off the frontend.
- Restricts allowed models.
- Validates request shape.
- Clamps token usage.

Groq URL:

```text
https://api.groq.com/openai/v1/chat/completions
```

Allowed models:

- `llama-3.1-8b-instant`
- `llama-3.3-70b-versatile`
- `mixtral-8x7b-32768`

Token cap:

- `max_tokens` is clamped to a maximum of 500.

### 9.5 Sarvam Voice API Proxy

File: `backend/routes/voice.js`

Endpoints:

```text
POST /api/sarvam/stt
POST /api/sarvam/tts
```

STT:

- Accepts `audio` file upload through multer memory storage.
- Max file size: 10 MB.
- Sends audio to Sarvam speech-to-text.
- Uses model `saaras:v3`.
- Uses `codemix` mode.

TTS:

- Accepts JSON with `text` and optional `language_code`.
- Sends text to Sarvam text-to-speech.
- Uses model `bulbul:v3`.
- Chooses speaker by language:
  - `hi-IN`: `priya`
  - `mr-IN`: `pooja`
  - `en-IN`: `ishita`
  - fallback: `anushka`
- Returns audio directly if Sarvam returns an audio response.
- Also supports Sarvam JSON responses with base64 audio.

## 10. Firebase Implementation

File: `src/firebase/config.js`

Firebase services used:

- Firebase Auth
- Firebase Realtime Database

Environment-driven config:

- `REACT_APP_FIREBASE_API_KEY`
- `REACT_APP_FIREBASE_AUTH_DOMAIN`
- `REACT_APP_FIREBASE_DATABASE_URL`
- `REACT_APP_FIREBASE_PROJECT_ID`
- `REACT_APP_FIREBASE_STORAGE_BUCKET`
- `REACT_APP_FIREBASE_MESSAGING_SENDER_ID`
- `REACT_APP_FIREBASE_APP_ID`

Firebase helpers:

- `startSendingLocation`
- `stopSendingLocation`
- `updateBusPassengers`
- `listenToBuses`
- `sendSOS`
- `calculateETA`

### 10.1 Realtime Database Paths

`users/{uid}`:

- Stores profile data after first login.

`buses/{busId}`:

- Stores active live bus location and passenger/capacity details.

`tickets/{ticketId}`:

- Stores booked ticket records.

`sos/{busId_timestamp}`:

- Stores driver SOS events.

### 10.2 Security Rules

File: `database.rules.json`

Current rules:

- `buses`: public read, authenticated write.
- `tickets`: authenticated read/write.
- `users/{uid}`: only the authenticated owner can read/write.
- `sos`: authenticated read/write.
- All other paths are denied.

Important implementation note:

- `tickets` validation expects `timestamp`, but the frontend creates `bookedAt`. Aligning these names is needed for reliable production ticket writes.

## 11. Data Implementation

### 11.1 Route Data

Files:

- `Dataset/BusRoutes.csv`
- `src/constants/routeData.js`
- `src/constants/data.js`

`Dataset/BusRoutes.csv` contains 1,030 route rows plus header.

`routeData.js` is generated from this CSV and includes:

- Route ID
- Origin
- Destination
- Marathi route description
- Distance in kilometers
- Fare calculation
- Duration estimate
- Search helpers

Route helpers:

- `findRoutesBetween(origin, destination)`
- `getRoutesFromStop(stopName)`
- `getRouteFrequency(routeId)`
- `getNextDepartures(routeId, currentTimeMinutes)`
- `buildRouteContext()`

`data.js` contains a smaller curated route set and mock data used by home/rewards/notifications.

Fare logic in `calculatePMPMLFare(km)`:

- 0-5 km: INR 10
- 5-10 km: INR 20
- 10-15 km: INR 30
- 15-20 km: INR 40
- 20-25 km: INR 50
- 25-30 km: INR 60
- 30-40 km: INR 80
- 40-50 km: INR 90
- 50-60 km: INR 100
- 60-70 km: INR 110
- 70-80 km: INR 120

Duration logic:

- Estimated with average bus speed of 20 km/h.

### 11.2 Bus Stops

Files:

- `Dataset/Busstops.kml`
- `src/constants/busStops.js`

The generated constant contains 5,598 PMPML bus stop records:

```json
{
  "n": "Stop name",
  "lat": 18.5198,
  "lng": 73.6316
}
```

Nearest stop calculations use a Haversine-style distance function and sort by distance.

### 11.3 Bus Depots

Files:

- `Dataset/Busdepots.kml`
- `src/constants/busDepots.js`

The generated depot constant contains 9 depot records with:

- Name
- Address
- Latitude
- Longitude

These are displayed on the live map as depot markers.

### 11.4 Timetable Data

Files:

- `Dataset/PMPML_Bus_Timetable.pdf`
- `src/constants/timetableData.js`

The app includes structured timetable data for 30 route IDs, including regular and night routes.

Known timetable route examples:

- `2`, `11`, `12`, `13`, `15`, `17`, `21`, `24`, `26`, `27`, `29`, `39`, `42`, `43`
- `50`, `51`, `103C`, `115`, `117`, `118`, `119`, `158`, `166`
- `RT1`, `RT2`, `RT3`, `RT4`, `RT6`, `RT7`, `RT9`

Utilities:

- `getNextDepartures` returns upcoming departures for a route and direction.
- `getTodaySchedule` returns all departures for one route direction.
- `getServiceHours` returns first bus, last bus, and total trip count.

## 12. UI and Styling

Main styling file: `src/index.css`

The UI is mobile-first and uses a fixed app shell:

- Width: 390 px
- Height: 844 px
- Rounded device-like container
- Bottom navigation fixed at 390 px width

Design tokens:

- Primary green: `#2E7D32`
- Accent orange: `#FF8F00`
- Blue: `#1565C0`
- Red: `#C62828`
- Background: `#F5F7F5`
- Card background: white
- Crowd colors for low/medium/high occupancy

Reusable CSS concepts:

- `.screen`
- `.card`
- `.btn-primary`
- `.btn-outline`
- `.bottom-nav`
- `.section-header`
- `.section-title`
- Toast styles
- Animation keyframes for pulse and slide-up

Many screens also use inline styles for component-specific layout.

## 13. Environment Configuration

Frontend `.env.example` expects:

```text
REACT_APP_FIREBASE_API_KEY=
REACT_APP_FIREBASE_AUTH_DOMAIN=
REACT_APP_FIREBASE_DATABASE_URL=
REACT_APP_FIREBASE_PROJECT_ID=
REACT_APP_FIREBASE_STORAGE_BUCKET=
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=
REACT_APP_FIREBASE_APP_ID=
REACT_APP_BACKEND_URL=http://localhost:3001
```

Backend `.env.example` expects:

```text
GROQ_API_KEY=
SARVAM_API_KEY=
PORT=3001
ALLOWED_ORIGINS=http://localhost:3000
```

Security note:

- The backend correctly keeps Groq and Sarvam keys server-side.
- Firebase client config is expected to be frontend-visible, but Firebase rules must protect data access.
- Real secret values should not be committed.

## 14. Build, Run, and Deploy

Frontend scripts from root `package.json`:

```text
npm start       Start React dev server
npm run build   Build production frontend into build/
npm test        Run CRA test runner
npm run dev     Run frontend and backend together
npm run deploy  Build and deploy with Firebase CLI
```

Backend scripts from `backend/package.json`:

```text
npm start       Start Express server
npm run dev     Start server with nodemon
```

Combined local development:

```text
npm run dev
```

Expected local URLs:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3001`
- Backend health: `http://localhost:3001/health`

Firebase Hosting:

- Static files served from `build/`.
- All routes rewrite to `/index.html` for SPA behavior.
- Static assets under `/static/**` are cached for one year.
- HTML/JSON are set to no-cache.

Backend deployment:

- `backend/Procfile` contains `web: node server.js`, suitable for platforms such as Railway/Render/Heroku-style process runners.

## 15. Testing Status

Current test files:

- `src/App.test.js`
- `src/setupTests.js`

These are default Create React App test scaffolding. There is no substantial automated coverage yet for:

- Auth flow
- Firebase database writes
- Ticket booking
- Live map behavior
- Driver GPS broadcasting
- AI chat/call behavior
- Backend route validation

## 16. What Has Been Completed So Far

Completed application areas:

- React mobile-first app shell
- Firebase phone OTP authentication
- User profile creation and session restore
- Passenger/driver role selection
- Driver GPS live broadcasting
- Driver passenger count/crowd updates
- Driver SOS write path
- Live bus map with real-time Firebase listener
- User location and nearest stop detection
- 5,598-stop PMPML stop dataset integration
- Depot marker integration
- Ticket booking UI with multi-step flow
- Simulated payment flow
- Ticket confirmation with QR code
- My Tickets view from Firebase
- Rewards UI and EcoPoints concept
- Notifications UI with local state
- AI chat using backend Groq proxy
- AI voice input through browser SpeechRecognition
- AI text-to-speech through Sarvam with browser fallback
- AI call mode with listen/think/speak loop
- Timetable lookup support for selected PMPML routes
- Backend Express API with security headers, CORS, rate limiting, health check
- Firebase Hosting config
- Firebase Realtime Database rules
- Production build output exists in `build/`

## 17. Known Limitations and Implementation Gaps

1. Ticket validation mismatch:
   - Firebase rules expect `timestamp`.
   - Frontend writes `bookedAt`.
   - Fix by either writing `timestamp` or updating rules.

2. Ticket ownership:
   - Tickets are stored globally under `tickets`.
   - My Tickets reads all tickets, not only the current user's tickets.
   - Production should store `userId` and filter/rule by owner.

3. Role persistence:
   - Selected role is only React state.
   - Refreshing after login returns user to role selection.

4. Navigation:
   - App uses state-based navigation, not URL routes.
   - Browser back/forward and direct links are not implemented.

5. AI language detection:
   - Detection only distinguishes Devanagari vs non-Devanagari.
   - Marathi and Hindi are both treated mostly as `hi-IN` in parts of the code.

6. Sarvam STT route is present but not currently used by the main voice UI:
   - Browser SpeechRecognition is used for voice capture.
   - Sarvam TTS is used for speech output.

7. Route booking buses are simulated:
   - Search uses real route/fare data, but bus departures in booking are generated by `generateBuses`.

8. Rewards and notifications are mock/local:
   - They are not yet persisted per user.

9. Fixed viewport:
   - UI is optimized for a 390 x 844 mobile shell.
   - Desktop/tablet responsive behavior is intentionally limited.

10. Build artifacts and dependencies are present in the repo:
   - `build/` and `node_modules/` exist locally.
   - These should usually remain generated artifacts rather than documented source.

## 18. Recommended Next Technical Improvements

High priority:

- Fix ticket `timestamp` vs `bookedAt` mismatch.
- Add `userId` to tickets and enforce owner-based reads/writes.
- Persist selected role in Firebase or local storage.
- Add backend tests for `/api/chat`, `/api/sarvam/tts`, and rate limit behavior.
- Add frontend tests for ticket booking and Firebase helper behavior.

Medium priority:

- Move repeated bottom navigation code into one shared component.
- Move inline-heavy styles into reusable components/classes.
- Add route URL handling with React Router.
- Improve multilingual language detection for Marathi/Hindi/English.
- Use Sarvam STT directly for browsers where Web Speech API is unavailable.

Product/data improvements:

- Connect booking flow to real timetable data instead of generated buses.
- Add intermediate stops per route if source data becomes available.
- Add real reward earning and redemption persistence.
- Add admin/operator view for SOS alerts.
- Add stale-bus cleanup logic for buses that disappear without ending duty.

## 19. File-by-File Technical Summary

`src/App.js`:

- Main app state machine.
- Auth session restore.
- Role selection.
- Home screen.
- Driver screen.
- Rewards screen.
- Notifications screen.
- Bottom navigation and shared badges/toasts.

`src/screens/Login.js`:

- Firebase phone OTP login.
- Invisible reCAPTCHA.
- OTP verification.
- New user profile creation.

`src/screens/LiveMap.js`:

- Full live map.
- Bus, user, depot, and stop markers.
- Active bus filtering.
- ETA display.
- Nearest stop panel.

`src/screens/NearestStop.js`:

- GPS nearest stop finder.
- Google Maps deep link.
- Loading/error/done states.

`src/screens/Tickets.js`:

- Search/select/details/payment/confirmation booking flow.
- Firebase ticket persistence.
- QR generation.
- My Tickets list.

`src/screens/VoiceChat.js`:

- Chat UI.
- AI prompt construction.
- Live bus and timetable context injection.
- Browser speech recognition.
- Sarvam/browser TTS.
- AI phone-call style loop.

`src/components/HomeMiniMap.js`:

- Compact non-interactive Leaflet map.
- User marker and live bus dots.

`src/firebase/config.js`:

- Firebase initialization.
- Auth export.
- Realtime Database export.
- Driver live GPS write helpers.
- Bus listeners.
- SOS writes.
- ETA calculation.

`src/constants/data.js`:

- Curated route list.
- Fare and duration helpers.
- Mock bus/ticket/notification/reward data.
- Chatbot route context.

`src/constants/routeData.js`:

- Generated large PMPML route dataset.
- Route search and route context helpers.

`src/constants/busStops.js`:

- Generated 5,598-stop coordinate dataset.
- Nearest-stop helper utilities.

`src/constants/busDepots.js`:

- Generated depot location dataset.

`src/constants/timetableData.js`:

- Structured departure times.
- Next departure and service-hour helpers.

`backend/server.js`:

- Express API bootstrap.
- Security middleware.
- CORS.
- Rate limiting.
- Route mounting.
- Health check.

`backend/routes/chat.js`:

- Groq chat proxy.
- Model whitelist.
- Token cap.
- Error forwarding.

`backend/routes/voice.js`:

- Sarvam STT and TTS proxy.
- Audio upload handling.
- Speaker selection.
- Audio response conversion.

`backend/middleware/rateLimiter.js`:

- General and chat-specific request limits.

`firebase.json`:

- Firebase Hosting config.
- SPA rewrite.
- Static cache headers.
- Database rules file reference.

`database.rules.json`:

- Realtime Database access control.
- User ownership rules.
- Authenticated writes for buses, tickets, and SOS.

