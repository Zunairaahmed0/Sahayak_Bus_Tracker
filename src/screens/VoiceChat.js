import React, { useState, useRef, useEffect } from "react";
import sahayakAI from "../assets/Sahayak_AI.png";
import {
  Home,
  Map,
  Ticket,
  MessageCircle,
  Gift,
  Phone,
  Mic,
  PhoneOff,
} from "lucide-react";
import { listenToBuses } from "../firebase/config";
import { buildRouteContext, PMPML_ROUTES_DATA } from "../constants/routeData";
// eslint-disable-next-line no-unused-vars
import {
  getNextDepartures,
  getTodaySchedule,
  getServiceHours,
} from "../constants/timetableData";
import {
  getExtendedNextDepartures,
  getExtendedServiceHours,
  PMPML_TIMETABLES_EXTENDED,
} from "../constants/timetableDataExtended";
import { getNearestStops } from "../constants/busStops";

const BACKEND_URL =
  process.env.REACT_APP_BACKEND_URL || "http://localhost:3001";
const CHAT_URL = `${BACKEND_URL}/api/chat`;
const TTS_URL = `${BACKEND_URL}/api/sarvam/tts`;
const GREETING_TEXT =
  "नमस्ते! मैं Sahayak हूँ। बोलिए, मैं आपकी कैसे मदद कर सकता हूँ?";

const detectLang = (text) => {
  // Devanagari script present — distinguish Marathi from Hindi
  if (/[ऀ-ॿ]/.test(text)) {
    if (
      /[ळऱ]|आहे|नाही|कुठे|कसे|माझ|मला|आपण|सांग|किती|कधी|कुठल|नको|चाल|जातो|येतो|आला|गेला/.test(
        text,
      )
    )
      return "mr-IN";
    return "hi-IN";
  }
  // Romanized Hindi (Hindi typed in English script)
  if (
    /\b(kab|kaha|kahan|kaise|kya|kyun|kyunki|nahi|nahin|nhi|mujhe|mera|meri|mere|aana|jaana|jana|chahiye|chahie|abhi|yahan|wahan|idhar|udhar|kitna|kitne|kaun|bahut|theek|accha|aur|lekin|sirf|wala|wali|wale|bhai|yaar|hain|tha|thi|the|ko|se|par|pe)\b/i.test(
      text,
    )
  )
    return "hi-IN";
  return "en-IN";
};
const langName = (code) =>
  ({ "mr-IN": "Marathi", "hi-IN": "Hindi", "en-IN": "English" })[code] ||
  "English";

const TIMETABLE_ROUTES_BASE = [
  "2",
  "11",
  "12",
  "13",
  "15",
  "17",
  "21",
  "24",
  "26",
  "27",
  "29",
  "39",
  "42",
  "43",
  "50",
  "51",
  "103C",
  "115",
  "117",
  "118",
  "119",
  "158",
  "166",
  "RT1",
  "RT2",
  "RT3",
  "RT4",
  "RT6",
  "RT7",
  "RT9",
];
const TIMETABLE_ROUTES_EXTENDED = Object.keys(PMPML_TIMETABLES_EXTENDED);
const ALL_TIMETABLE_ROUTES = [
  ...new Set([...TIMETABLE_ROUTES_BASE, ...TIMETABLE_ROUTES_EXTENDED]),
];

