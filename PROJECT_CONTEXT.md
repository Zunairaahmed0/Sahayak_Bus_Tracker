# Sahayak Web — Complete Project Context

## 1. Project Overview

**Sahayak** is a smart public transportation app for Pune, India's **PMPML** (Pune Mahanagar Parivahan Mahamandal) bus network. It serves passengers and drivers with real-time GPS tracking, AI voice assistance in Hindi/Marathi/English, ticket booking, and an eco-rewards system.

**Target Users:**
- **Passengers** — find routes, book tickets, track buses live, earn EcoPoints
- **Drivers** — share GPS location, manage passengers, trigger SOS, track earnings
- **Public** — multilingual AI assistant for fares, routes, and ETAs

**Deployment:**
- Frontend: Firebase Hosting
- Backend: Railway (Node.js)
- Dev: `npm run dev` starts both on localhost:3000 (frontend) + localhost:3001 (backend)

---

## 2. Directory Structure

```
sahayak-web/
├── src/
│   ├── screens/
│   │   ├── Login.js                  # Phone OTP auth flow
│   │   ├── Tickets.js                # 4-step ticket booking + My Tickets
│   │   ├── VoiceChat.js              # AI text chat + voice call interface
│   │   ├── LiveMap.js                # Full-screen real-time Leaflet map
│   │   └── NearestStop.js            # GPS-based nearest stop finder
│   ├── components/
│   │   └── HomeMiniMap.js            # Non-interactive mini map for home screen
│   ├── constants/
│   │   ├── data.js                   # 380+ PMPML routes, mock rewards/notifications, fare calc
│   │   ├── busStops.js               # 5,598 PMPML stops (name, lat, lng, road)
│   │   ├── busDepots.js              # 20 PMPML depots with coordinates
│   │   ├── routeData.js              # Full route details (km, fare, direction)
│   │   ├── timetableData.js          # Departure times for 258 routes
│   │   └── timetableDataExtended.js  # Extended timetable for additional routes
│   ├── firebase/
│   │   └── config.js                 # Firebase init, Auth, RTDB, GPS functions
│   ├── App.js                        # Root: routing, global state, all inline screens
│   ├── index.js                      # React entry point
│   ├── index.css                     # CSS variables, global styles, utility classes
│   └── assets/                       # Logo, illustration images
│
├── backend/
│   ├── server.js                     # Express server setup
│   ├── routes/
│   │   ├── chat.js                   # POST /api/chat — Groq AI proxy
│   │   └── voice.js                  # POST /api/sarvam/tts + /stt — Sarvam proxy
│   ├── middleware/
│   │   └── rateLimiter.js            # express-rate-limit config
│   ├── package.json
│   └── .env.example
│
├── public/
│   ├── index.html
│   └── greeting.wav                  # Pre-generated TTS greeting audio
│
├── package.json                      # Frontend deps + scripts
├── .env                              # Firebase + Razorpay keys
├── firebase.json                     # Firebase Hosting config
└── database.rules.json               # Firebase RTDB security rules
```

---

## 3. Screens & Pages

| Screen | File | Description |
|--------|------|-------------|
| **Login** | `src/screens/Login.js` | Phone number (10 digit) → OTP (6 digit) → set name. Firebase Phone Auth with invisible reCAPTCHA. |
| **Home** | `src/App.js` (HomeScreen) | Dashboard: live mini-map, quick booking card, EcoPoints display, notifications badge, menu drawer, profile editor. |
| **Live Map** | `src/screens/LiveMap.js` | Full-screen Leaflet map with real-time bus markers (color-coded by speed), bus stops (filtered by zoom/viewport), depots, user location, bus detail popup with ETA. |
| **Tickets** | `src/screens/Tickets.js` | 4-step booking: search → bus list with fares → passenger + seat details → Razorpay/cash payment → QR confirmation. "My Tickets" tab shows booking history. |
| **Voice Chat** | `src/screens/VoiceChat.js` | AI text chat + voice call mode. Text → Groq AI. Voice → Web Speech API (STT) + Sarvam TTS. Auto-detects Hindi/Marathi/English. |
| **Nearest Stop** | `src/screens/NearestStop.js` | GPS location → top 8 nearest PMPML stops with distance and walk time. "Open in Maps" link. |
| **Rewards** | `src/App.js` (RewardsScreen) | EcoPoints balance, CO₂ saved, trees planted, donation counter, progress ring, redeemable items. |
| **Notifications** | `src/App.js` (NotificationsScreen) | Alert/reward/info notifications; mark all read; priority filter. |
| **Role Select** | `src/App.js` (RoleSelect) | First-time role choice: Passenger or Driver. |
| **Driver Panel** | `src/App.js` (DriverScreen) | Start/end GPS duty, passenger ring gauge, today's route, earnings summary, SOS button. |

