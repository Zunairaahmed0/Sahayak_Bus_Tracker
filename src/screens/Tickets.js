import React, { useState, useEffect } from "react";
import { Home, Map, Ticket, MessageCircle, Gift } from "lucide-react";
import { db, auth } from "../firebase/config";
import { ref, push, onValue } from "firebase/database";
import { onAuthStateChanged } from "firebase/auth";
import { calculatePMPMLFare, calculateDuration } from "../constants/data";
// eslint-disable-next-line no-unused-vars
import { PMPML_ROUTES_DATA, findRoutesBetween } from "../constants/routeData";

// ── DATA ───────────────────────────────────────────────────
const POPULAR_IDS = [
  "103C-D", "103B-D", "115P-D", "117-D",
  "10-D",   "100-D",  "121-D",  "129-D",
];
const MH_ROUTES = POPULAR_IDS.map((id) => {
  const r = PMPML_ROUTES_DATA.find((x) => x.routeId === id);
  if (!r) return null;
  return {
    from: r.from, to: r.to,
    fare: calculatePMPMLFare(r.km),
    duration: calculateDuration(r.km),
    buses: Math.floor(r.km / 5) + 3,
    routeId: r.routeId,
  };
}).filter(Boolean);

const MH_CITIES = [
  ...new Set(PMPML_ROUTES_DATA.flatMap((r) => [r.from, r.to])),
].sort();

function generateBuses(from, to, date, baseFare) {
  return [
    {
      id: "bus-101",
      number: "101",
      type: "AC Deluxe",
      fare: baseFare,
      departure: "06:00",
      arrival: "09:30",
      crowd: "low",
      seatsLeft: 12,
      ecoPoints: Math.round(baseFare * 0.5),
    },
    {
      id: "bus-205",
      number: "205",
      type: "Non-AC",
      fare: Math.round(baseFare * 0.75),
      departure: "08:30",
      arrival: "12:00",
      crowd: "medium",
      seatsLeft: 6,
      ecoPoints: Math.round(baseFare * 0.4),
    },
    {
      id: "bus-301",
      number: "301",
      type: "AC Deluxe",
      fare: baseFare,
      departure: "10:00",
      arrival: "13:30",
      crowd: "high",
      seatsLeft: 2,
      ecoPoints: Math.round(baseFare * 0.5),
    },
    {
      id: "bus-410",
      number: "410",
      type: "Sleeper AC",
      fare: Math.round(baseFare * 1.5),
      departure: "14:00",
      arrival: "17:30",
      crowd: "low",
      seatsLeft: 18,
      ecoPoints: Math.round(baseFare * 0.7),
    },
    {
      id: "bus-502",
      number: "502",
      type: "Non-AC",
      fare: Math.round(baseFare * 0.75),
      departure: "18:00",
      arrival: "21:30",
      crowd: "medium",
      seatsLeft: 9,
      ecoPoints: Math.round(baseFare * 0.4),
    },
  ];
}

const OCCUPIED_SEATS = [3, 7, 11, 12, 13, 14, 17];