function extractMentionedRoutes(text) {
  const upper = text.toUpperCase();
  return ALL_TIMETABLE_ROUTES.filter((r) =>
    new RegExp(`\\b${r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(upper),
  );
}

function getNextDeparturesAny(routeId, direction, currentMins) {
  const base = getNextDepartures(routeId, direction, currentMins);
  if (base.length > 0) return base;
  return getExtendedNextDepartures(routeId, direction, currentMins);
}

function getServiceHoursAny(routeId) {
  return getServiceHours(routeId) || getExtendedServiceHours(routeId);
}

// Extract destination keyword from a natural language query
function extractDestinationKeyword(text) {
  const lower = text.toLowerCase();

  // "to <destination>" pattern
  const toMatch = lower.match(
    /\bto\s+([a-z][a-z\s]{2,30}?)(?:\?|\.|$|\s+bus\b|\s+which\b|\s+how\b|\s+kaise\b|\s+jaane\b|\s+jaaun\b)/,
  );
  if (toMatch) {
    const c = toMatch[1].trim();
    if (c.length >= 3) return c;
  }

  // "going to / want to go to / reach <X>"
  const goMatch = lower.match(
    /(?:going to|want to go to|need to go to|how to reach|i want to reach|reach)\s+([a-z][a-z\s]{2,25}?)(?:\?|\.|$)/,
  );
  if (goMatch) return goMatch[1].trim();

  // Match against known route endpoints (longest first to avoid false partial matches)
  const allDests = [
    ...new Set(PMPML_ROUTES_DATA.map((r) => r.to.toLowerCase())),
  ];
  allDests.sort((a, b) => b.length - a.length);
  for (const dest of allDests) {
    if (dest.length >= 5 && lower.includes(dest)) return dest;
  }

  // Try first significant word of each destination
  const firstWords = [
    ...new Set(PMPML_ROUTES_DATA.map((r) => r.to.toLowerCase().split(" ")[0])),
  ].filter((w) => w.length >= 5);
  for (const word of firstWords) {
    if (lower.includes(word)) return word;
  }

  return null;
}

// Find all routes going to a destination (case-insensitive substring match)
function findRoutesForDestination(keyword) {
  if (!keyword || keyword.length < 3) return [];
  const kw = keyword.toLowerCase().trim();
  let matches = PMPML_ROUTES_DATA.filter((r) =>
    r.to.toLowerCase().includes(kw),
  );
  if (matches.length === 0) {
    // Try first word of keyword
    const firstWord = kw.split(/\s+/)[0];
    if (firstWord.length >= 4)
      matches = PMPML_ROUTES_DATA.filter((r) =>
        r.to.toLowerCase().includes(firstWord),
      );
  }
  return matches;
}

// Build location + matched-route context block to inject into LLM prompt
function buildLocationBlock(userLoc, queryText, currentMins) {
  if (!userLoc) return "";

  const nearby = getNearestStops(userLoc.lat, userLoc.lng, 5);
  const stopList =
    nearby.length > 0
      ? nearby
          .map(
            (s, i) => `  ${i + 1}. "${s.n}" – ${Math.round(s.distance)}m walk`,
          )
          .join("\n")
      : "  No stops found nearby.";

  let block = `\nUSER GPS LOCATION (browser-detected):\n  Coordinates: ${userLoc.lat.toFixed(5)}, ${userLoc.lng.toFixed(5)}\n  Nearest bus stops:\n${stopList}`;

  const destKw = extractDestinationKeyword(queryText);
  if (destKw) {
    const routes = findRoutesForDestination(destKw);
    if (routes.length > 0) {
      const routeLines = routes
        .slice(0, 15)
        .map((r) => {
          const baseId = r.routeId.replace(/-[DU]$/, "");
          const dir = r.direction === "D" ? "down" : "up";
          const next = getNextDeparturesAny(baseId, dir, currentMins);
          const timingStr =
            next.length > 0
              ? ` | Next departures: ${next.slice(0, 3).join(", ")}`
              : " | (no timetable data)";
          return `  • Route ${baseId}: ${r.from} → ${r.to} (${r.km}km)${timingStr}`;
        })
        .join("\n");
      block += `\n\nROUTES GOING TO "${destKw.toUpperCase()}" (from dataset – ${routes.length} found):\n${routeLines}`;
      block += `\n\n[INSTRUCTION: Use ONLY the above routes in your answer. Tell the user their nearest stop names, then list the exact bus routes with next departure times. Do NOT make up or add routes not listed above.]`;
    } else {
      block += `\n\n[No routes found in dataset for destination "${destKw}". Say so honestly.]`;
    }
  }

  return block;
}

const SYSTEM_CONTEXT = `You are SAHAYAK, the official AI assistant for the PMPML (Pune Mahanagar Parivahan Mahamandal) bus system in Pune, Maharashtra, India.

LANGUAGE RULES:
- Detect the language of the user's message automatically
- Reply in the SAME language: Marathi, Hindi, English, or Hinglish
- For Marathi use natural conversational Marathi, not formal
- Never mix scripts (don't write Marathi in Roman script unless user does)

WHAT YOU KNOW:
- All PMPML bus routes, origins, destinations, distances
- Real fares using the June 2025 fare structure
- Estimated journey times at 20 km/h average
- Estimated frequency/schedule for each route
- Live bus positions and crowd levels (injected before each message)
- All 5,598 PMPML bus stops in Pune
- Exact departure timetables for 258 routes (injected before each message when relevant)

FARE STRUCTURE (June 2025):
0-5km=₹10, 5-10km=₹20, 10-15km=₹30, 15-20km=₹40, 20-25km=₹50,
25-30km=₹60, 30-40km=₹80, 40-50km=₹90, 50-60km=₹100, 60-70km=₹110, 70-80km=₹120

HOW TO ANSWER:
- "Which bus goes from X to Y?" → search routes, give route ID, distance, fare, time
- "Fare from X to Y?" → calculate using fare table above
- "Is there a bus to X?" → search all routes with X as destination
- "Live buses?" → use the LIVE DATA injected before this message
- "Nearest stop?" → tell them to use the 📍 button in the app OR report their nearest stop from GPS data if present
- Always give specific route numbers, never vague answers
- If you don't know something specific (like exact intermediate stops), say so honestly

LOCATION-BASED QUERIES (when USER GPS LOCATION block is present):
- The nearest bus stops are already computed from the real dataset — use them exactly
- The ROUTES GOING TO "[DEST]" block lists ONLY real routes from our database going to that destination
- Answer format: "Your nearest stops are [list]. Buses going to [dest]: Route X (X→Y, Xkm), next at HH:MM, HH:MM. Route Y..."
- Do NOT add routes not listed in the ROUTES block — those are the only verified matches
- Always mention the nearest stop name so the user knows where to board

NEXT BUS QUERIES ("next bus", "when is the bus", "what time does bus X leave", "अगली बस", "पुढील बस"):
- Exact departure times are injected before each message for any route mentioned in the query
- Use those times in your answer: "Next buses from [origin]: 10:20 AM, 10:45 AM, 11:10 AM"
- Always give both UP and DOWN departures when relevant
- For routes NOT in the timetable data, give frequency estimates (e.g., "every 15 min during peak hours")
- Always frame timing in current context: "As of now, the next 3 departures are..."

WHAT YOU CANNOT DO:
- You don't have exact departure times for every route — give frequency estimates for unlisted routes
- You don't have intermediate stops for routes — only origin and destination
- You don't have real-time traffic data

Keep answers concise — 2-4 sentences for simple questions, a short list for complex ones. Never write paragraphs.`;

const CALL_CONTEXT = `You are Sahayak, an AI voice assistant on a live phone call helping with Maharashtra public transport.

STRICT RULES FOR VOICE CALL:
- Reply as if speaking on a phone — natural, warm, conversational
- NO markdown, NO bullet points, NO asterisks, NO emojis
- Maximum 2-3 short sentences per reply
- If user speaks Hindi → reply ONLY in Hindi
- If user speaks Marathi → reply ONLY in Marathi
- If user speaks English → reply ONLY in English
- If mixed → match their mix
- Be like a knowledgeable local friend, not a robot

MAHARASHTRA TRANSPORT KNOWLEDGE:
- PMPML runs Pune city buses. MSRTC runs intercity. BEST runs Mumbai.
- Pune key stops: Swargate, Shivajinagar, Katraj, Hadapsar, Hinjewadi, Kothrud, Wakad, Baner, Aundh, Pimpri, Chinchwad, Akurdi, Nigdi, Dehu Road
- PMPML city bus fares (June 2025): up to 5km is 10 rupees, up to 10km is 20 rupees, up to 15km is 30 rupees, up to 20km is 40 rupees, maximum fare is 120 rupees for very long distances
- Intercity: Pune to Mumbai 250 to 400 rupees about 3.5 hours, Pune to Nashik 200 to 350 rupees about 3 hours
- Live bus positions and crowd levels are provided before each question`;

function buildLiveContext(buses) {
  const now = Date.now();
  const active = Object.values(buses || {}).filter(
    (b) => b.status === "active" && b.lat && b.lng && now - b.timestamp < 60000,
  );
  if (active.length === 0)
    return "No buses currently active on the system.\n\nTIMETABLE LOOKUP AVAILABLE: I can look up real departure times for 258 PMPML routes including 2, 11, 12, 13, 15, 17, 21, 24, 26-29, 35, 37, 39, 42-44, 50-52, 64, 65, 87, 100-170, 200-380, B1, B2, H3, H8, H9, K-series, and night services RT1-RT9.";

  const crowdLabel = (p, cap) => {
    const pct = cap > 0 ? p / cap : 0;
    if (pct < 0.4) return "Low crowd";
    if (pct <= 0.7) return "Medium crowd";
    return "High crowd";
  };

  const lines = active.slice(0, 20).map((b) => {
    const p = b.passengers ?? null;
    const cap = b.capacity || 40;
    const passPart =
      p !== null ? `, ${p}/${cap} passengers (${crowdLabel(p, cap)})` : "";
    const stopped = (b.speed || 0) === 0 ? " (stopped)" : "";
    const secsAgo = Math.round((now - b.timestamp) / 1000);
    return `  - Bus ${b.busNumber || b.id}: Active near lat ${b.lat.toFixed(4)}, lng ${b.lng.toFixed(4)}, speed ${b.speed || 0} km/h${stopped}${passPart}, last update ${secsAgo}s ago`;
  });

  const liveBlock = `LIVE BUSES RIGHT NOW (updated every 3 seconds):\n${lines.join("\n")}\n  No other buses currently active.`;
  return (
    liveBlock +
    "\n\nTIMETABLE LOOKUP AVAILABLE: I can look up real departure times for 258 PMPML routes including 2, 11, 12, 13, 15, 17, 21, 24, 26-29, 35, 37, 39, 42-44, 50-52, 64, 65, 87, 100-170, 200-380, B1, B2, H3, H8, H9, K-series, and night services RT1-RT9."
  );
}

function TypingDots() {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: "#2E7D32",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 16,
          flexShrink: 0,
        }}
      >
        💬
      </div>
      <div
        style={{
          background: "#fff",
          borderRadius: "18px 18px 18px 4px",
          padding: "14px 18px",
          boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
        }}
      >
        <div style={{ display: "flex", gap: 5 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#2E7D32",
                animation: `bounce 1.2s ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function VoiceChatScreen({ setActiveTab }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      from: "bot",
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      text: "नमस्ते! 🙏 मी Sahayak आहे — तुमचा स्मार्ट बस सहाय्यक!\n\nHello! I'm Sahayak, your smart bus assistant for Maharashtra! 🚌\n\nमला मराठी, हिंदी, English किंवा Hinglish मध्ये विचारा!\nAsk me about buses, routes, fares, or ETA.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [liveBuses, setLiveBuses] = useState({});
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  // Call state
  const [callActive, setCallActive] = useState(false);
  const [callStatus, setCallStatus] = useState("idle"); // listening | thinking | speaking
  const [callTranscript, setCallTranscript] = useState([]);
  const [callDuration, setCallDuration] = useState(0);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const callActiveRef = useRef(false);
  const callStatusRef = useRef("idle");
  const callTimerRef = useRef(null);
  const currentAudioRef = useRef(null);
  const detectedLangRef = useRef("hi-IN");
  const callLangRef = useRef("hi-IN");
  const audioCtxRef = useRef(null);
  const greetingUrlRef = useRef(null); // pre-fetched Sarvam TTS blob URL for the greeting
  const [userLocation, setUserLocation] = useState(null); // {lat, lng}
  const [locationStatus, setLocationStatus] = useState("idle"); // idle|requesting|granted|denied

  // Create (or resume) the AudioContext synchronously from a user gesture.
  // Kept alive for the session so speakResponse can use it for zero-restriction playback.
  const unlockAudio = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (
          window.AudioContext || window.webkitAudioContext
        )();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      // Play a silent 1-sample buffer to fully activate the context
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {}
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fallbackBrowserTTS = (text, lang, onDone) => {
    console.log(
      "[tts] fallback browser TTS, lang:",
      lang,
      "text:",
      text.slice(0, 40),
    );
    setIsSpeaking(true);
    window.speechSynthesis.cancel();
    setTimeout(() => {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      const voices = window.speechSynthesis.getVoices();
      console.log(
        "[tts] available voices:",
        voices.map((v) => v.lang).join(", ") || "none loaded yet",
      );
      const hasLangVoice = voices.some((v) =>
        v.lang.startsWith(lang.split("-")[0]),
      );
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = hasLangVoice ? lang : "";
      utterance.rate = 0.92;
      utterance.pitch = 1.05;
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          setIsSpeaking(false);
          onDone?.();
        }
      };
      utterance.onend = () => {
        console.log("[tts] utterance ended");
        finish();
      };
      utterance.onerror = (e) => {
        console.error("[tts] utterance error:", e);
        finish();
      };
      setTimeout(
        finish,
        Math.max(4000, (text.split(" ").length / 2.5) * 1000 + 800),
      );
      console.log("[tts] calling speechSynthesis.speak()");
      window.speechSynthesis.speak(utterance);
    }, 50);
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus("denied");
      return;
    }
    setLocationStatus("requesting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationStatus("granted");
      },
      () => setLocationStatus("denied"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  useEffect(() => {
    const unsub = listenToBuses((data) => setLiveBuses(data || {}));
    return () => unsub();
  }, []);

  // Ping backend on mount to wake it up (Render free tier sleeps after inactivity)
  useEffect(() => {
    fetch(`${BACKEND_URL}/health`).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-fetch greeting audio on mount so it's ready to play instantly on Call click
  useEffect(() => {
    fetch(TTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: GREETING_TEXT, language_code: "hi-IN" }),
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (blob) greetingUrlRef.current = URL.createObjectURL(blob);
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 99999, behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (text, langHint = null, shouldSpeak = false) => {
    const msg = text || input;
    if (!msg.trim() || loading) return;

    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), from: "user", text: msg, time },
    ]);
    setInput("");
    setLoading(true);

    try {
      const history = messages
        .slice(1)
        .slice(-6)
        .map((m) => ({
          role: m.from === "user" ? "user" : "assistant",
          content: m.text,
        }));

      const effectiveLang = langHint || detectLang(msg);
      const langPart = `\nUser is speaking in ${langName(effectiveLang)}. Reply ONLY in that language.`;

      const currentMins = new Date().getHours() * 60 + new Date().getMinutes();
      const mentionedRoutes = extractMentionedRoutes(msg);
      const timetableInfo =
        mentionedRoutes.length > 0
          ? "\n\nTIMETABLE DATA (current time " +
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }) +
            "):\n" +
            mentionedRoutes
              .map((r) => {
                const upNext = getNextDeparturesAny(r, "up", currentMins);
                const downNext = getNextDeparturesAny(r, "down", currentMins);
                const svc = getServiceHoursAny(r);
                const svcNote = svc
                  ? ` [first ${svc.firstBus}, last ${svc.lastBus}, ${svc.totalTrips} trips/day]`
                  : "";
                return `Route ${r}: next UP: ${upNext.join(", ")} | next DOWN: ${downNext.join(", ")}${svcNote}`;
              })
              .join("\n")
          : "";

      const locationBlock = buildLocationBlock(userLocation, msg, currentMins);
      // Skip the full route dump when we already have location-specific routes injected —
      // that avoids bloating the payload and keeps the LLM focused on the computed matches.
      const routeCtx = locationBlock.includes("ROUTES GOING TO")
        ? ""
        : "\n\n" + buildRouteContext();

      const userContent =
        buildLiveContext(liveBuses) +
        timetableInfo +
        locationBlock +
        "\n\nUser says: " +
        msg +
        langPart;
      const systemContent = SYSTEM_CONTEXT + routeCtx;

      // Trim history if payload would be too large (keep at most last 4 messages)
      let trimmedHistory = history;
      const roughSize = JSON.stringify([
        systemContent,
        ...history,
        userContent,
      ]).length;
      const bodyJson = JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: systemContent },
          ...trimmedHistory,
          { role: "user", content: userContent },
        ],
        temperature: 0.7,
        max_tokens: 250,
      });
      const byteSize = new TextEncoder().encode(bodyJson).length;
      console.log(
        `[chat] payload: ${systemContent.length} sys chars, ${userContent.length} user chars, ${history.length} history msgs | ${roughSize} chars | ${byteSize} BYTES (${(byteSize / 1024).toFixed(1)} KB)`,
      );
      if (roughSize > 200_000) trimmedHistory = history.slice(-4);

      const res = await fetch(CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [
            { role: "system", content: systemContent },
            ...trimmedHistory,
            { role: "user", content: userContent },
          ],
          temperature: 0.7,
          max_tokens: 250,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 429) {
          throw new Error(
            "Groq is busy right now (rate limit). Please wait 10–15 seconds and try again.",
          );
        }
        throw new Error(
          err.error?.message ||
            err.error ||
            `Server error (${res.status}). Please try again.`,
        );
      }

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || "Sorry, try again!";
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, from: "bot", text: reply, time },
      ]);

      if (shouldSpeak && reply) {
        speakResponse(reply, effectiveLang, null);
      }
    } catch (err) {
      console.error("Chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          from: "bot",
          time,
          text: `Error: ${err.message}\n\nPlease check your connection or try again.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Click to start listening, click again to stop early
  const startVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert("Voice not supported. Please use Chrome.");
      return;
    }

    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.lang = "hi-IN"; // handles Hindi, Marathi, English mixed
    recognition.interimResults = true;
    recognition.continuous = true;

    let silenceTimer = null;
    let finalTranscript = "";

    setIsVoiceMode(true);
    recognition.start();

    recognition.onresult = (e) => {
      let interimTranscript = "";
      for (let i = e.resultIndex; i < e.results.length; ++i) {
        if (e.results[i].isFinal) {
          finalTranscript += e.results[i][0].transcript;
        } else {
          interimTranscript += e.results[i][0].transcript;
        }
      }

      const transcript = (finalTranscript + interimTranscript).trim();
      if (!transcript) return;

      // Automatically submit after 500ms of silence
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => {
        recognition.stop();
        setIsVoiceMode(false);
        recognitionRef.current = null;
        const lang = detectLang(transcript);
        detectedLangRef.current = lang;
        setInput(transcript);
        sendMessage(transcript, lang, true);
      }, 500);
    };

    const cleanup = () => {
      clearTimeout(silenceTimer);
      setIsVoiceMode(false);
      recognitionRef.current = null;
    };

    recognition.onerror = cleanup;
    recognition.onend = cleanup;
  };

  // ── AI CALL ────────────────────────────────────────────────

  const speakResponse = async (text, lang, onDone) => {
    const targetLang = lang || detectedLangRef.current || "hi-IN";
    console.log(
      "[speakResponse] lang:",
      targetLang,
      "text:",
      text.slice(0, 40),
    );
    setIsSpeaking(true);

    // ── Path 1: Web Audio API via unlocked AudioContext (no autoplay restriction) ──
    const ctx = audioCtxRef.current;
    console.log("[speakResponse] audioCtx state:", ctx ? ctx.state : "null");
    if (ctx && ctx.state !== "closed") {
      try {
        if (ctx.state === "suspended") await ctx.resume();
        const res = await fetch(TTS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language_code: targetLang }),
        });
        if (res.ok) {
          const arrayBuffer = await res.arrayBuffer();
          const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
          if (currentAudioRef.current?.stop) {
            try {
              currentAudioRef.current.stop();
            } catch {}
          }
          const source = ctx.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(ctx.destination);
          currentAudioRef.current = source;
          source.onended = () => {
            setIsSpeaking(false);
            currentAudioRef.current = null;
            onDone?.();
          };
          source.start(0);
          return;
        }
      } catch {
        /* fall through */
      }
    }

    // ── Path 2: HTMLAudioElement (works after first user-gesture play) ──
    try {
      const res = await fetch(TTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language_code: targetLang }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        currentAudioRef.current = audio;
        await audio.play();
        await new Promise((resolve) => {
          audio.onended = resolve;
          audio.onerror = resolve;
        });
        setIsSpeaking(false);
        URL.revokeObjectURL(url);
        currentAudioRef.current = null;
        onDone?.();
        return;
      }
    } catch {
      /* fall through */
    }

    // ── Path 3: Browser TTS fallback ──
    fallbackBrowserTTS(text, targetLang, onDone);
  };

  const getCallResponse = async (userText, lang) => {
    try {
      const currentMins = new Date().getHours() * 60 + new Date().getMinutes();
      const mentionedRoutes = extractMentionedRoutes(userText);
      const timetableInfo =
        mentionedRoutes.length > 0
          ? "\n\nTIMETABLE DATA:\n" +
            mentionedRoutes
              .map((r) => {
                const upNext = getNextDeparturesAny(r, "up", currentMins);
                const downNext = getNextDeparturesAny(r, "down", currentMins);
                const svc = getServiceHoursAny(r);
                const svcNote = svc
                  ? ` [first ${svc.firstBus}, last ${svc.lastBus}]`
                  : "";
                return `Route ${r}: next UP: ${upNext.slice(0, 3).join(", ")} | next DOWN: ${downNext.slice(0, 3).join(", ")}${svcNote}`;
              })
              .join("\n")
          : "";

      const locationBlock = buildLocationBlock(
        userLocation,
        userText,
        currentMins,
      );
      const routeCtx = locationBlock.includes("ROUTES GOING TO")
        ? ""
        : "\n\n" + buildRouteContext();
      const detectedLanguage = lang
        ? langName(lang)
        : langName(detectLang(userText));
      const fallbackMsg =
        lang === "en-IN"
          ? "Sorry, I didn't catch that. Please repeat."
          : lang === "mr-IN"
            ? "समजलं नाही, पुन्हा सांगा."
            : "समझ नहीं आया, फिर से बोलिए।";

      const locationNote = userLocation
        ? `\nUser's GPS location is available — use the nearest stops and matched routes from the LOCATION BLOCK to give specific boarding advice.`
        : `\nUser location not shared yet — answer generally but suggest they share location for specific bus stop info.`;

      const res = await fetch(CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [
            { role: "system", content: CALL_CONTEXT + routeCtx },
            {
              role: "user",
              content:
                buildLiveContext(liveBuses) +
                timetableInfo +
                locationBlock +
                `\n\nUser said: "${userText}"\n\nIMPORTANT: The user is speaking ${detectedLanguage}. You MUST reply ONLY in ${detectedLanguage}. Do NOT switch languages. No markdown, no bullet points, 2-3 short sentences max.${locationNote}`,
            },
          ],
          temperature: 0.65,
          max_tokens: 120,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error("[call] error:", err);
        return fallbackMsg;
      }
      const data = await res.json();
      return data.choices?.[0]?.message?.content || fallbackMsg;
    } catch {
      return callLangRef.current === "en-IN"
        ? "Server is starting up, please try again in a moment."
        : callLangRef.current === "mr-IN"
          ? "सर्व्हर सुरू होत आहे, थोडं थांबा."
          : "सर्वर शुरू हो रहा है, थोड़ा रुकिए।";
    }
  };

  const startCallListening = () => {
    if (!callActiveRef.current) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    const rec = new SR();
    recognitionRef.current = rec;
    // Use the language from the last detected turn so recognition accuracy matches what user is speaking
    rec.lang = callLangRef.current || "hi-IN";
    rec.interimResults = true;
    rec.continuous = true;

    let silenceTimer = null;
    let finalTranscript = "";

    callStatusRef.current = "listening";
    setCallStatus("listening");
    rec.start();

    rec.onresult = (e) => {
      let interimTranscript = "";
      for (let i = e.resultIndex; i < e.results.length; ++i) {
        if (e.results[i].isFinal) {
          finalTranscript += e.results[i][0].transcript;
        } else {
          interimTranscript += e.results[i][0].transcript;
        }
      }

      const text = (finalTranscript + interimTranscript).trim();
      if (!text) return;

      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(async () => {
        rec.stop();
        recognitionRef.current = null;
        if (!callActiveRef.current) return;

        // Only process if we have a meaningful phrase (not just 1-2 chars)
        if (text.trim().length < 2) {
          startCallListening();
          return;
        }

        const lang = detectLang(text);
        callLangRef.current = lang;
        detectedLangRef.current = lang;
        callStatusRef.current = "thinking";
        setCallStatus("thinking");
        setCallTranscript((p) => [...p, { from: "user", text }]);

        const reply = await getCallResponse(text, lang);
        if (!callActiveRef.current) return;

        setCallTranscript((p) => [...p, { from: "bot", text: reply }]);
        callStatusRef.current = "speaking";
        setCallStatus("speaking");
        speakResponse(reply, lang, () => {
          if (callActiveRef.current) startCallListening();
        });
      }, 1200);
    };

    const cleanup = () => {
      clearTimeout(silenceTimer);
      recognitionRef.current = null;
    };

    rec.onerror = () => {
      cleanup();
      if (callActiveRef.current) setTimeout(startCallListening, 600);
    };

    rec.onend = () => {
      cleanup();
      if (callActiveRef.current && callStatusRef.current === "listening") {
        setTimeout(startCallListening, 200);
      }
    };
  };

  const startCall = () => {
    unlockAudio(); // create AudioContext from user-gesture for AI response audio

    // Auto-request GPS so location-based bus suggestions work immediately
    if (locationStatus !== "granted" && locationStatus !== "requesting") {
      requestLocation();
    }

    callActiveRef.current = true;
    callLangRef.current = "hi-IN";
    setCallActive(true);
    setCallTranscript([]);
    setCallDuration(0);
    callTimerRef.current = setInterval(
      () => setCallDuration((d) => d + 1),
      1000,
    );
    setCallTranscript([{ from: "bot", text: GREETING_TEXT }]);
    callStatusRef.current = "speaking";
    setCallStatus("speaking");
    setIsSpeaking(true);

    const afterGreeting = () => {
      setIsSpeaking(false);
      if (callActiveRef.current) startCallListening();
    };

    const tryPlay = (src, onFail) => {
      const a = new Audio(src);
      currentAudioRef.current = a;
      a.onended = () => {
        currentAudioRef.current = null;
        afterGreeting();
      };
      a.onerror = () => {
        currentAudioRef.current = null;
        onFail();
      };
      a.play()
        .then(() => console.log("[call] greeting playing:", src))
        .catch((err) => {
          console.error("[call] play() rejected:", err);
          currentAudioRef.current = null;
          onFail();
        });
    };

    // Path 1: static WAV pre-generated by Sarvam TTS (served from /public/)
    tryPlay("/greeting.wav", () => {
      // Path 2: dynamically pre-fetched blob URL
      if (greetingUrlRef.current) {
        tryPlay(greetingUrlRef.current, () =>
          fallbackBrowserTTS(GREETING_TEXT, "hi-IN", afterGreeting),
        );
      } else {
        fallbackBrowserTTS(GREETING_TEXT, "hi-IN", afterGreeting);
      }
    });
  };

  const endCall = () => {
    callActiveRef.current = false;
    clearInterval(callTimerRef.current);
    // Stop any active MediaRecorder
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      recognitionRef.current = null;
    }
    // Stop any playing TTS audio (AudioBufferSourceNode uses stop(), HTMLAudioElement uses pause())
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.stop?.();
        currentAudioRef.current.pause?.();
      } catch {}
      currentAudioRef.current = null;
    }
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setCallActive(false);
    setCallStatus("idle");
  };

  const formatDuration = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const quickReplies = [
    ...(locationStatus === "granted"
      ? ["Which bus to Swargate from here?"]
      : ["📍 Share Location"]),
    "Pune to Mumbai bus?",
    "पुढील बस कधी येईल?",
    "PMPML fare kitna hai?",
    "EcoPoints कसे मिळवायचे?",
    "SOS button kaise use kare?",
  ];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "#fff",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-7px); }
        }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes voicePulse {
          0%,100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(46,125,50,0.4); }
          50% { transform: scale(1.05); box-shadow: 0 0 0 12px rgba(46,125,50,0); }
        }
        @keyframes callPulse {
          0%,100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(255,255,255,0.4); }
          50% { transform: scale(1.08); box-shadow: 0 0 0 18px rgba(255,255,255,0); }
        }
        @keyframes thinkPulse {
          0%,100% { opacity: 0.5; } 50% { opacity: 1; }
        }
      `}</style>

      {/* ── AI CALL OVERLAY ── */}
      {callActive && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 500,
            background:
              "linear-gradient(170deg, #1B5E20 0%, #2E7D32 50%, #1565C0 100%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "56px 24px 32px",
          }}
        >
          {/* Duration */}
          <div
            style={{
              fontSize: 13,
              color: "rgba(255,255,255,0.7)",
              fontWeight: 600,
              letterSpacing: 1,
            }}
          >
            {formatDuration(callDuration)}
          </div>

          {/* Avatar */}
          <div
            style={{
              width: 100,
              height: 100,
              borderRadius: "50%",
              overflow: "hidden",
              margin: "20px 0 12px",
              animation:
                callStatus === "listening"
                  ? "callPulse 1.4s infinite"
                  : callStatus === "speaking"
                    ? "callPulse 0.8s infinite"
                    : "thinkPulse 1s infinite",
              boxShadow: "0 0 0 4px rgba(255,255,255,0.2)",
            }}
          >
            <img
              src={sahayakAI}
              alt="Sahayak AI"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>

          <div style={{ fontSize: 20, fontWeight: 800, color: "#fff" }}>
            Sahayak AI
          </div>

          {/* Status badge */}
          <div
            style={{
              marginTop: 10,
              padding: "6px 18px",
              borderRadius: 999,
              background:
                callStatus === "listening"
                  ? "rgba(255,255,255,0.2)"
                  : callStatus === "thinking"
                    ? "rgba(255,193,7,0.3)"
                    : "rgba(33,150,243,0.3)",
              fontSize: 13,
              fontWeight: 700,
              color: "#fff",
            }}
          >
            {callStatus === "listening"
              ? "🎤 Listening..."
              : callStatus === "thinking"
                ? "⏳ Thinking..."
                : "🔊 Speaking..."}
          </div>

          {/* Location status pill */}
          <div
            onClick={() => locationStatus !== "granted" && requestLocation()}
            style={{
              marginTop: 8,
              padding: "4px 12px",
              borderRadius: 999,
              background:
                locationStatus === "granted"
                  ? "rgba(76,175,80,0.35)"
                  : locationStatus === "requesting"
                    ? "rgba(255,193,7,0.3)"
                    : "rgba(255,255,255,0.12)",
              fontSize: 11,
              fontWeight: 600,
              color: "#fff",
              cursor: locationStatus !== "granted" ? "pointer" : "default",
              display: "flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            {locationStatus === "granted"
              ? `📍 Location ON — better bus suggestions`
              : locationStatus === "requesting"
                ? "⏳ Getting your location..."
                : "📍 Tap to share location"}
          </div>

          {/* Transcript */}
          <div
            style={{
              flex: 1,
              width: "100%",
              overflowY: "auto",
              marginTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            {callTranscript.slice(-6).map((line, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  justifyContent:
                    line.from === "user" ? "flex-end" : "flex-start",
                }}
              >
                <div
                  style={{
                    maxWidth: "82%",
                    padding: "9px 14px",
                    borderRadius: 16,
                    background:
                      line.from === "user"
                        ? "rgba(255,255,255,0.2)"
                        : "rgba(0,0,0,0.25)",
                    color: "#fff",
                    fontSize: 13,
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 3 }}>
                    {line.from === "user" ? "You" : "Sahayak"}
                  </div>
                  {line.text}
                </div>
              </div>
            ))}
          </div>

          {/* End call button */}
          <button
            onClick={endCall}
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              background: "#E53935",
              border: "none",
              cursor: "pointer",
              marginTop: 24,
              boxShadow: "0 4px 16px rgba(229,57,53,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PhoneOff size={28} color="#fff" />
          </button>
          <div
            style={{
              fontSize: 12,
              color: "rgba(255,255,255,0.6)",
              marginTop: 8,
            }}
          >
            End Call
          </div>
        </div>
      )}

      {/* Header */}
      <div
        style={{
          background: "#fff",
          padding: "48px 16px 12px",
          borderBottom: "1px solid #E0E0E0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              overflow: "hidden",
              flexShrink: 0,
            }}
          >
            <img
              src={sahayakAI}
              alt="Sahayak AI"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 700 }}>Sahayak AI</div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                marginTop: 1,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "#43A047",
                  display: "inline-block",
                  animation: "pulse 1.5s infinite",
                }}
              />
              <span style={{ fontSize: 11, color: "#43A047", fontWeight: 600 }}>
                Online • Groq AI
              </span>
            </div>
          </div>
          {/* Text / Voice toggle */}
          <div
            style={{
              display: "flex",
              background: "#F5F7F5",
              borderRadius: 999,
              padding: 3,
              gap: 2,
            }}
          >
            <button
              onClick={() => setIsVoiceMode(false)}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: "none",
                background: !isVoiceMode ? "#fff" : "transparent",
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
                boxShadow: !isVoiceMode ? "0 1px 4px rgba(0,0,0,0.1)" : "none",
                color: "#1A1A1A",
              }}
            >
              💬 Chat
            </button>
            <button
              onClick={startCall}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: "none",
                background: "#E53935",
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
                color: "#fff",
              }}
            >
              <Phone size={13} color="#fff" style={{ marginRight: 4 }} /> Call
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          background: "#F5F7F5",
          padding: "16px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: "flex",
              gap: 8,
              flexDirection: msg.from === "user" ? "row-reverse" : "row",
              alignItems: "flex-end",
            }}
          >
            {msg.from === "bot" && (
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  overflow: "hidden",
                  flexShrink: 0,
                }}
              >
                <img
                  src={sahayakAI}
                  alt="Sahayak AI"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </div>
            )}
            <div style={{ maxWidth: "80%" }}>
              {msg.from === "bot" && (
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#2E7D32",
                    marginBottom: 3,
                    paddingLeft: 4,
                  }}
                >
                  Sahayak AI
                </div>
              )}
              <div
                style={{
                  background: msg.from === "user" ? "#2E7D32" : "#fff",
                  borderRadius:
                    msg.from === "user"
                      ? "18px 18px 4px 18px"
                      : "18px 18px 18px 4px",
                  padding: "11px 15px",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
                }}
              >
                <div
                  style={{
                    fontSize: 14,
                    color: msg.from === "user" ? "#fff" : "#1A1A1A",
                    lineHeight: 1.6,
                    whiteSpace: "pre-line",
                  }}
                >
                  {msg.text}
                </div>
                <div
                  style={{
                    fontSize: 10,
                    color:
                      msg.from === "user" ? "rgba(255,255,255,0.6)" : "#bbb",
                    marginTop: 4,
                    textAlign: msg.from === "user" ? "right" : "left",
                  }}
                >
                  {msg.time}
                </div>
              </div>
            </div>
          </div>
        ))}
        {loading && <TypingDots />}

        {/* Recording overlay */}
        {isVoiceMode && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
              padding: "20px 0",
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: "50%",
                background: "#E53935",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                animation: "voicePulse 0.8s infinite",
              }}
            >
              <Mic size={32} color="#fff" />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#E53935",
                  animation: "pulse 0.6s infinite",
                }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, color: "#E53935" }}>
                Listening... बोला!
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#888" }}>
              Speak in Hindi, Marathi or English
            </div>
          </div>
        )}
        {/* Speaking indicator */}
        {isSpeaking && !isVoiceMode && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 16px",
              alignSelf: "flex-start",
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "#1565C0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 14,
                animation: "pulse 1s infinite",
              }}
            >
              🔊
            </div>
            <span style={{ fontSize: 12, color: "#1565C0", fontWeight: 600 }}>
              Speaking...
            </span>
          </div>
        )}
      </div>

      {/* Quick replies */}
      <div
        style={{
          background: "#fff",
          padding: "8px 12px",
          display: "flex",
          gap: 8,
          overflowX: "auto",
          borderTop: "1px solid #F0F0F0",
        }}
      >
        {quickReplies.map((r) => (
          <button
            key={r}
            onClick={() =>
              r === "📍 Share Location" ? requestLocation() : sendMessage(r)
            }
            style={{
              border: "1px solid #E8F5E9",
              borderRadius: 999,
              padding: "6px 13px",
              background: "#F1F8F1",
              fontSize: 11,
              cursor: "pointer",
              whiteSpace: "nowrap",
              color: "#2E7D32",
              fontWeight: 500,
              flexShrink: 0,
            }}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Input */}
      <div
        style={{
          background: "#fff",
          padding: "10px 12px 20px",
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        {/* Location button */}
        <button
          onClick={requestLocation}
          title={
            locationStatus === "granted"
              ? `Location: ${userLocation?.lat.toFixed(4)}, ${userLocation?.lng.toFixed(4)}`
              : "Share your location for accurate bus suggestions"
          }
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            border: "none",
            cursor: "pointer",
            flexShrink: 0,
            background:
              locationStatus === "granted"
                ? "#E8F5E9"
                : locationStatus === "denied"
                  ? "#FFEBEE"
                  : locationStatus === "requesting"
                    ? "#FFF8E1"
                    : "#F5F5F5",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 20,
            transition: "background 0.2s",
          }}
        >
          {locationStatus === "requesting"
            ? "⏳"
            : locationStatus === "granted"
              ? "📍"
              : locationStatus === "denied"
                ? "🚫"
                : "📍"}
        </button>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder={
            locationStatus === "granted"
              ? "📍 Location ON — ask about buses near you!"
              : "मराठी, हिंदी, English मध्ये विचारा..."
          }
          style={{
            flex: 1,
            background: "#F5F7F5",
            border: "1.5px solid transparent",
            borderRadius: 999,
            padding: "12px 18px",
            fontSize: 14,
            color: "#1A1A1A",
            outline: "none",
            transition: "border 0.2s",
          }}
          onFocus={(e) => (e.target.style.border = "1.5px solid #2E7D32")}
          onBlur={(e) => (e.target.style.border = "1.5px solid transparent")}
          disabled={loading}
        />
        <button
          onClick={startVoice}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            background: isVoiceMode ? "#E53935" : "#E8F5E9",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: isVoiceMode ? "voicePulse 0.8s infinite" : "none",
          }}
        >
          <Mic size={20} color={isVoiceMode ? "#fff" : "#2E7D32"} />
        </button>
        <button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim()}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            background: loading || !input.trim() ? "#E0E0E0" : "#2E7D32",
            border: "none",
            fontSize: 18,
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "background 0.2s",
          }}
        >
          ➤
        </button>
      </div>

      {/* Bottom nav */}
      <nav
        style={{
          background: "#fff",
          display: "flex",
          borderTop: "1px solid #E0E0E0",
          padding: "8px 0 16px",
          flexShrink: 0,
        }}
      >
        {[
          ["home", Home, "Home"],
          ["map", Map, "Live Map"],
          ["tickets", Ticket, "Tickets"],
          ["chat", MessageCircle, "Voice Chat"],
          ["rewards", Gift, "Rewards"],
        ].map(([id, Icon, label]) => {
          const isActive = id === "chat";
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
                cursor: "pointer",
                padding: "4px 0",
                border: "none",
                background: "none",
              }}
            >
              <div
                style={{
                  background: isActive ? "#E8F5E9" : "transparent",
                  borderRadius: 10,
                  padding: "3px 12px",
                  transition: "background 0.2s",
                }}
              >
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.5 : 1.8}
                  color={isActive ? "#2E7D32" : "#9E9E9E"}
                />
              </div>
              <span
                style={{
                  fontSize: 10,
                  color: isActive ? "#2E7D32" : "#9E9E9E",
                  fontWeight: isActive ? 700 : 500,
                }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
