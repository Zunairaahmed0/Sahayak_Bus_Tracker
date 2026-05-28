import AuthFlow from "./screens/Login";
import TicketsScreen from "./screens/Tickets";
import VoiceChatScreen from "./screens/VoiceChat";
import LiveMapScreen from "./screens/LiveMap";
import NearestStopScreen from "./screens/NearestStop";
import HomeMiniMap from "./components/HomeMiniMap";
import React, { useState, useEffect, useCallback } from "react";
import { Home, Map, Ticket, MessageCircle, Gift, Bell, Mic, MapPin, Zap, Users, Navigation2, Signal, IndianRupee, Bus, ArrowLeftRight, Menu, LogOut } from "lucide-react";
import quickBookingImg from "./assets/quick_booking_img.png";
import logoImg from "./assets/logo.png";
import homeLogoImg from "./assets/Home_screen_Logo.png";
// import topHeroBg from "./assets/Hero_img.png";
import "./index.css";
import {
  MOCK_NOTIFICATIONS,
  MOCK_REWARDS,
  PMPML_ROUTES,
} from "./constants/data";
import {
  db,
  startSendingLocation,
  stopSendingLocation,
  listenToBuses,
  sendSOS,
  updateBusPassengers,
  auth,
} from "./firebase/config";

const BUS_NUMBERS = [
  ...new Set(PMPML_ROUTES.map((r) => r.routeId.replace(/-[DU]$/, ""))),
].sort((a, b) => parseInt(a) - parseInt(b));

// ── UTILS ──────────────────────────────────────────────────
function CrowdBadge({ level }) {
  const map = {
    low: ["var(--crowd-low)", "#E8F5E9", "Low crowd"],
    medium: ["var(--crowd-med)", "#FFF3E0", "Medium crowd"],
    high: ["var(--crowd-high)", "#FFEBEE", "High crowd"],
  };
  const [color, bg, label] = map[level] || map.low;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        background: bg,
        color,
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: color,
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}

// eslint-disable-next-line no-unused-vars
function StatusBadge({ status }) {
  const map = {
    confirmed: ["var(--primary)", "var(--primary-bg)", "✓ Confirmed"],
    completed: ["#555", "#F5F5F5", "⬛ Completed"],
    on_time: ["var(--primary)", "var(--primary-bg)", "On Time"],
    delayed: ["var(--accent)", "var(--accent-bg)", "Delayed"],
  };
  const [color, bg, label] = map[status] || map.confirmed;
  return (
    <span
      style={{
        background: bg,
        color,
        padding: "3px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {label}
    </span>
  );
}

const NAV_TABS = [
  { id: "home",    Icon: Home,          label: "Home"       },
  { id: "map",     Icon: Map,           label: "Live Map"   },
  { id: "tickets", Icon: Ticket,        label: "Tickets"    },
  { id: "chat",    Icon: MessageCircle, label: "Voice Chat" },
  { id: "rewards", Icon: Gift,          label: "Rewards"    },
];

function useToast() {
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = "info") => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast(null), 3000);
  }, []);
  return { toast, showToast };
}

function ToastNotif({ toast }) {
  if (!toast) return null;
  return (
    <div key={toast.id} className={`toast toast-${toast.type}`}>
      {toast.message}
    </div>
  );
}