---

## 4. Components

| Component | Location | Description |
|-----------|----------|-------------|
| **HomeMiniMap** | `src/components/HomeMiniMap.js` | 170px embedded Leaflet map (dragging/zoom disabled) showing user + live buses. |
| **BottomNav** | `src/App.js` | 5-tab fixed bottom nav: Home / Map / Tickets / Chat / Rewards. |
| **RingGauge** | `src/App.js` | SVG circle gauge for driver passenger count. |
| **ToastNotif** | `src/App.js` | Info/success/error toast popup. |
| **CrowdBadge** | `src/App.js` | Color-coded badge: Low / Medium / High crowd level. |
| **StatusBadge** | `src/App.js` | Booking status chip: Confirmed / Completed / On Time / Delayed. |
| **TypingDots** | `src/screens/VoiceChat.js` | Three-dot animation while AI is responding. |
| **Steps** | `src/screens/Tickets.js` | Step indicator bar for 4-step booking flow. |
| **QRDisplay** | `src/screens/Tickets.js` | QR code image via `api.qrserver.com` (no key needed). |
| **BusStopsLayer** | `src/screens/LiveMap.js` | Leaflet layer rendering stops visible in current viewport (max 300). |
| **DepotsLayer** | `src/screens/LiveMap.js` | Leaflet layer rendering 20 PMPML depots as markers. |
| **MapController** | `src/screens/LiveMap.js` | Auto-fits map bounds to user + bus positions. |

---

## 5. Constants & Data Files

| File | Contents | Size |
|------|----------|------|
| `data.js` | `PMPML_ROUTES` (380+ routes, D/U direction), `MOCK_NOTIFICATIONS`, `MOCK_REWARDS`, `calculatePMPMLFare(km)`, `calculateDuration(km)` | ~14 KB |
| `busStops.js` | `PMPML_BUS_STOPS` array of 5,598 stops; `getNearestStops(lat, lng, count)` (Haversine); `formatDistance()`, `getWalkTime()` | ~326 KB |
| `busDepots.js` | `PMPML_BUS_DEPOTS` — 20 depots (Swargate, Kothrud, etc.) with address + lat/lng | ~1.5 KB |
| `routeData.js` | `PMPML_ROUTES_DATA` — full details (routeId, from, to, km, fare, direction); `findRoutesBetween()`, `buildRouteContext()` | ~244 KB |
| `timetableData.js` | Departure schedules for 258 routes; `getNextDepartures()`, `getServiceHours()`, `getTodaySchedule()` | ~29 KB |
| `timetableDataExtended.js` | Extended timetable (`PMPML_TIMETABLES_EXTENDED`); `getExtendedNextDepartures()`, `getExtendedServiceHours()` | ~144 KB |

**Key utility functions:**
- `calculatePMPMLFare(km)` → fare ₹10–120 based on distance
- `getNearestStops(lat, lng, count)` → top N stops sorted by Haversine distance
- `getNextDepartures(routeId, direction, minutesSinceMidnight)` → next scheduled buses

---

## 6. Routing / Navigation

Navigation is **tab-based state**, not URL-based (react-router-dom is a dependency but unused).

```
App.js state machine
│
├── !authChecked        → Loading screen
├── !authUser           → Login (Phone OTP)
├── !role               → RoleSelect
├── role === 'driver'   → DriverScreen
│
└── role === 'passenger' → MainApp
    ├── screen === 'notifications'  → NotificationsScreen
    └── screen === 'main'
        ├── activeTab === 'home'    → HomeScreen
        ├── activeTab === 'map'     → LiveMapScreen (src/screens/LiveMap.js)
        ├── activeTab === 'tickets' → TicketsScreen (src/screens/Tickets.js)
        ├── activeTab === 'chat'    → VoiceChatScreen (src/screens/VoiceChat.js)
        └── activeTab === 'rewards' → RewardsScreen
```

