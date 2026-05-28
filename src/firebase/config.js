import { initializeApp, getApps } from "firebase/app";
import { getDatabase, ref, set, update, onValue, remove } from "firebase/database";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey:            process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain:        process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  databaseURL:       process.env.REACT_APP_FIREBASE_DATABASE_URL,
  projectId:         process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket:     process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId:             process.env.REACT_APP_FIREBASE_APP_ID,
};

// Prevent multiple Firebase app initializations during hot reloading
const app =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getDatabase(app);
export const auth = getAuth(app);

export function startSendingLocation(busId, busNumber, onUpdate, onError) {
  if (!navigator.geolocation) {
    onError("Geolocation not supported");
    return null;
  }
  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const { latitude, longitude, speed, heading } = pos.coords;
      const data = {
        lat: latitude,
        lng: longitude,
        speed: speed ? Math.round(speed * 3.6) : 0,
        heading: heading || 0,
        busNumber,
        timestamp: Date.now(),
        status: "active",
      };
      set(ref(db, `buses/${busId}`), data).catch((err) => {
        if (onError) onError("Firebase write failed: " + err.message);
      });
      if (onUpdate) onUpdate(data);
    },
    (err) => {
      if (onError) onError(err.message);
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
  );
  return watchId;
}

export function stopSendingLocation(watchId, busId) {
  if (watchId) navigator.geolocation.clearWatch(watchId);
  if (busId) remove(ref(db, `buses/${busId}`));
}

export function updateBusPassengers(busId, passengers, capacity) {
  return update(ref(db, `buses/${busId}`), { passengers, capacity });
}

export function listenToBuses(callback) {
  return onValue(
    ref(db, "buses"),
    (snapshot) => callback(snapshot.val() || {}),
    () => callback({}), // silently handle permission errors
  );
}

export function sendSOS(busId, lat, lng) {
  return set(ref(db, `sos/${busId}_${Date.now()}`), {
    busId,
    lat,
    lng,
    timestamp: Date.now(),
    status: "active",
  });
}

export function calculateETA(lat1, lng1, lat2, lng2, speedKmh) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round((dist / (speedKmh > 5 ? speedKmh : 30)) * 60);
}