function BottomNav({ active, setScreen }) {
  return (
    <nav className="bottom-nav">
      {NAV_TABS.map(({ id, Icon, label }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            className="nav-item"
            onClick={() => setScreen(id)}
          >
            <div className={`nav-pill ${isActive ? "active" : ""}`}>
              <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} color={isActive ? "#2E7D32" : "#9E9E9E"} />
            </div>
            <span style={{ fontSize: 10, color: isActive ? "#2E7D32" : "#9E9E9E", fontWeight: isActive ? 700 : 500 }}>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

// ── ROLE SELECT ─────────────────────────────────────────────
function RoleSelect({ onSelect, user, onLogout }) {
  return (
    <div
      className="screen slide-up"
      style={{
        background: "#F0F4F0",
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          alignItems: "center",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          padding: 32,
        }}
      >
        <div
          style={{
            width: 80,
            height: 80,
            background: "var(--primary-bg)",
            borderRadius: 22,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img src={homeLogoImg} alt="Sahayak Logo" style={{ width: 64, height: 64, objectFit: "contain" }} />
        </div>
        <div style={{ textAlign: "center" }}>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Choose Your Role</h1>
          {user && (
            <p
              style={{
                color: "var(--primary)",
                fontSize: 14,
                marginTop: 4,
                fontWeight: 600,
              }}
            >
              👋 Hello, {user.displayName || user.phoneNumber}!
            </p>
          )}
          <p style={{ color: "var(--text-2)", fontSize: 13, marginTop: 2 }}>
            Select how you will be using Sahayak
          </p>
        </div>
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <button
            onClick={() => onSelect("passenger")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: 16,
              background: "var(--primary-bg)",
              borderRadius: 16,
              border: "none",
              cursor: "pointer",
              textAlign: "left",
              width: "100%",
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                background: "var(--blue)",
                borderRadius: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 24,
              }}
            >
              👥
            </div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>Passenger</div>
              <div
                style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}
              >
                Book tickets, track buses, earn rewards
              </div>
            </div>
          </button>
          <button
            onClick={() => onSelect("driver")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: 16,
              background: "var(--accent-bg)",
              borderRadius: 16,
              border: "none",
              cursor: "pointer",
              textAlign: "left",
              width: "100%",
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                background: "var(--accent)",
                borderRadius: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 24,
              }}
            >
              🚐
            </div>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>Driver</div>
              <div
                style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}
              >
                Manage routes, track earnings, help passengers
              </div>
            </div>
          </button>
        </div>
        {onLogout && (
          <button
            onClick={onLogout}
            style={{
              background: "none",
              border: "1px solid var(--border)",
              borderRadius: 999,
              padding: "8px 20px",
              fontSize: 13,
              color: "var(--text-2)",
              cursor: "pointer",
              marginTop: 4,
            }}
          >
            🚪 Logout
          </button>
        )}
      </div>
    </div>
  );
}

// ── DRIVER SCREEN — REAL GPS ────────────────────────────────
function RingGauge({ value, max, level }) {
  const r = 52, circ = 2 * Math.PI * r;
  const filled = Math.min(value / max, 1) * circ;
  const color = level === "high" ? "#E53935" : level === "medium" ? "#FB8C00" : "#43A047";
  return (
    <svg width={130} height={130} viewBox="0 0 130 130" style={{ display: "block", margin: "0 auto" }}>
      <circle cx={65} cy={65} r={r} fill="none" stroke="#F0F0F0" strokeWidth={11} />
      <circle cx={65} cy={65} r={r} fill="none" stroke={color} strokeWidth={11}
        strokeDasharray={`${filled} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 65 65)"
        style={{ transition: "stroke-dasharray 0.4s ease, stroke 0.4s ease" }}
      />
      <text x={65} y={60} textAnchor="middle" fontSize={30} fontWeight={900} fill="#1A1A1A" fontFamily="-apple-system,sans-serif">{value}</text>
      <text x={65} y={80} textAnchor="middle" fontSize={12} fill="#888" fontFamily="-apple-system,sans-serif">/ {max} seats</text>
    </svg>
  );
}

function DriverScreen({ setRole }) {
  const { toast, showToast } = useToast();
  const [onDuty, setOnDuty] = useState(false);
  const [watchId, setWatchId] = useState(null);
  const [myLocation, setMyLocation] = useState(null);
  const [gpsStatus, setGpsStatus] = useState("idle"); // idle | getting | active | error
  const [gpsError, setGpsError] = useState("");
  const [passengers, setPassengers] = useState(0);
  const [busNumber, setBusNumber] = useState("101");
  const busId = `bus-${busNumber}`;

  // Keep passenger count in Firebase in sync whenever it changes while on duty
  useEffect(() => {
    if (onDuty) updateBusPassengers(busId, passengers, 40);
  }, [passengers, onDuty, busId]);

  const startDuty = () => {
    setGpsStatus("getting");
    setGpsError("");
    const id = startSendingLocation(
      busId,
      busNumber,
      (data) => {
        setMyLocation(data);
        setGpsStatus("active");
        setOnDuty(true);
      },
      (err) => {
        setGpsError(err);
        setGpsStatus("error");
        setOnDuty(false);
      },
    );
    setWatchId(id);
  };

  const endDuty = () => {
    stopSendingLocation(watchId, busId);
    setWatchId(null);
    setOnDuty(false);
    setMyLocation(null);
    setGpsStatus("idle");
  };

  const handleSOS = () => {
    if (myLocation) {
      sendSOS(busId, myLocation.lat, myLocation.lng);
      showToast("🆘 SOS Alert sent with your GPS location!", "error");
    } else {
      showToast("🆘 SOS Alert sent! Enable GPS for location.", "error");
    }
  };

  const crowdLevel =
    passengers < 15 ? "low" : passengers < 30 ? "medium" : "high";

  return (
    <div className="screen">
      <div
        style={{
          background: "var(--accent)",
          padding: "48px 16px 20px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>
              🚐 Driver Panel
            </div>
            <select
              value={busNumber}
              onChange={(e) => setBusNumber(e.target.value)}
              disabled={onDuty}
              style={{
                background: "rgba(255,255,255,0.2)",
                border: "1px solid rgba(255,255,255,0.4)",
                borderRadius: 8,
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                padding: "4px 10px",
                cursor: onDuty ? "not-allowed" : "pointer",
                opacity: onDuty ? 0.6 : 1,
              }}
            >
              {BUS_NUMBERS.map((n) => (
                <option key={n} value={n} style={{ color: "#000" }}>
                  Bus {n}
                </option>
              ))}
            </select>
          </div>
          <span
            style={{
              background: onDuty ? "var(--primary)" : "rgba(255,255,255,0.2)",
              color: "#fff",
              padding: "5px 12px",
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {onDuty ? "● On Duty" : "○ Off Duty"}
          </span>
        </div>

        {/* GPS Status */}
        {gpsStatus === "getting" && (
          <div
            style={{
              background: "rgba(255,255,255,0.15)",
              borderRadius: 12,
              padding: "10px 14px",
              color: "#fff",
              fontSize: 13,
            }}
          >
            📡 Getting your GPS location... Please wait
          </div>
        )}
        {gpsStatus === "active" && myLocation && (
          <div
            style={{
              background: "rgba(255,255,255,0.15)",
              borderRadius: 12,
              padding: "10px 14px",
              color: "#fff",
              fontSize: 13,
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <span style={{ fontWeight: 700 }}>
              📡 GPS Active — Broadcasting to passengers
            </span>
            <span style={{ fontSize: 11, opacity: 0.85 }}>
              Lat: {myLocation.lat.toFixed(5)}, Lng: {myLocation.lng.toFixed(5)}
            </span>
            <span style={{ fontSize: 11, opacity: 0.85 }}>
              Speed: {myLocation.speed} km/h • Updated live
            </span>
          </div>
        )}
        {gpsStatus === "error" && (
          <div
            style={{
              background: "var(--red-bg)",
              borderRadius: 12,
              padding: "10px 14px",
              color: "var(--red)",
              fontSize: 13,
            }}
          >
            ❌ GPS Error: {gpsError}
            <br />
            <span style={{ fontSize: 11 }}>
              Make sure you allow location permission in your browser
            </span>
          </div>
        )}

        <button
          onClick={onDuty ? endDuty : startDuty}
          disabled={gpsStatus === "getting"}
          style={{
            background: onDuty ? "var(--red)" : "rgba(255,255,255,0.2)",
            color: "#fff",
            border: "none",
            borderRadius: 999,
            padding: "14px",
            fontSize: 15,
            fontWeight: 700,
            cursor: "pointer",
            opacity: gpsStatus === "getting" ? 0.6 : 1,
          }}
        >
          {gpsStatus === "getting"
            ? "⏳ Getting GPS..."
            : onDuty
              ? "⏹ End Duty & Stop GPS"
              : "▶ Start Duty & Share GPS"}
        </button>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: 16,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {/* Route */}
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div className="section-header">
            <span className="section-title"><Navigation2 size={16} color="#2E7D32" /> Today's Route</span>
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background: "var(--primary)",
                }}
              />
              <span style={{ fontSize: 15, fontWeight: 600 }}>
                Swargate Bus Stand
              </span>
            </div>
            <div
              style={{
                width: 2,
                height: 20,
                background: "var(--border)",
                marginLeft: 5,
              }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background: "var(--red)",
                }}
              />
              <span style={{ fontSize: 15, fontWeight: 600 }}>
                Hinjewadi IT Park
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 24 }}>
            {[
              ["120 km", "Distance"],
              ["2h 30m", "Est. Time"],
              ["08:30", "Departure"],
            ].map(([v, l]) => (
              <div key={l}>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{v}</div>
                <div
                  style={{ fontSize: 11, color: "var(--text-2)", marginTop: 2 }}
                >
                  {l}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Passengers */}
        <div className="card">
          <div className="section-header">
            <span className="section-title"><Users size={16} color="#2E7D32" /> Passengers</span>
            <CrowdBadge level={crowdLevel} />
          </div>
          <RingGauge value={passengers} max={40} level={crowdLevel} />
          <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
            <button
              onClick={() => setPassengers((p) => Math.min(40, p + 1))}
              style={{ flex: 1, background: "var(--primary-bg)", border: "none", borderRadius: 12, padding: "12px", fontSize: 15, cursor: "pointer", fontWeight: 700, color: "var(--primary)" }}
            >
              + Board
            </button>
            <button
              onClick={() => setPassengers((p) => Math.max(0, p - 1))}
              style={{ flex: 1, background: "var(--red-bg)", border: "none", borderRadius: 12, padding: "12px", fontSize: 15, cursor: "pointer", fontWeight: 700, color: "var(--red)" }}
            >
              − Exit
            </button>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 8, textAlign: "center" }}>
            {40 - passengers} seats remaining
          </div>
        </div>

        {/* GPS info */}
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}><Signal size={16} color="#2E7D32" /> GPS Status</div>
              <div
                style={{
                  fontSize: 13,
                  color: onDuty ? "var(--primary)" : "var(--text-2)",
                  marginTop: 3,
                  fontWeight: onDuty ? 700 : 400,
                }}
              >
                {onDuty
                  ? "✅ Live — passengers can see you"
                  : "Start duty to broadcast location"}
              </div>
            </div>
            <div
              style={{
                width: 14,
                height: 14,
                borderRadius: "50%",
                background: onDuty ? "var(--primary)" : "var(--border)",
              }}
              className={onDuty ? "live-dot" : ""}
            />
          </div>
        </div>

        {/* Earnings */}
        <div className="card">
          <div className="section-header">
            <span className="section-title"><IndianRupee size={16} color="#2E7D32" /> Today's Earnings</span>
          </div>
          <div
            style={{ fontSize: 40, fontWeight: 900, color: "var(--primary)" }}
          >
            ₹1,240
          </div>
          <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 4 }}>
            From 14 completed trips
          </div>
        </div>

        {/* SOS */}
        <button
          onClick={handleSOS}
          style={{
            background: "var(--red-bg)",
            border: "1.5px solid var(--red)",
            borderRadius: 16,
            padding: "18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            cursor: "pointer",
          }}
        >
          <span style={{ fontSize: 24 }}>🆘</span>
          <span style={{ fontSize: 17, fontWeight: 800, color: "var(--red)" }}>
            Emergency SOS
          </span>
        </button>

        <button
          onClick={() => setRole(null)}
          style={{
            background: "var(--bg)",
            border: "1px solid var(--border)",
            borderRadius: 999,
            padding: "12px",
            fontSize: 14,
            cursor: "pointer",
            color: "var(--text-2)",
          }}
        >
          ← Switch Role
        </button>
        <div style={{ height: 20 }} />
      </div>
      <ToastNotif toast={toast} />
    </div>
  );
}

// ── HOME ────────────────────────────────────────────────────
function HomeScreen({ setScreen, setActiveTab, user, onSearch, onLogout, onUpdateName, onSwitchRole }) {
  const [liveBuses, setLiveBuses] = useState({});
  const [liteMode, setLiteMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { toast, showToast } = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editName, setEditName] = useState(user?.displayName || "");
  const [preferredMode, setPreferredMode] = useState("🚌 Bus");

  useEffect(() => {
    if (user?.displayName) setEditName(user.displayName);
  }, [user?.displayName]);

  const handleSearchSubmit = () => {
    if (searchQuery.trim()) { onSearch(searchQuery.trim()); setSearchQuery(""); }
  };

  useEffect(() => {
    const unsub = listenToBuses((data) => setLiveBuses(data));
    return () => unsub();
  }, []);

  const activeBuses = Object.values(liveBuses).filter((b) => b.status === "active");
  const nearestBus = activeBuses[0];

  const quickActions = [
    {
      label: "Book Tickets",
      bg: "#FDF0F3",
      screen: "tickets",
      renderIcon: (bg) => (
        <svg width="34" height="34" viewBox="0 0 32 32" fill="none">
          <rect x="3" y="8" width="26" height="16" rx="4" fill="#EC407A" />
          <circle cx="3" cy="16" r="3" fill={bg} />
          <circle cx="29" cy="16" r="3" fill={bg} />
          <line x1="9" y1="12" x2="23" y2="12" stroke="#fff" strokeWidth="1.5" />
          <line x1="9" y1="18" x2="23" y2="18" stroke="#fff" strokeWidth="1.5" />
        </svg>
      )
    },
    {
      label: "Voice Assistant",
      bg: "#E8F5E9",
      screen: "chat",
      renderIcon: () => (
        <svg width="34" height="34" viewBox="0 0 32 32" fill="none">
          <rect x="12" y="6" width="8" height="13" rx="4" fill="#546E7A" />
          <line x1="12" y1="10" x2="20" y2="10" stroke="#78909C" strokeWidth="1" />
          <line x1="12" y1="13" x2="20" y2="13" stroke="#78909C" strokeWidth="1" />
          <path d="M9 13C9 17.5 12 19 16 19C20 19 23 17.5 23 13" stroke="#546E7A" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="16" y1="19" x2="16" y2="24" stroke="#546E7A" strokeWidth="2.5" />
          <line x1="12" y1="24" x2="20" y2="24" stroke="#546E7A" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )
    },
    {
      label: "Nearest Stop",
      bg: "#EEF0FC",
      screen: "map",
      renderIcon: (bg) => (
        <svg width="34" height="34" viewBox="0 0 32 32" fill="none">
          <path d="M16 3C10.5 3 6 7.5 6 13C6 20.5 16 29 16 29C16 29 26 20.5 26 13C26 7.5 21.5 3 16 3Z" fill="#C62828" />
          <circle cx="16" cy="12" r="4" fill={bg} />
        </svg>
      )
    },
    {
      label: "Emergency SOS",
      bg: "#FFF8E1",
      screen: "sos",
      renderIcon: () => (
        <svg width="34" height="34" viewBox="0 0 32 32" fill="none">
          <rect x="8" y="21" width="16" height="4" rx="1.5" fill="#37474F" />
          <rect x="6" y="24" width="20" height="2" rx="1" fill="#212121" />
          <path d="M9 21C9 14.5 12 11 16 11C20 11 23 14.5 23 21H9Z" fill="#E53935" />
          <path d="M11 21C11 17 13 14 16 14" stroke="#FFCDD2" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="16" y1="5" x2="16" y2="8" stroke="#FFA000" strokeWidth="2" strokeLinecap="round" />
          <line x1="7" y1="8" x2="10" y2="11" stroke="#FFA000" strokeWidth="2" strokeLinecap="round" />
          <line x1="25" y1="8" x2="22" y2="11" stroke="#FFA000" strokeWidth="2" strokeLinecap="round" />
          <line x1="5" y1="16" x2="8" y2="16" stroke="#FFA000" strokeWidth="2" strokeLinecap="round" />
          <line x1="27" y1="16" x2="24" y2="16" stroke="#FFA000" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )
    },
  ];

  return (
    <div className="screen" style={{ position: "relative" }}>
      {/* Sliding Menu Drawer */}
      {menuOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fade-in"
            onClick={() => setMenuOpen(false)}
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(0,0,0,0.5)",
              zIndex: 9999,
              cursor: "pointer",
            }}
          />
          {/* Drawer Panel */}
          <div 
            className="slide-right"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: "290px",
              background: "#fff",
              zIndex: 10000,
              boxShadow: "4px 0 24px rgba(0,0,0,0.15)",
              display: "flex",
              flexDirection: "column",
              padding: "48px 24px 24px",
            }}
          >
            {/* Header / Profile area */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 20, paddingBottom: 16, borderBottom: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{
                  width: 50, height: 50, borderRadius: "50%",
                  background: "var(--primary-bg)", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  border: "2px solid var(--primary-light)"
                }}>
                  <img src={homeLogoImg} alt="Sahayak Logo" style={{ width: 36, height: 36, objectFit: "contain" }} />
                </div>
                
                <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, letterSpacing: 0.5 }}>SAHAYAK PASSENGER</span>
                  
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                    <span style={{ fontSize: 16, fontWeight: 800, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "120px" }}>
                      {user?.displayName || "Sahayak User"}
                    </span>
                    <button 
                      onClick={() => { setShowProfileModal(true); setMenuOpen(false); }}
                      style={{
                        border: "none", cursor: "pointer",
                        fontSize: 11, color: "var(--primary)", fontWeight: 700,
                        padding: "2px 6px", borderRadius: 4, background: "var(--primary-bg)"
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-2)", fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                <span>📞</span>
                <span style={{ color: "var(--text-3)" }}>{user?.phoneNumber || "No linked phone"}</span>
              </div>
            </div>

            {/* Menu Options */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
              {[
                { label: "🏠 Home Dashboard", action: () => { setActiveTab("home"); setMenuOpen(false); } },
                { label: "🗺️ Live Bus Map", action: () => { setActiveTab("map"); setMenuOpen(false); } },
                { label: "🎟️ Book Tickets & Passes", action: () => { setActiveTab("tickets"); setMenuOpen(false); } },
                { label: "🌱 Eco-Rewards & CO₂", action: () => { setActiveTab("rewards"); setMenuOpen(false); } },
                { label: "💬 AI Voice Assistant", action: () => { setActiveTab("chat"); setMenuOpen(false); } },
                { label: "👤 Edit Profile Info", action: () => { setShowProfileModal(true); setMenuOpen(false); } },
                { label: "🔔 Notifications", action: () => { setScreen("notifications"); setMenuOpen(false); } },
                { label: "👥 Switch User Role", action: () => { onSwitchRole(); setMenuOpen(false); } },
              ].map((opt) => (
                <button
                  key={opt.label}
                  onClick={opt.action}
                  style={{
                    width: "100%", display: "flex", alignItems: "center",
                    padding: "10px 14px", background: "none", border: "none",
                    borderRadius: 12, cursor: "pointer", textAlign: "left",
                    fontSize: 14, fontWeight: 600, color: "var(--text-2)",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "var(--primary-bg)"; e.currentTarget.style.color = "var(--primary)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = "var(--text-2)"; }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Footer / Logout */}
            <button
              onClick={() => { onLogout(); setMenuOpen(false); }}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10,
                padding: "12px", background: "var(--red-bg)", border: "none",
                borderRadius: 12, cursor: "pointer", justifyContent: "center",
                fontSize: 14, fontWeight: 700, color: "var(--red)",
                transition: "opacity 0.15s", marginTop: 8
              }}
            >
              🚪 Logout from Sahayak
            </button>
          </div>
        </>
      )}

      {/* Edit Profile Modal (Premium Bottom Sheet) */}
      {showProfileModal && (
        <>
          {/* Backdrop */}
          <div
            className="fade-in"
            onClick={() => setShowProfileModal(false)}
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(0,0,0,0.5)",
              backdropFilter: "blur(4px)",
              zIndex: 20000,
              cursor: "pointer",
            }}
          />
          {/* Bottom Sheet Container */}
          <div
            className="slide-up"
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              maxHeight: "85%",
              background: "#fff",
              borderRadius: "28px 28px 0 0",
              zIndex: 20001,
              boxShadow: "0 -10px 40px rgba(0,0,0,0.15)",
              display: "flex",
              flexDirection: "column",
              padding: "24px",
              paddingBottom: "36px",
            }}
          >
            {/* Drag Handle */}
            <div style={{
              width: 40, height: 5, background: "#E0E0E0", borderRadius: 99,
              alignSelf: "center", marginBottom: 20, cursor: "pointer"
            }} onClick={() => setShowProfileModal(false)} />

            {/* Title Block */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h3 style={{ fontSize: 20, fontWeight: 900, color: "var(--text)" }}>👤 Edit Profile</h3>
              <button
                onClick={() => setShowProfileModal(false)}
                style={{
                  width: 32, height: 32, borderRadius: "50%", background: "var(--bg)",
                  border: "none", display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 18, fontWeight: "bold", color: "var(--text-2)", cursor: "pointer"
                }}
              >
                ×
              </button>
            </div>

            {/* Profile Avatar / Badge Area */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginBottom: 24 }}>
              <div style={{
                width: 72, height: 72, borderRadius: "50%",
                background: "var(--primary-bg)", display: "flex",
                alignItems: "center", justifyContent: "center",
                border: "3.5px solid var(--primary-light)",
                boxShadow: "0 4px 12px rgba(46,125,50,0.2)"
              }}>
                <img src={homeLogoImg} alt="User Avatar" style={{ width: 50, height: 50, objectFit: "contain" }} />
              </div>
              <span style={{ fontSize: 16, fontWeight: 800, color: "var(--text)" }}>
                {user?.displayName || "Sahayak User"}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <span style={{ background: "var(--primary-bg)", color: "var(--primary)", padding: "4px 12px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                  🌱 Eco Saver
                </span>
                <span style={{ background: "var(--accent-bg)", color: "var(--accent)", padding: "4px 12px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                  ⭐ Level 4
                </span>
              </div>
            </div>

            {/* Form Fields */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18, marginBottom: 28 }}>
              {/* Name Input */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                  Full Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Enter your name"
                  style={{
                    width: "100%", background: "var(--bg)", border: "1.5px solid var(--border)",
                    borderRadius: 14, padding: "14px 18px", fontSize: 15, fontWeight: 600, outline: "none",
                    transition: "border-color 0.2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor = "var(--primary)"}
                  onBlur={(e) => e.target.style.borderColor = "var(--border)"}
                />
              </div>

              {/* Phone Input (Readonly) */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", textTransform: "uppercase", letterSpacing: 0.5, display: "flex", alignItems: "center", gap: 4 }}>
                  Phone Number <span style={{ fontSize: 10 }}>🔒 Securely Linked</span>
                </label>
                <div style={{
                  background: "var(--divider)", borderRadius: 14, padding: "14px 18px",
                  fontSize: 15, fontWeight: 600, color: "var(--text-3)", display: "flex",
                  alignItems: "center", justifyContent: "space-between", cursor: "not-allowed", border: "1.5px solid transparent"
                }}>
                  <span>{user?.phoneNumber || "No linked phone"}</span>
                  <span style={{ fontSize: 13 }}>🔒</span>
                </div>
              </div>

              {/* Preferred Travel Option */}
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                  Preferred Mode
                </label>
                <div style={{ display: "flex", gap: 10 }}>
                  {["🚌 Bus", "🚖 Auto", "🚶 Walk"].map((mode) => {
                    const isSel = preferredMode === mode;
                    return (
                      <button
                        key={mode}
                        onClick={() => setPreferredMode(mode)}
                        style={{
                          flex: 1, padding: "12px 10px", borderRadius: 14, border: isSel ? "2.5px solid var(--primary)" : "1.5px solid var(--border)",
                          background: isSel ? "var(--primary-bg)" : "#fff", color: isSel ? "var(--primary)" : "var(--text-2)",
                          fontSize: 14, fontWeight: 700, cursor: "pointer", transition: "all 0.15s"
                        }}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowProfileModal(false)}
                style={{
                  flex: 1, background: "var(--bg)", color: "var(--text-2)", border: "none",
                  borderRadius: 16, padding: "16px", fontSize: 15, fontWeight: 700, cursor: "pointer"
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (editName.trim()) {
                    onUpdateName(editName);
                    setShowProfileModal(false);
                    showToast("Profile updated successfully! ✨", "success");
                  } else {
                    showToast("Name cannot be empty!", "error");
                  }
                }}
                style={{
                  flex: 2, background: "var(--primary)", color: "#fff", border: "none",
                  borderRadius: 16, padding: "16px", fontSize: 15, fontWeight: 700, cursor: "pointer",
                  boxShadow: "0 6px 20px rgba(46,125,50,0.3)"
                }}
              >
                Save Profile
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── HEADER ── */}
      <div className="green-header" style={{ borderRadius: "0 0 28px 28px" }}>
        {/* Logo and Menu Row */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {/* Menu Icon */}
            <button 
              onClick={() => setMenuOpen(true)}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center" }}
            >
              <Menu size={22} color="#fff" />
            </button>
            {/* Logo + Slogan Block */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <img src={logoImg} alt="Sahayak Logo" style={{ height: 42, width: 42, objectFit: "contain" }} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 22, fontWeight: 900, color: "#fff", lineHeight: 1 }}>Sahayak</span>
                <span style={{ fontSize: 8, fontWeight: 700, color: "rgba(255,255,255,0.75)", letterSpacing: 0.2, marginTop: 3 }}>
                  SAFAR SAATH, HAR PAL SAHAYAK
                </span>
              </div>
            </div>
          </div>
          {/* Notification & Logout Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {/* Notification Bell */}
            <button onClick={() => setScreen("notifications")} style={{
              width: 38, height: 38, borderRadius: 19,
              background: "rgba(255,255,255,0.2)", border: "none", cursor: "pointer",
              position: "relative", display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Bell size={18} color="#fff" />
              <span style={{ position: "absolute", top: 6, right: 6, width: 8, height: 8, background: "var(--accent)", borderRadius: "50%" }} />
            </button>
            {/* Logout Button */}
            <button onClick={onLogout} style={{
              width: 38, height: 38, borderRadius: 19,
              background: "rgba(255,255,255,0.2)", border: "none", cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }} title="Logout">
              <LogOut size={16} color="#fff" />
            </button>
          </div>
        </div>

        {/* Greeting Row */}
        <div style={{ display: "flex", flexDirection: "column", gap: 3, marginBottom: 0 }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>
            👋 Hi, {user?.displayName?.split(" ")[0] || user?.phoneNumber || "there"}!
          </div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.8)" }}>
            Smart transportation for Maharashtra
          </div>
        </div>

        {/* flat Rewards button */}
        <button onClick={() => setActiveTab("rewards")} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: "rgba(255,255,255,0.15)", borderRadius: 16, padding: "12px 16px",
          border: "none", cursor: "pointer", width: "100%",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 22, color: "#FFD54F" }}>✦ ✦</span>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#fff" }}>1,240 EcoPoints</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)" }}>2.4 kg CO₂ saved this week 🌿</div>
            </div>
          </div>
          <span style={{ background: "#fff", color: "var(--primary)", padding: "6px 14px", borderRadius: 999, fontSize: 13, fontWeight: 700 }}>
            Rewards
          </span>
        </button>

        {/* original Search box */}
        <div style={{ background: "#fff", borderRadius: 999, padding: "4px 16px", display: "flex", alignItems: "center", gap: 8 }}>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearchSubmit()}
            placeholder="Where to?"
            style={{ flex: 1, border: "none", outline: "none", fontSize: 15, padding: "8px 0", background: "transparent" }}
          />
          <button onClick={handleSearchSubmit} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}>
            <Mic size={20} color={searchQuery ? "#2E7D32" : "#9E9E9E"} />
          </button>
        </div>

        {/* original Mode toggle */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <span style={{ fontSize: 13, color: !liteMode ? "#fff" : "rgba(255,255,255,0.6)", fontWeight: !liteMode ? 700 : 500 }}>Full Mode</span>
          <button className={`toggle ${liteMode ? "on" : ""}`} onClick={() => { setLiteMode(!liteMode); if (!liteMode) window.open("sms:"); }}>
            <div className="toggle-thumb" />
          </button>
          <span style={{ fontSize: 13, color: liteMode ? "#fff" : "rgba(255,255,255,0.6)", fontWeight: liteMode ? 700 : 500 }}>Lite Mode (SMS)</span>
        </div>
      </div>

      {/* ── BODY ── */}
      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16, paddingBottom: 90 }}>

        {/* Live Bus Tracking (original — full-width map) */}
        <div className="card" style={{
          padding: 0,
          overflow: "hidden",
          border: "1.5px solid rgba(46, 125, 50, 0.16)",
          boxShadow: "0 6px 16px rgba(46, 125, 50, 0.06), 0 1px 4px rgba(0, 0, 0, 0.05)"
        }}>
          <div onClick={() => setActiveTab("map")} style={{ width: "100%", height: 170, position: "relative", cursor: "pointer", overflow: "hidden" }}>
            <HomeMiniMap buses={activeBuses} />
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 500 }}>
              <div style={{ position: "absolute", top: 8, left: 8, background: "rgba(255,255,255,0.88)", padding: "3px 9px", borderRadius: 999, fontSize: 10, color: "#555", fontWeight: 600 }}>
                Pune, Maharashtra
              </div>
              <div style={{ position: "absolute", top: 8, right: 8, background: "#2E7D32", color: "#fff", padding: "3px 9px", borderRadius: 999, fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", gap: 4 }}>
                <span className="live-dot" style={{ width: 6, height: 6, borderRadius: "50%", background: "#fff", display: "inline-block" }} /> LIVE
              </div>
              {nearestBus && (
                <div style={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", background: "#fff", borderRadius: 999, padding: "5px 14px", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 2px 10px rgba(0,0,0,0.15)", whiteSpace: "nowrap" }}>
                  <div className="live-dot" style={{ width: 7, height: 7, borderRadius: "50%", background: "#43A047" }} />
                  <span style={{ fontSize: 12, fontWeight: 700 }}>Bus {nearestBus.busNumber} is LIVE nearby</span>
                </div>
              )}
            </div>
          </div>
          <div style={{ padding: "12px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                  <Bus size={16} color="#2E7D32" /> Live Bus Tracking
                </div>
                <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 4 }}>
                  {nearestBus ? `Bus ${nearestBus.busNumber} is active nearby` : "No buses active right now"}
                </div>
              </div>
              <span style={{ background: "var(--primary-bg)", color: "var(--primary)", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                {activeBuses.length} live
              </span>
            </div>
            <button className="btn-primary" onClick={() => setActiveTab("map")} style={{ gap: 8 }}>
              <Map size={16} color="#fff" /> View Full Map
            </button>
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <span className="section-title" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 16, fontWeight: 700, color: "#1A1A1A" }}>
              <span style={{ color: "#FFB300" }}>⚡</span> Quick Actions
            </span>
            <span style={{ fontSize: 13, color: "#2E7D32", fontWeight: 600, display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
              View All <span style={{ fontSize: 10 }}>›</span>
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
            {quickActions.map((a) => (
              <button key={a.label}
                onClick={() => a.screen === "sos"
                  ? showToast("🆘 SOS Alert Sent! Emergency services notified.", "error")
                  : setActiveTab(a.screen)}
                style={{
                  background: a.bg,
                  border: "none",
                  borderRadius: 18,
                  padding: "16px 6px",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  boxShadow: "none",
                  transition: "transform 0.15s, opacity 0.15s",
                }}
                onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.95)"; }}
                onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
              >
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 38,
                }}>
                  {a.renderIcon(a.bg)}
                </div>
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#1A1A1A",
                  textAlign: "center",
                  lineHeight: "1.2",
                  maxWidth: "100%",
                  display: "block"
                }}>
                  {a.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Quick Booking */}
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ display: "flex" }}>
            {/* Left content */}
            <div style={{ flex: 1, padding: "14px 16px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                <Zap size={15} color="#2E7D32" /> Quick Booking
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ background: "#F5F7F5", borderRadius: 10, padding: "8px 10px", flex: 1 }}>
                  <div style={{ fontSize: 10, color: "#aaa", marginBottom: 2 }}>From</div>
                  <div style={{ fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#2E7D32", display: "inline-block" }} />
                    Swargate
                  </div>
                </div>
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#F0F0F0", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <ArrowLeftRight size={13} color="#555" />
                </div>
                <div style={{ background: "#F5F7F5", borderRadius: 10, padding: "8px 10px", flex: 1 }}>
                  <div style={{ fontSize: 10, color: "#aaa", marginBottom: 2 }}>To</div>
                  <div style={{ fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 3 }}>
                    Hinjewadi <MapPin size={12} color="#E53935" />
                  </div>
                </div>
              </div>
              <div style={{ background: "#F5F7F5", borderRadius: 10, padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>Next Bus: 101</div>
                  <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 1 }}>Departs at 08:30 • ₹85</div>
                </div>
                <span style={{ background: "#E8F5E9", color: "#2E7D32", padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                  ● Available
                </span>
              </div>
            </div>
            {/* Right illustration */}
            <div style={{ width: 118, flexShrink: 0, position: "relative", overflow: "hidden", background: "#EDF5EE" }}>
              <img src={quickBookingImg} alt="" style={{
                position: "absolute", right: -8, bottom: 0,
                height: "120%", width: "auto",
                objectFit: "contain", objectPosition: "right bottom",
                pointerEvents: "none",
              }} />
            </div>
          </div>
          <div style={{ padding: "0 16px 16px" }}>
            <button className="btn-primary" onClick={() => setActiveTab("tickets")}>
              <Ticket size={16} color="#fff" /> Book Now
            </button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="card" style={{ padding: "12px 0" }}>
          <div style={{ display: "flex" }}>
            {[
              { emoji: "🌿", value: "12.5 kg", label: "CO₂ Saved",  color: "#2E7D32" },
              { emoji: "🚌", value: "18",       label: "Bus Trips",   color: "#1565C0" },
              { emoji: "📍", value: "64 km",    label: "Distance",    color: "#555" },
              { emoji: "⛽", value: "5.2 L",     label: "Fuel Saved",  color: "#FB8C00" },
            ].map((s, i, arr) => (
              <div key={s.label} style={{
                flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                borderRight: i < arr.length - 1 ? "1px solid #F0F0F0" : "none",
                padding: "2px 0",
              }}>
                <span style={{ fontSize: 20 }}>{s.emoji}</span>
                <div style={{ fontSize: 13, fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 10, color: "#aaa" }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

      </div>
      <BottomNav active="home" setScreen={setActiveTab} />
      <ToastNotif toast={toast} />
    </div>
  );
}

// ── TICKETS ─────────────────────────────────────────────────
// ── VOICE CHAT ──────────────────────────────────────────────
// ── REWARDS ─────────────────────────────────────────────────
function RewardsScreen({ setActiveTab }) {
  return (
    <div className="screen">
      <div
        style={{
          background: "var(--primary)",
          padding: "48px 20px 32px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
        }}
      >
        <div
          style={{
            fontSize: 56,
            fontWeight: 900,
            color: "#fff",
            letterSpacing: -1,
          }}
        >
          1,240
        </div>
        <div
          style={{
            fontSize: 16,
            color: "rgba(255,255,255,0.85)",
            marginTop: -8,
          }}
        >
          EcoPoints Available
        </div>
        <div
          style={{
            display: "flex",
            gap: 24,
            background: "rgba(255,255,255,0.15)",
            borderRadius: 16,
            padding: "12px 20px",
          }}
        >
          {[
            ["2.4kg", "CO₂ Saved 🌱"],
            ["13", "Trees 🌳"],
            ["₹350", "Donated ❤️"],
          ].map(([v, l]) => (
            <div key={l} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#fff" }}>
                {v}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.8)",
                  marginTop: 2,
                }}
              >
                {l}
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            background: "rgba(255,255,255,0.15)",
            borderRadius: 12,
            padding: "10px 16px",
            textAlign: "center",
          }}
        >
          <span style={{ fontSize: 14, color: "#fff" }}>
            🎉 You saved 2.4kg CO₂ this week — like planting 13 trees!
          </span>
        </div>
      </div>
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: 16,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          paddingBottom: 90,
        }}
      >
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <span style={{ fontSize: 15, fontWeight: 700 }}>
              Next: Coffee Voucher ☕
            </span>
            <span
              style={{
                background: "var(--accent-bg)",
                color: "var(--accent)",
                padding: "3px 10px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              160 points to go
            </span>
          </div>
          <div
            style={{
              height: 10,
              background: "var(--primary-bg)",
              borderRadius: 999,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: "73%",
                background: "var(--primary)",
                borderRadius: 999,
              }}
            />
          </div>
          <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 8 }}>
            Take 2 more bus rides to unlock!
          </div>
        </div>
        <div className="section-header">
          <span className="section-title"><Gift size={16} color="#2E7D32" /> Redeem Points</span>
        </div>
        {MOCK_REWARDS.map((r) => (
          <div
            key={r.id}
            className="card"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <span style={{ fontSize: 32 }}>{r.icon}</span>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{r.title}</div>
                <div
                  style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}
                >
                  {r.subtitle}
                </div>
                <span
                  style={{
                    background: "var(--primary)",
                    color: "#fff",
                    padding: "2px 10px",
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    display: "inline-block",
                    marginTop: 6,
                  }}
                >
                  {r.points} points
                </span>
              </div>
            </div>
            <button
              style={{
                background: "var(--primary)",
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "10px 18px",
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Redeem
            </button>
          </div>
        ))}
      </div>
      <BottomNav active="rewards" setScreen={setActiveTab} />
    </div>
  );
}

// ── NOTIFICATIONS ───────────────────────────────────────────
function NotificationsScreen({ setScreen }) {
  const [notifs, setNotifs] = useState(MOCK_NOTIFICATIONS);
  const priorityColors = {
    high: ["var(--primary)", "var(--primary-bg)"],
    medium: ["var(--accent)", "var(--accent-bg)"],
    low: ["#9C27B0", "#F3E5F5"],
  };
  return (
    <div className="screen">
      <div
        style={{
          background: "#fff",
          padding: "48px 16px 12px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={() => setScreen("main")}
            style={{
              background: "none",
              border: "none",
              fontSize: 24,
              cursor: "pointer",
            }}
          >
            ‹
          </button>
          <span style={{ fontSize: 18, fontWeight: 700, flex: 1 }}>
            🔔 Notifications
          </span>
          <span
            style={{
              background: "var(--red)",
              color: "#fff",
              width: 24,
              height: 24,
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              fontWeight: 800,
            }}
          >
            {notifs.filter((n) => !n.read).length}
          </span>
          <button
            onClick={() =>
              setNotifs((prev) => prev.map((n) => ({ ...n, read: true })))
            }
            style={{
              background: "var(--bg)",
              border: "none",
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Mark all read
          </button>
        </div>
      </div>
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          background: "var(--bg)",
          padding: 16,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {notifs.map((n) => {
          const [bc, bg] = priorityColors[n.priority] || priorityColors.low;
          return (
            <div
              key={n.id}
              style={{
                background: n.read ? "#fff" : "#FAFFFE",
                borderRadius: 12,
                padding: 14,
                borderLeft: `4px solid ${bc}`,
                boxShadow: "var(--shadow-sm)",
              }}
            >
              <div style={{ display: "flex", gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    background: "var(--bg)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 20,
                    flexShrink: 0,
                  }}
                >
                  {n.type === "alert"
                    ? "🚌"
                    : n.type === "reward"
                      ? "🎁"
                      : "🗺️"}
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 700 }}>
                      {n.title}
                    </span>
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 5 }}
                    >
                      {!n.read && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: "var(--blue)",
                            display: "inline-block",
                          }}
                        />
                      )}
                      <span style={{ fontSize: 11, color: "var(--text-3)" }}>
                        {n.time}
                      </span>
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: "var(--text-2)",
                      marginTop: 4,
                      lineHeight: 1.4,
                    }}
                  >
                    {n.body}
                  </div>
                  <span
                    style={{
                      background: bg,
                      color: bc,
                      padding: "3px 10px",
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 600,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      marginTop: 10,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: bc,
                        display: "inline-block",
                      }}
                    />
                    {n.priority.charAt(0).toUpperCase() + n.priority.slice(1)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── MAIN APP ────────────────────────────────────────────────
export default function App() {
  const [authUser, setAuthUser] = React.useState(null);
  const [userName, setUserName] = React.useState("");
  const [authChecked, setAuthChecked] = React.useState(false);
  const [role, setRole] = React.useState(null);
  const [activeTab, setActiveTab] = React.useState("home");
  const [screen, setScreen] = React.useState("main");
  const [searchDest, setSearchDest] = React.useState("");

  // Check if already logged in
  React.useEffect(() => {
    const { onAuthStateChanged } = require("firebase/auth");
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        try {
          const { ref, get } = require("firebase/database");
          const snap = await get(ref(db, "users/" + u.uid + "/name"));
          setUserName(snap.val() || u.phoneNumber);
        } catch {
          setUserName(u.phoneNumber);
        }
        setAuthUser(u);
      }
      setAuthChecked(true);
    });
    return () => unsub();
  }, []);

  const handleAuthComplete = (user, name) => {
    setAuthUser(user);
    setUserName(name || user.phoneNumber);
  };

  const handleLogout = async () => {
    const { signOut } = require("firebase/auth");
    await signOut(auth);
    setAuthUser(null);
    setRole(null);
    setActiveTab("home");
  };

  const updateUserName = async (newName) => {
    if (!newName.trim() || !authUser) return;
    const { ref, set } = require("firebase/database");
    try {
      await set(ref(db, `users/${authUser.uid}/name`), newName.trim());
      setUserName(newName.trim());
    } catch (err) {
      console.error("Failed to update name in database:", err);
      setUserName(newName.trim());
    }
  };

  if (!authChecked)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div style={{ fontSize: 48 }}>🚌</div>
        <div style={{ fontSize: 16, fontWeight: 700, color: "#2E7D32" }}>
          Loading Sahayak...
        </div>
      </div>
    );

  if (!authUser) return <AuthFlow onLogin={handleAuthComplete} />;

  const user = { ...authUser, displayName: userName };

  if (!role)
    return (
      <RoleSelect onSelect={setRole} user={user} onLogout={handleLogout} />
    );
  if (role === "driver") return <DriverScreen setRole={setRole} user={user} />;
  if (screen === "notifications")
    return <NotificationsScreen setScreen={setScreen} />;

  const nav = (t) => {
    setScreen("main");
    setActiveTab(t);
  };

  const handleSearch = (dest) => {
    setSearchDest(dest);
    nav("tickets");
  };

  const screens = {
    home: (
      <HomeScreen
        setScreen={setScreen}
        setActiveTab={nav}
        user={user}
        onLogout={handleLogout}
        onUpdateName={updateUserName}
        onSwitchRole={() => setRole(null)}
        onSearch={handleSearch}
      />
    ),
    map: <LiveMapScreen setActiveTab={nav} />,
    nearest: <NearestStopScreen setActiveTab={nav} />,
    tickets: <TicketsScreen setActiveTab={nav} user={user} defaultTo={searchDest} />,
    chat: <VoiceChatScreen setActiveTab={nav} />,
    rewards: <RewardsScreen setActiveTab={nav} user={user} />,
  };

  return screens[activeTab] || screens.home;
}