**Key state vars in App.js:** `authUser`, `authChecked`, `role`, `activeTab`, `screen`, `userName`, `userPoints`

---

## 7. Firebase Configuration

**File:** `src/firebase/config.js`

**Project:** `sahayak-5b63e` | **Region:** us-central1 (default)

### Services Used

**Firebase Auth** — Phone OTP
- `signInWithPhoneNumber()` with invisible reCAPTCHA
- `onAuthStateChanged()` for session persistence

**Firebase Realtime Database** — Live data sync

```
/users/{uid}/
  ├── name
  ├── phone
  ├── ecoPoints
  ├── co2Saved
  ├── joinedAt
  └── tickets/{ticketId}/...

/buses/{busId}/
  ├── busNumber
  ├── lat, lng
  ├── speed (km/h)
  ├── heading (degrees)
  ├── passengers, capacity
  ├── timestamp
  └── status ('active' | 'inactive')

/sos/{busId}_{timestamp}/
  ├── busId, lat, lng, timestamp
  └── status ('active')
```

### Key Firebase Functions

| Function | Description |
|----------|-------------|
| `startSendingLocation(busId, busNumber, onUpdate, onError)` | Calls `watchPosition()` with high accuracy; writes to `/buses/{busId}` |
| `stopSendingLocation(watchId, busId)` | Clears `watchPosition`; removes bus from DB |
| `updateBusPassengers(busId, passengers, capacity)` | Updates passenger count in DB |
| `listenToBuses(callback)` | `onValue` listener on `/buses`; calls callback on any change |
| `sendSOS(busId, lat, lng)` | Creates record in `/sos/` |
| `calculateETA(lat1, lng1, lat2, lng2, speedKmh)` | Haversine distance → minutes |

---

## 8. Backend (Express API)

**Entry:** `backend/server.js` | **Port:** 3001

**Middleware stack:** Helmet → CORS (origin whitelist) → JSON (10 MB limit) → Rate limiter → Routes

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check for Railway/Render uptime detection |
| `POST` | `/api/chat` | Groq AI proxy. Body: `{ model, messages, temperature, max_tokens }`. Retries 3× on 429 with exponential backoff. Clamps `max_tokens` to 500. |
| `POST` | `/api/sarvam/stt` | Sarvam speech-to-text. Body: FormData with audio file. Returns `{ transcript, language_code }`. |
| `POST` | `/api/sarvam/tts` | Sarvam text-to-speech. Body: `{ text, language_code }`. Returns WAV audio buffer. |

**Allowed Groq models:**
- `llama-3.1-8b-instant` (default, fast)
- `llama-3.3-70b-versatile`
- `mixtral-8x7b-32768`

**Sarvam voice speakers:**
- Hindi (`hi-IN`) → `priya`
- Marathi (`mr-IN`) → `pooja`
- English (`en-IN`) → `ishita`

---

## 9. External APIs & Services

| Service | Purpose | Auth |
|---------|---------|------|
| **Groq AI** | LLM for multilingual bus assistant | `GROQ_API_KEY` (backend .env) |
| **Sarvam AI** | TTS + STT (Hindi/Marathi/English) | `SARVAM_API_KEY` (backend .env) |
| **Firebase** | Auth (Phone OTP) + Realtime DB | `REACT_APP_FIREBASE_*` (frontend .env) |
| **Razorpay** | Payment gateway (test mode) | `REACT_APP_RAZORPAY_KEY_ID` (frontend .env) |
| **Leaflet + CartoDB tiles** | Interactive maps | Free, no key |
| **QR Server API** | QR code image generation | `api.qrserver.com` — public, no key |
| **Web Speech API** | Browser-native voice recognition (Chrome) | None |
| **Web Audio API** | TTS audio playback | None |

**Frontend → Backend URL:** `process.env.REACT_APP_BACKEND_URL` (dev: `http://localhost:3001`, prod: Railway URL)

---

## 10. State Management

**Pattern:** React Hooks only — no Redux, Zustand, or Context API.