// ── QR CODE GENERATOR (pure JS, no library needed) ─────────
function QRDisplay({ data, size = 160 }) {
  // Use Google Charts QR API — free, no key needed
  const url = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}&color=1B5E20&bgcolor=ffffff&qzone=2`;
  return (
    <img
      src={url}
      alt="QR Code"
      style={{ width: size, height: size, borderRadius: 8 }}
    />
  );
}

// ── CROWD BADGE ────────────────────────────────────────────
function CrowdBadge({ level }) {
  const map = {
    low: ["#43A047", "#E8F5E9"],
    medium: ["#FB8C00", "#FFF3E0"],
    high: ["#E53935", "#FFEBEE"],
  };
  const [color, bg] = map[level] || map.low;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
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
          width: 7,
          height: 7,
          borderRadius: "50%",
          background: color,
          display: "inline-block",
        }}
      />
      {level} crowd
    </span>
  );
}

// ── STEP INDICATOR ─────────────────────────────────────────
function Steps({ current }) {
  const steps = ["Search", "Select Bus", "Details", "Payment", "Confirmed"];
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: "12px 16px",
        background: "#fff",
        borderBottom: "1px solid #F0F0F0",
        overflowX: "auto",
      }}
    >
      {steps.map((s, i) => (
        <React.Fragment key={s}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                background: i <= current ? "#2E7D32" : "#E0E0E0",
                color: i <= current ? "#fff" : "#aaa",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 800,
                transition: "all 0.3s",
              }}
            >
              {i < current ? "✓" : i + 1}
            </div>
            <span
              style={{
                fontSize: 9,
                color: i === current ? "#2E7D32" : "#aaa",
                fontWeight: i === current ? 700 : 400,
                whiteSpace: "nowrap",
              }}
            >
              {s}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              style={{
                flex: 1,
                height: 2,
                background: i < current ? "#2E7D32" : "#E0E0E0",
                margin: "0 4px",
                marginBottom: 14,
                minWidth: 12,
                transition: "background 0.3s",
              }}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ── MAIN TICKETS COMPONENT ─────────────────────────────────
export default function TicketsScreen({ setActiveTab, defaultTo = "" }) {
  const [tab, setTab] = useState("book");
  const [step, setStep] = useState(0); // 0=search, 1=buslist, 2=details, 3=payment, 4=confirmed
  const [myTickets, setMyTickets] = useState([]);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);

  // Booking state
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(defaultTo);
  const [date, setDate] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [showFromDrop, setShowFromDrop] = useState(false);
  const [showToDrop, setShowToDrop] = useState(false);
  const [showPassDrop, setShowPassDrop] = useState(false);
  const [showCal, setShowCal] = useState(false);
  const [busList, setBusList] = useState([]);
  const [selectedBus, setSelectedBus] = useState(null);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [payMethod, setPayMethod] = useState("online");
  const [booking, setBooking] = useState(null);
  const [paying, setPaying] = useState(false);
  const [useEco, setUseEco] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [testCardNum, setTestCardNum] = useState("4111 1111 1111 1111");
  const [testExpiry, setTestExpiry] = useState("12/26");
  const [testCvv, setTestCvv] = useState("");

  // Pre-fill destination from home screen search
  useEffect(() => { if (defaultTo) setTo(defaultTo); }, [defaultTo]);

  // Track auth state and load only this user's tickets
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (!user) { setMyTickets([]); return; }

      const ticketsRef = ref(db, `users/${user.uid}/tickets`);
      const unsubDb = onValue(ticketsRef, (snap) => {
        const data = snap.val();
        if (data) {
          const arr = Object.entries(data)
            .map(([id, t]) => ({ id, ...t }))
            .sort((a, b) => b.bookedAt - a.bookedAt);
          setMyTickets(arr);
        } else {
          setMyTickets([]);
        }
      });
      return unsubDb;
    });
    return () => unsubAuth();
  }, []);

  const searchBuses = () => {
    if (!from || !to || !date) {
      alert("Please fill all fields");
      return;
    }
    if (from === to) {
      alert("From and To cannot be same");
      return;
    }
    const matches = findRoutesBetween(from, to);
    const fare = matches.length > 0 ? matches[0].fare : calculatePMPMLFare(20);
    setBusList(generateBuses(from, to, date, fare));
    setStep(1);
  };

  const selectBus = (bus) => {
    setSelectedBus(bus);
    setSelectedSeat(null);
    setStep(2);
  };

  const proceedToPayment = () => {
    if (!name.trim()) { alert("Please enter passenger name"); return; }
    if (!phone.trim() || phone.length < 10) { alert("Please enter a valid 10-digit mobile number"); return; }
    if (!selectedSeat) { alert("Please select a seat"); return; }
    setStep(3);
  };

  const saveTicket = (method, paymentId = null) => {
    const uid = currentUser?.uid;
    const bookingRef = "SAH" + Math.random().toString(36).substring(2, 9).toUpperCase();
    const ticketData = {
      bookingRef, from, to, date,
      busNumber: selectedBus.number,
      busType: selectedBus.type,
      seat: selectedSeat + "A",
      departure: selectedBus.departure,
      arrival: selectedBus.arrival,
      fare: totalFare,
      passengers,
      passengerName: name,
      passengerPhone: phone,
      passengerEmail: email,
      ecoPoints: selectedBus.ecoPoints,
      payMethod: method,
      paymentId: paymentId || null,
      status: "confirmed",
      bookedAt: Date.now(),
      userId: uid || null,
      qrData: `SAHAYAK|${bookingRef}|${from}-${to}|Bus${selectedBus.number}|Seat${selectedSeat}A|${date}|${name}`,
    };

    if (uid) {
      // Save under user's own node — only they can see it
      push(ref(db, `users/${uid}/tickets`), ticketData).catch(() => {});
    }
    setBooking(ticketData);
    setPaying(false);
    setStep(4);
  };

  const confirmPayment = async () => {
    if (!name.trim()) { alert("Please enter passenger name"); return; }
    if (!phone.trim() || phone.length < 10) { alert("Please enter a valid 10-digit mobile number"); return; }
    if (!selectedSeat) { alert("Please select a seat"); return; }

    // ── Cash: instant confirmation, no gateway ──
    if (payMethod === "cash") {
      saveTicket("cash");
      return;
    }

    // ── Razorpay online payment ──
    setPaying(true);

    // Load Razorpay script once
    if (!window.Razorpay) {
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://checkout.razorpay.com/v1/checkout.js";
        s.onload = resolve;
        s.onerror = () => reject(new Error("Razorpay script failed to load"));
        document.body.appendChild(s);
      }).catch(() => {
        setPaying(false);
        alert("Could not load payment gateway. Please choose Cash payment.");
        return null;
      });
      if (!window.Razorpay) return;
    }

    const rzp = new window.Razorpay({
      key: process.env.REACT_APP_RAZORPAY_KEY_ID || "rzp_test_1DP5mmOlF5G5ag",
      amount: totalFare * 100, // paise
      currency: "INR",
      name: "Sahayak",
      description: `Bus Ticket: ${from} → ${to}`,
      prefill: { name, contact: phone, email: email || "" },
      theme: { color: "#2E7D32" },
      handler: (response) => {
        saveTicket("razorpay", response.razorpay_payment_id);
      },
      modal: {
        ondismiss: () => setPaying(false),
      },
    });
    rzp.on("payment.failed", (resp) => {
      setPaying(false);
      // "No appropriate payment method" — fall back to built-in test modal
      if (resp?.error?.description?.includes("appropriate payment method") ||
          resp?.error?.code === "BAD_REQUEST_ERROR") {
        setShowTestModal(true);
      } else {
        alert("Payment failed. Please try again or choose Cash.");
      }
    });
    rzp.open();
    // Also handle "No appropriate payment method found" which fires as an alert before failing
    // by listening to the checkout close event after a short delay
    setTimeout(() => {
      // If rzp closed without calling handler (no payment methods), show test modal
    }, 100);
  };

  const resetBooking = () => {
    setStep(0);
    setFrom("");
    setTo("");
    setDate("");
    setSelectedBus(null);
    setSelectedSeat(null);
    setName("");
    setPhone("");
    setEmail("");
    setBooking(null);
    setUseEco(false);
  };

  const totalFare = selectedBus
    ? selectedBus.fare * passengers + 5 - (useEco ? 10 : 0)
    : 0;

  // Calendar
  const today = new Date();
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [calYear, setCalYear] = useState(today.getFullYear());
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const inputStyle = {
    width: "100%",
    background: "#F5F7F5",
    border: "1.5px solid transparent",
    borderRadius: 10,
    padding: "12px 14px",
    fontSize: 14,
    outline: "none",
    boxSizing: "border-box",
    color: "#1A1A1A",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Header */}
      <div
        style={{ background: "#2E7D32", padding: "48px 16px 0", flexShrink: 0 }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 0,
          }}
        >
          {step > 0 && tab === "book" && (
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              style={{
                background: "rgba(255,255,255,0.2)",
                border: "none",
                color: "#fff",
                width: 32,
                height: 32,
                borderRadius: 16,
                fontSize: 18,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ‹
            </button>
          )}
          <span style={{ fontSize: 18, fontWeight: 700, color: "#fff", display: "flex", alignItems: "center", gap: 6 }}>
            <Ticket size={18} color="#fff" /> Bus Tickets
          </span>
        </div>
      </div>

      {/* Tab bar */}
      <div
        style={{
          background: "#fff",
          display: "flex",
          padding: "10px 16px",
          gap: 8,
          borderBottom: "1px solid #E0E0E0",
          flexShrink: 0,
        }}
      >
        {[
          ["book", "Book Ticket"],
          ["my", "📋 My Tickets"],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              if (id === "book") setStep(0);
            }}
            style={{
              flex: 1,
              padding: "10px",
              border: tab === id ? "2px solid #2E7D32" : "1px solid #E0E0E0",
              borderRadius: 999,
              background: "transparent",
              color: tab === id ? "#2E7D32" : "#888",
              fontWeight: tab === id ? 700 : 500,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Step indicator (only during booking) */}
      {tab === "book" && step > 0 && step < 4 && <Steps current={step} />}

      <div
        style={{ flex: 1, overflowY: "auto", background: "#F5F7F5" }}
        onClick={() => {
          setShowFromDrop(false);
          setShowToDrop(false);
          setShowPassDrop(false);
          setShowCal(false);
        }}
      >
        {/* ── STEP 0: SEARCH ── */}
        {tab === "book" && step === 0 && (
          <div
            style={{
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              paddingBottom: 90,
            }}
          >
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>
                🔍 Search Buses
              </div>

              {/* From / To */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                {/* FROM */}
                <div
                  style={{ position: "relative" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    From
                  </div>
                  <button
                    onClick={() => {
                      setShowFromDrop(!showFromDrop);
                      setShowToDrop(false);
                    }}
                    style={{
                      ...inputStyle,
                      textAlign: "left",
                      border: showFromDrop
                        ? "1.5px solid #2E7D32"
                        : "1.5px solid transparent",
                      display: "flex",
                      justifyContent: "space-between",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ color: from ? "#1A1A1A" : "#aaa" }}>
                      {from || "Select city"}
                    </span>
                    <span style={{ color: "#aaa" }}>▼</span>
                  </button>
                  {showFromDrop && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        background: "#fff",
                        borderRadius: 12,
                        boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                        zIndex: 999,
                        maxHeight: 200,
                        overflowY: "auto",
                      }}
                    >
                      {MH_CITIES.map((c) => (
                        <button
                          key={c}
                          onClick={() => {
                            setFrom(c);
                            setShowFromDrop(false);
                          }}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "10px 14px",
                            border: "none",
                            background: from === c ? "#E8F5E9" : "#fff",
                            color: from === c ? "#2E7D32" : "#1A1A1A",
                            fontWeight: from === c ? 700 : 400,
                            textAlign: "left",
                            cursor: "pointer",
                            fontSize: 14,
                          }}
                        >
                          🏙️ {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* TO */}
                <div
                  style={{ position: "relative" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    To
                  </div>
                  <button
                    onClick={() => {
                      setShowToDrop(!showToDrop);
                      setShowFromDrop(false);
                    }}
                    style={{
                      ...inputStyle,
                      textAlign: "left",
                      border: showToDrop
                        ? "1.5px solid #2E7D32"
                        : "1.5px solid transparent",
                      display: "flex",
                      justifyContent: "space-between",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ color: to ? "#1A1A1A" : "#aaa" }}>
                      {to || "Select city"}
                    </span>
                    <span style={{ color: "#aaa" }}>▼</span>
                  </button>
                  {showToDrop && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        background: "#fff",
                        borderRadius: 12,
                        boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                        zIndex: 999,
                        maxHeight: 200,
                        overflowY: "auto",
                      }}
                    >
                      {MH_CITIES.filter((c) => c !== from).map((c) => (
                        <button
                          key={c}
                          onClick={() => {
                            setTo(c);
                            setShowToDrop(false);
                          }}
                          style={{
                            display: "block",
                            width: "100%",
                            padding: "10px 14px",
                            border: "none",
                            background: to === c ? "#E8F5E9" : "#fff",
                            color: to === c ? "#2E7D32" : "#1A1A1A",
                            fontWeight: to === c ? 700 : 400,
                            textAlign: "left",
                            cursor: "pointer",
                            fontSize: 14,
                          }}
                        >
                          🏙️ {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Swap button */}
              {from && to && (
                <button
                  onClick={() => {
                    const tmp = from;
                    setFrom(to);
                    setTo(tmp);
                  }}
                  style={{
                    display: "block",
                    margin: "-20px auto 8px",
                    background: "#E8F5E9",
                    border: "2px solid #fff",
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    fontSize: 16,
                    cursor: "pointer",
                    color: "#2E7D32",
                  }}
                >
                  ⇄
                </button>
              )}

              {/* Date / Passengers */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                {/* Date */}
                <div
                  style={{ position: "relative" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    Journey Date
                  </div>
                  <button
                    onClick={() => {
                      setShowCal(!showCal);
                      setShowPassDrop(false);
                    }}
                    style={{
                      ...inputStyle,
                      textAlign: "left",
                      border: showCal
                        ? "1.5px solid #2E7D32"
                        : "1.5px solid transparent",
                      display: "flex",
                      justifyContent: "space-between",
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{ color: date ? "#1A1A1A" : "#aaa", fontSize: 13 }}
                    >
                      {date || "dd-mm-yyyy"}
                    </span>
                    <span>📅</span>
                  </button>
                  {showCal && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        background: "#fff",
                        borderRadius: 12,
                        boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                        zIndex: 999,
                        padding: 12,
                        width: 220,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <button
                          onClick={() => {
                            if (calMonth === 0) {
                              setCalMonth(11);
                              setCalYear((y) => y - 1);
                            } else setCalMonth((m) => m - 1);
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            fontSize: 16,
                          }}
                        >
                          ‹
                        </button>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>
                          {monthNames[calMonth]}, {calYear}
                        </span>
                        <button
                          onClick={() => {
                            if (calMonth === 11) {
                              setCalMonth(0);
                              setCalYear((y) => y + 1);
                            } else setCalMonth((m) => m + 1);
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            fontSize: 16,
                          }}
                        >
                          ›
                        </button>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(7, 1fr)",
                          gap: 2,
                          textAlign: "center",
                        }}
                      >
                        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                          <div
                            key={d}
                            style={{
                              fontSize: 10,
                              color: "#888",
                              padding: "2px 0",
                              fontWeight: 600,
                            }}
                          >
                            {d}
                          </div>
                        ))}
                        {Array(firstDay)
                          .fill(null)
                          .map((_, i) => (
                            <div key={`e${i}`} />
                          ))}
                        {Array(daysInMonth)
                          .fill(null)
                          .map((_, i) => {
                            const d = i + 1;
                            const thisDate = new Date(calYear, calMonth, d);
                            const isPast =
                              thisDate <
                              new Date(
                                today.getFullYear(),
                                today.getMonth(),
                                today.getDate(),
                              );
                            const sel =
                              date ===
                              `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                            return (
                              <button
                                key={d}
                                disabled={isPast}
                                onClick={() => {
                                  setDate(
                                    `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
                                  );
                                  setShowCal(false);
                                }}
                                style={{
                                  padding: "5px 0",
                                  border: "none",
                                  borderRadius: 6,
                                  background: sel ? "#2E7D32" : "transparent",
                                  color: isPast
                                    ? "#ddd"
                                    : sel
                                      ? "#fff"
                                      : "#1A1A1A",
                                  fontWeight: sel ? 700 : 400,
                                  fontSize: 12,
                                  cursor: isPast ? "not-allowed" : "pointer",
                                }}
                              >
                                {d}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Passengers */}
                <div
                  style={{ position: "relative" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    Passengers
                  </div>
                  <button
                    onClick={() => {
                      setShowPassDrop(!showPassDrop);
                      setShowCal(false);
                    }}
                    style={{
                      ...inputStyle,
                      textAlign: "left",
                      border: showPassDrop
                        ? "1.5px solid #2E7D32"
                        : "1.5px solid transparent",
                      display: "flex",
                      justifyContent: "space-between",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ fontSize: 13 }}>
                      👤 {passengers} passenger{passengers > 1 ? "s" : ""}
                    </span>
                    <span style={{ color: "#aaa" }}>▼</span>
                  </button>
                  {showPassDrop && (
                    <div
                      style={{
                        position: "absolute",
                        top: "100%",
                        right: 0,
                        background: "#fff",
                        borderRadius: 12,
                        boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                        zIndex: 999,
                        width: 160,
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <button
                          key={n}
                          onClick={() => {
                            setPassengers(n);
                            setShowPassDrop(false);
                          }}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            width: "100%",
                            padding: "10px 14px",
                            border: "none",
                            background: passengers === n ? "#E8F5E9" : "#fff",
                            color: passengers === n ? "#2E7D32" : "#1A1A1A",
                            fontWeight: passengers === n ? 700 : 400,
                            cursor: "pointer",
                            fontSize: 14,
                          }}
                        >
                          👤 {n} passenger{n > 1 ? "s" : ""}{" "}
                          {passengers === n && "✓"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={searchBuses}
                style={{
                  width: "100%",
                  background: from && to && date ? "#2E7D32" : "#A5D6A7",
                  color: "#fff",
                  border: "none",
                  borderRadius: 999,
                  padding: "14px",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
              >
                🔍 Search Buses
              </button>
            </div>

            {/* Quick Routes */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>
                ⚡ Popular Routes
              </div>
              {MH_ROUTES.slice(0, 5).map((r, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setFrom(r.from);
                    setTo(r.to);
                  }}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "13px 0",
                    width: "100%",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    borderBottom:
                      i < MH_ROUTES.slice(0, 5).length - 1
                        ? "1px solid #F0F0F0"
                        : "none",
                  }}
                >
                  <span
                    style={{ fontSize: 15, fontWeight: 500, color: "#1A1A1A" }}
                  >
                    {r.from} → {r.to}
                  </span>
                  <div
                    style={{ display: "flex", gap: 8, alignItems: "center" }}
                  >
                    <span style={{ fontSize: 11, color: "#888" }}>
                      {r.duration}
                    </span>
                    <span
                      style={{
                        background: "#E8F5E9",
                        color: "#2E7D32",
                        padding: "3px 12px",
                        borderRadius: 999,
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      ₹{r.fare}+
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── STEP 1: BUS LIST ── */}
        {tab === "book" && step === 1 && (
          <div
            style={{
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              paddingBottom: 90,
            }}
          >
            {/* Summary bar */}
            <div
              style={{
                background: "#fff",
                borderRadius: 12,
                padding: "12px 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>
                  🚌 {from} → {to}
                </div>
                <div style={{ fontSize: 12, color: "#888", marginTop: 2 }}>
                  {date} • {passengers} passenger{passengers > 1 ? "s" : ""}
                </div>
              </div>
              <button
                onClick={() => setStep(0)}
                style={{
                  background: "none",
                  border: "1px solid #E0E0E0",
                  borderRadius: 999,
                  padding: "5px 12px",
                  fontSize: 12,
                  cursor: "pointer",
                  color: "#555",
                }}
              >
                Edit
              </button>
            </div>

            {busList.map((bus) => (
              <div
                key={bus.id}
                style={{
                  background: "#fff",
                  borderRadius: 16,
                  padding: 16,
                  boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 10,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        background: "#2E7D32",
                        borderRadius: 12,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#fff",
                        fontWeight: 800,
                        fontSize: 14,
                      }}
                    >
                      {bus.number}
                    </div>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>
                        {bus.type}
                      </div>
                      <div style={{ display: "flex", gap: 8, marginTop: 3 }}>
                        <CrowdBadge level={bus.crowd} />
                        <span
                          style={{
                            background: "#F5F5F5",
                            color: "#555",
                            padding: "3px 10px",
                            borderRadius: 999,
                            fontSize: 12,
                          }}
                        >
                          {bus.seatsLeft} seats left
                        </span>
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        color: "#2E7D32",
                      }}
                    >
                      ₹{bus.fare}
                    </div>
                    <div style={{ fontSize: 11, color: "#888" }}>
                      per person
                    </div>
                  </div>
                </div>

                {/* Time bar */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>
                      {bus.departure}
                    </div>
                    <div style={{ fontSize: 11, color: "#888" }}>{from}</div>
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#2E7D32",
                      }}
                    />
                    <div
                      style={{
                        flex: 1,
                        height: 2,
                        background: "#E0E0E0",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                          transform: "translate(-50%,-50%)",
                          background: "#F5F7F5",
                          padding: "0 6px",
                          fontSize: 10,
                          color: "#888",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {MH_ROUTES.find((r) => r.from === from && r.to === to)
                          ?.duration || "~3h"}
                      </div>
                    </div>
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#E53935",
                      }}
                    />
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>
                      {bus.arrival}
                    </div>
                    <div style={{ fontSize: 11, color: "#888" }}>{to}</div>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 12, color: "#2E7D32" }}>
                    🌱 Earn {bus.ecoPoints} EcoPoints
                  </span>
                  <button
                    onClick={() => selectBus(bus)}
                    style={{
                      background: "#2E7D32",
                      color: "#fff",
                      border: "none",
                      borderRadius: 999,
                      padding: "10px 20px",
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Select Seats
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── STEP 2: PASSENGER DETAILS + SEAT ── */}
        {tab === "book" && step === 2 && selectedBus && (
          <div
            style={{
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              paddingBottom: 100,
            }}
          >
            {/* Booking summary */}
            <div
              style={{ background: "#E8F5E9", borderRadius: 16, padding: 16 }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 15 }}>
                  <Ticket size={15} style={{ marginRight: 4 }} /> Booking Details
                </span>
                <button
                  onClick={() => setStep(1)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2E7D32",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  Change
                </button>
              </div>
              {[
                ["Route", `${from} → ${to}`],
                ["Bus", `${selectedBus.number} (${selectedBus.type})`],
                ["Departure", selectedBus.departure],
                ["Price", `₹${selectedBus.fare} × ${passengers}`],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 13, color: "#555" }}>{k}:</span>
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: k === "Price" ? "#2E7D32" : "#1A1A1A",
                    }}
                  >
                    {v}
                  </span>
                </div>
              ))}
            </div>

            {/* Passenger details */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                👤 Passenger Details
              </div>
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div>
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    Full Name *
                  </div>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter passenger name"
                    style={inputStyle}
                    onFocus={(e) =>
                      (e.target.style.border = "1.5px solid #2E7D32")
                    }
                    onBlur={(e) =>
                      (e.target.style.border = "1.5px solid transparent")
                    }
                  />
                </div>
                <div>
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    Mobile Number *
                  </div>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    type="tel"
                    style={inputStyle}
                    onFocus={(e) =>
                      (e.target.style.border = "1.5px solid #2E7D32")
                    }
                    onBlur={(e) =>
                      (e.target.style.border = "1.5px solid transparent")
                    }
                  />
                </div>
                <div>
                  <div
                    style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}
                  >
                    Email (Optional)
                  </div>
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@example.com"
                    type="email"
                    style={inputStyle}
                    onFocus={(e) =>
                      (e.target.style.border = "1.5px solid #2E7D32")
                    }
                    onBlur={(e) =>
                      (e.target.style.border = "1.5px solid transparent")
                    }
                  />
                </div>
              </div>
            </div>

            {/* Seat selection */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                💺 Select Seat
              </div>
              <div
                style={{ background: "#F5F7F5", borderRadius: 12, padding: 16 }}
              >
                <div style={{ textAlign: "center", marginBottom: 12 }}>
                  <span
                    style={{
                      fontSize: 11,
                      color: "#888",
                      background: "#E0E0E0",
                      padding: "4px 16px",
                      borderRadius: 999,
                    }}
                  >
                    Driver
                  </span>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      background: "#9E9E9E",
                      borderRadius: 8,
                      margin: "6px auto 12px",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 8,
                  }}
                >
                  {Array(20)
                    .fill(null)
                    .map((_, i) => {
                      const seatNum = i + 1;
                      const isOccupied = OCCUPIED_SEATS.includes(seatNum);
                      const isSelected = selectedSeat === seatNum;
                      return (
                        <button
                          key={seatNum}
                          disabled={isOccupied}
                          onClick={() => setSelectedSeat(seatNum)}
                          style={{
                            width: "100%",
                            aspectRatio: "1",
                            borderRadius: "50%",
                            border: "none",
                            background: isOccupied
                              ? "#E0E0E0"
                              : isSelected
                                ? "#2E7D32"
                                : "#C8E6C9",
                            color: isOccupied
                              ? "#aaa"
                              : isSelected
                                ? "#fff"
                                : "#1B5E20",
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: isOccupied ? "not-allowed" : "pointer",
                            transition: "all 0.2s",
                          }}
                        >
                          {seatNum}
                        </button>
                      );
                    })}
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: 16,
                    marginTop: 12,
                  }}
                >
                  {[
                    ["#C8E6C9", "#1B5E20", "Available"],
                    ["#2E7D32", "#fff", "Selected"],
                    ["#E0E0E0", "#aaa", "Occupied"],
                  ].map(([bg, color, label]) => (
                    <div
                      key={label}
                      style={{ display: "flex", alignItems: "center", gap: 5 }}
                    >
                      <div
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: "50%",
                          background: bg,
                        }}
                      />
                      <span style={{ fontSize: 11, color: "#555" }}>
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
                {selectedSeat && (
                  <div
                    style={{
                      textAlign: "center",
                      background: "#E8F5E9",
                      borderRadius: 999,
                      padding: "6px 16px",
                      margin: "10px auto 0",
                      display: "block",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#2E7D32",
                      }}
                    >
                      Seat {selectedSeat}A Selected ✓
                    </span>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={proceedToPayment}
              style={{
                width: "100%",
                background: "#2E7D32",
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "15px",
                fontSize: 15,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Continue to Payment →
            </button>
          </div>
        )}

        {/* ── STEP 3: PAYMENT ── */}
        {tab === "book" && step === 3 && selectedBus && (
          <div
            style={{
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              paddingBottom: 100,
            }}
          >
            {/* Price summary */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                💳 Payment Summary
              </div>
              {[
                ["Base Fare", `₹${selectedBus.fare} × ${passengers}`, false],
                ["Convenience Fee", "₹5", false],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: 14, color: "#555" }}>{k}</span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{v}</span>
                </div>
              ))}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={useEco}
                    onChange={(e) => setUseEco(e.target.checked)}
                    id="eco"
                    style={{ accentColor: "#2E7D32" }}
                  />
                  <label
                    htmlFor="eco"
                    style={{
                      fontSize: 14,
                      color: "#2E7D32",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    EcoPoints Discount
                  </label>
                </div>
                <span
                  style={{ fontSize: 14, fontWeight: 600, color: "#2E7D32" }}
                >
                  -₹10
                </span>
              </div>
              <div
                style={{
                  borderTop: "1px solid #F0F0F0",
                  paddingTop: 10,
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontSize: 16, fontWeight: 800 }}>
                  Total Amount
                </span>
                <span
                  style={{ fontSize: 20, fontWeight: 900, color: "#2E7D32" }}
                >
                  ₹{totalFare}
                </span>
              </div>
              <div
                style={{
                  textAlign: "center",
                  marginTop: 8,
                  background: "#E8F5E9",
                  borderRadius: 999,
                  padding: "5px",
                }}
              >
                <span style={{ fontSize: 12, color: "#2E7D32" }}>
                  🌱 You'll earn {selectedBus.ecoPoints} EcoPoints
                </span>
              </div>
            </div>

            {/* Payment method */}
            <div
              style={{
                background: "#fff",
                borderRadius: 16,
                padding: 16,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>
                💎 Payment Method
              </div>
              {[
                ["online", "📱", "Pay Online", "UPI · Card · Net Banking · Wallet"],
                ["cash", "💵", "Cash", "Pay to conductor on the bus"],
              ].map(([id, icon, label, sub]) => (
                <button
                  key={id}
                  onClick={() => setPayMethod(id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                    padding: "16px",
                    border: `2px solid ${payMethod === id ? "#2E7D32" : "#F0F0F0"}`,
                    borderRadius: 12,
                    background: payMethod === id ? "#F1F8F1" : "#fff",
                    cursor: "pointer",
                    textAlign: "left",
                    marginBottom: 10,
                    transition: "all 0.2s",
                  }}
                >
                  <div
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      border: `2px solid ${payMethod === id ? "#2E7D32" : "#E0E0E0"}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {payMethod === id && (
                      <div style={{ width: 11, height: 11, borderRadius: "50%", background: "#2E7D32" }} />
                    )}
                  </div>
                  <span style={{ fontSize: 22 }}>{icon}</span>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: payMethod === id ? 700 : 500, color: "#1A1A1A" }}>{label}</div>
                    <div style={{ fontSize: 12, color: "#888", marginTop: 2 }}>{sub}</div>
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={confirmPayment}
              disabled={paying}
              style={{
                width: "100%",
                background: paying ? "#A5D6A7" : "#2E7D32",
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "16px",
                fontSize: 16,
                fontWeight: 700,
                cursor: paying ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              {paying
                ? "⏳ Processing..."
                : payMethod === "cash"
                ? `✅ Confirm Booking (Cash ₹${totalFare})`
                : `✅ Pay ₹${totalFare} Online`}
            </button>

            {/* Fallback test button if Razorpay has no methods enabled */}
            {payMethod === "online" && (
              <button
                onClick={() => setShowTestModal(true)}
                style={{
                  width: "100%", background: "none",
                  border: "1px dashed #ccc", borderRadius: 999,
                  padding: "10px", fontSize: 12, color: "#888",
                  cursor: "pointer", marginTop: 4,
                }}
              >
                🧪 Use Test Card (if Razorpay shows "no payment method")
              </button>
            )}
          </div>
        )}

        {/* ── STEP 4: CONFIRMED ── */}
        {tab === "book" && step === 4 && booking && (
          <div style={{ padding: 16, paddingBottom: 90 }}>
            <div
              style={{
                background: "#E8F5E9",
                borderRadius: 20,
                padding: 24,
                textAlign: "center",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  background: "#2E7D32",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 28,
                  margin: "0 auto 16px",
                }}
              >
                ✓
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: "#2E7D32",
                  marginBottom: 4,
                }}
              >
                Booking Confirmed! 🎉
              </div>
              <div style={{ fontSize: 14, color: "#555", marginBottom: 16 }}>
                Your ticket has been saved successfully
              </div>
              <div style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>
                Booking Reference
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 900,
                  color: "#2E7D32",
                  letterSpacing: 2,
                  marginBottom: 20,
                }}
              >
                {booking.bookingRef}
              </div>

              {/* QR CODE */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: 16,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  }}
                >
                  <QRDisplay data={booking.qrData} size={150} />
                  <div
                    style={{
                      fontSize: 11,
                      color: "#888",
                      marginTop: 8,
                      textAlign: "center",
                    }}
                  >
                    Scan to verify ticket
                  </div>
                </div>
              </div>

              {/* Details */}
              {[
                ["Route", `${booking.from} → ${booking.to}`],
                ["Bus", booking.busNumber],
                ["Seat", booking.seat],
                ["Departure", booking.departure],
                ["Passenger", booking.passengerName],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "6px 0",
                    borderBottom: "1px solid #C8E6C9",
                  }}
                >
                  <span style={{ fontSize: 13, color: "#555" }}>{k}:</span>
                  <span
                    style={{ fontSize: 13, fontWeight: 700, color: "#1A1A1A" }}
                  >
                    {v}
                  </span>
                </div>
              ))}
              <div
                style={{
                  marginTop: 12,
                  background: "#fff",
                  borderRadius: 999,
                  padding: "8px 16px",
                  display: "inline-block",
                }}
              >
                <span
                  style={{ fontSize: 13, color: "#2E7D32", fontWeight: 700 }}
                >
                  🌱 You earned {booking.ecoPoints} EcoPoints!
                </span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => {
                  setTab("my");
                  resetBooking();
                }}
                style={{
                  flex: 1,
                  background: "#fff",
                  border: "1.5px solid #E0E0E0",
                  borderRadius: 999,
                  padding: "14px",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                ⬛ View My Tickets
              </button>
              <button
                onClick={resetBooking}
                style={{
                  flex: 1,
                  background: "#2E7D32",
                  color: "#fff",
                  border: "none",
                  borderRadius: 999,
                  padding: "14px",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Ticket size={14} style={{ marginRight: 4 }} /> Book Another
              </button>
            </div>
          </div>
        )}

        {/* ── MY TICKETS ── */}
        {tab === "my" && (
          <div
            style={{
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              paddingBottom: 90,
            }}
          >
            {/* Account info bar */}
            {currentUser && (
              <div style={{
                background: "#fff", borderRadius: 12, padding: "12px 16px",
                display: "flex", alignItems: "center", gap: 10,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
              }}>
                <div style={{
                  width: 38, height: 38, borderRadius: "50%",
                  background: "#2E7D32", color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: 800, fontSize: 16, flexShrink: 0,
                }}>
                  {(currentUser.displayName || currentUser.phoneNumber || "U")[0].toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {currentUser.displayName || "My Account"}
                  </div>
                  <div style={{ fontSize: 12, color: "#888" }}>
                    {currentUser.phoneNumber || currentUser.email || currentUser.uid.slice(0, 8)}
                    {" · "}{myTickets.length} ticket{myTickets.length !== 1 ? "s" : ""}
                  </div>
                </div>
              </div>
            )}

            {myTickets.length === 0 ? (
              <div style={{ textAlign: "center", padding: 40, color: "#888" }}>
                <div style={{ marginBottom: 12 }}><Ticket size={48} color="#9E9E9E" /></div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>
                  No tickets yet
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  Book your first bus ticket!
                </div>
                <button
                  onClick={() => setTab("book")}
                  style={{
                    marginTop: 16,
                    background: "#2E7D32",
                    color: "#fff",
                    border: "none",
                    borderRadius: 999,
                    padding: "12px 24px",
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Book Now
                </button>
              </div>
            ) : (
              myTickets.map((t) => (
                <div
                  key={t.id}
                  style={{
                    background: "#fff",
                    borderRadius: 16,
                    padding: 16,
                    boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <Ticket size={22} color="#2E7D32" />
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 700 }}>
                          {t.from} → {t.to}
                        </div>
                        <div
                          style={{ fontSize: 12, color: "#888", marginTop: 1 }}
                        >
                          {t.date} • {t.passengerName}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                      <span style={{ background: "#E8F5E9", color: "#2E7D32", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                        ✓ Confirmed
                      </span>
                      <span style={{ fontSize: 10, color: "#aaa" }}>
                        {t.payMethod === "cash" ? "💵 Cash" : t.payMethod === "razorpay" ? "📱 Razorpay" : "🧪 Test"}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 24, marginBottom: 10 }}>
                    <div>
                      <div style={{ fontSize: 11, color: "#888" }}>
                        Bus & Seat
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>
                        {t.busNumber} - {t.seat}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: "#888" }}>
                        Departure
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>
                        {t.departure}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: "#888" }}>Paid</div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#2E7D32",
                        }}
                      >
                        ₹{t.fare}
                      </div>
                    </div>
                  </div>
                  {/* Show QR */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      padding: "10px 0",
                      borderTop: "1px solid #F0F0F0",
                    }}
                  >
                    <QRDisplay data={t.qrData || t.bookingRef} size={100} />
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      fontSize: 11,
                      color: "#888",
                      marginTop: 4,
                    }}
                  >
                    {t.bookingRef}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* ── TEST PAYMENT MODAL ── */}
      {showTestModal && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 9999,
          background: "rgba(0,0,0,0.5)",
          display: "flex", alignItems: "flex-end", justifyContent: "center",
        }}>
          <div style={{
            background: "#fff", borderRadius: "20px 20px 0 0",
            padding: 24, width: "100%", maxWidth: 420,
          }}>
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: "#2E7D32", fontWeight: 700, background: "#E8F5E9", display: "inline-block", padding: "4px 12px", borderRadius: 999, marginBottom: 8 }}>
                🧪 Test Mode
              </div>
              <div style={{ fontSize: 18, fontWeight: 800 }}>Simulate Card Payment</div>
              <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                Enable payment methods in Razorpay Dashboard for real checkout
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 20 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}>Card Number</div>
                <input value={testCardNum} onChange={e => setTestCardNum(e.target.value)}
                  style={{ width: "100%", background: "#F5F7F5", border: "1.5px solid #2E7D32", borderRadius: 10, padding: "11px 14px", fontSize: 15, fontFamily: "monospace", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}>Expiry</div>
                  <input value={testExpiry} onChange={e => setTestExpiry(e.target.value)} placeholder="MM/YY"
                    style={{ width: "100%", background: "#F5F7F5", border: "1.5px solid transparent", borderRadius: 10, padding: "11px 14px", fontSize: 14, boxSizing: "border-box" }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 5 }}>CVV</div>
                  <input value={testCvv} onChange={e => setTestCvv(e.target.value)} placeholder="123" maxLength={3} type="password"
                    style={{ width: "100%", background: "#F5F7F5", border: "1.5px solid transparent", borderRadius: 10, padding: "11px 14px", fontSize: 14, boxSizing: "border-box" }} />
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => { setShowTestModal(false); setPaying(false); }}
                style={{ flex: 1, background: "#F5F5F5", border: "none", borderRadius: 999, padding: "14px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                Cancel
              </button>
              <button
                onClick={async () => {
                  setShowTestModal(false);
                  setPaying(true);
                  await new Promise(r => setTimeout(r, 1500));
                  saveTicket("test_card", "test_pay_" + Math.random().toString(36).slice(2, 10).toUpperCase());
                }}
                style={{ flex: 2, background: "#2E7D32", color: "#fff", border: "none", borderRadius: 999, padding: "14px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
                ✅ Pay ₹{totalFare} (Test)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom nav */}
      <nav style={{ position: "fixed", bottom: 0, width: 390, background: "#fff", display: "flex", borderTop: "1px solid #E0E0E0", padding: "8px 0 16px", zIndex: 2000 }}>
        {[["home", Home, "Home"], ["map", Map, "Live Map"], ["tickets", Ticket, "Tickets"], ["chat", MessageCircle, "Voice Chat"], ["rewards", Gift, "Rewards"]].map(([id, Icon, label]) => {
          const isActive = id === "tickets";
          return (
            <button key={id} onClick={() => setActiveTab(id)} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", padding: "4px 0", border: "none", background: "none" }}>
              <div style={{ background: isActive ? "#E8F5E9" : "transparent", borderRadius: 10, padding: "3px 12px", transition: "background 0.2s" }}>
                <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} color={isActive ? "#2E7D32" : "#9E9E9E"} />
              </div>
              <span style={{ fontSize: 10, color: isActive ? "#2E7D32" : "#9E9E9E", fontWeight: isActive ? 700 : 500 }}>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