| Data | Location | Source |
|------|----------|--------|
| Auth user | `App.js` `authUser` | Firebase `onAuthStateChanged` |
| User name / EcoPoints | `App.js` `userName`, `userPoints` | Firebase RTDB read on login |
| Live buses | Component state in `LiveMap.js`, `HomeMiniMap.js` | `listenToBuses()` Firebase listener |
| Chat messages | `VoiceChat.js` local array | Appended on send/receive |
| Booking form | `Tickets.js` local state | User input |
| GPS location | Component state | `navigator.geolocation` |

---

## 11. Environment Variables

### Frontend (`.env`)
```
REACT_APP_FIREBASE_API_KEY
REACT_APP_FIREBASE_AUTH_DOMAIN        # sahayak-5b63e.firebaseapp.com
REACT_APP_FIREBASE_DATABASE_URL       # https://sahayak-5b63e-default-rtdb.firebaseio.com
REACT_APP_FIREBASE_PROJECT_ID         # sahayak-5b63e
REACT_APP_FIREBASE_STORAGE_BUCKET
REACT_APP_FIREBASE_MESSAGING_SENDER_ID
REACT_APP_FIREBASE_APP_ID
REACT_APP_BACKEND_URL                 # http://localhost:3001 (dev) | Railway URL (prod)
REACT_APP_RAZORPAY_KEY_ID             # Test key — rzp_test_...
```

### Backend (`backend/.env`)
```
GROQ_API_KEY
SARVAM_API_KEY
PORT                                  # 3001
ALLOWED_ORIGINS                       # http://localhost:3000 (dev) | prod domain (prod)
```

---

## 12. Styling Architecture

- **CSS Variables** — `:root` in `index.css` defines colors (`--primary`, `--secondary`, `--bg`, etc.), spacing, shadows, border-radius
- **Utility classes** — `.screen`, `.card`, `.btn-primary`, `.green-header`, `.nav-item`
- **Inline React styles** — Used heavily for dynamic colors and conditional layouts
- **Fixed phone shell** — CSS targets 390×844px (iPhone form factor), centered on desktop — not responsive/adaptive
- **No CSS framework** — No Tailwind, Bootstrap, or MUI

---

## 13. Key Architecture Decisions

| Decision | Reason |
|----------|--------|
| Tab-based routing (not URL) | Simple mobile-app feel; no deep linking needed |
| Firebase RTDB over Firestore | Real-time sync is simpler for live GPS use case |
| Backend proxy for AI keys | Groq/Sarvam keys cannot be exposed in frontend bundle |
| Leaflet over Google Maps | Free tiles, no billing, sufficient for transit use case |
| Static constants data | 380+ routes and 5,598 stops loaded at startup — fast lookup, no API needed |
| Web Speech API for STT | Free, browser-native; Sarvam used for higher quality in call mode |
| Language auto-detection | Regex on Devanagari script + keywords — no user language selection needed |
| Message history trim | Chat keeps last 6 messages + system context to avoid Groq token limits |
| `watchPosition` for driver GPS | Continuous updates vs one-shot `getCurrentPosition` for passenger |
| QR Server API for tickets | No backend needed for QR generation; image URL embedded in ticket |

---

## 14. Multilingual AI Strategy

1. **Detection** — Incoming message scanned for Devanagari characters (Hindi/Marathi) or romanized Hindi keywords
2. **System prompt injection** — Groq instructed to reply in detected language only
3. **Voice call** — `callLangRef` (React ref) persists language choice across STT/TTS cycle
4. **Fallback** — If Sarvam TTS fails, browser `speechSynthesis` API used
5. **Error messages** — Have Hindi/Marathi/English variants

---

## 15. Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| Frontend framework | React 19 (CRA / react-scripts 5) |
| Backend framework | Express.js (Node.js) |
| Database | Firebase Realtime Database |
| Auth | Firebase Phone Auth (OTP via SMS) |
| Maps | Leaflet + React-Leaflet + CartoDB tiles |
| AI — Chat | Groq (llama-3.1-8b-instant) |
| AI — Voice | Sarvam AI (TTS + STT) |
| Payment | Razorpay (test mode) |
| Icons | Lucide React |
| State | React Hooks only |
| Dev workflow | `concurrently` (frontend + backend together) |
| Frontend deploy | Firebase Hosting (`npm run deploy`) |
| Backend deploy | Railway |
| Testing | Jest (configured, not implemented) |
