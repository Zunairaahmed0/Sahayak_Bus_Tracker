require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { apiLimiter } = require("./middleware/rateLimiter");
const chatRoute = require("./routes/chat");
const voiceRoute = require("./routes/voice");

const app = express();
const PORT = process.env.PORT || 3001;

// ── Security headers ──────────────────────────────────────────
app.use(helmet());

// ── CORS ─────────────────────────────────────────────────────
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ── Body parser ───────────────────────────────────────────────
app.use((req, _res, next) => {
  const len = req.headers["content-length"];
  if (len) console.log(`[req] ${req.method} ${req.path} — content-length: ${(+len / 1024).toFixed(1)} KB`);
  next();
});
app.use(express.json({ limit: "10mb" }));

// ── Global rate limiter ───────────────────────────────────────
app.use("/api/", apiLimiter);

// ── Routes ───────────────────────────────────────────────────
app.use("/api/chat", chatRoute);
app.use("/api/sarvam", voiceRoute);

// Health check — used by Railway / Render to verify the server is up
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "Sahayak Backend",
    timestamp: new Date().toISOString(),
  });
});

// ── 404 catch-all ────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ── Global error handler ─────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("[error]", err.message);
  res.status(500).json({ error: err.message || "Internal server error" });
});

// ── Startup ───────────────────────────────────────────────────
if (!process.env.GROQ_API_KEY) {
  console.error("⚠️  GROQ_API_KEY is not set — AI chat will not work");
}
if (!process.env.SARVAM_API_KEY) {
  console.warn("⚠️  SARVAM_API_KEY is not set — voice STT/TTS will not work");
}

app.listen(PORT, () => {
  console.log(`✅ Sahayak backend running on http://localhost:${PORT}`);
  console.log(`   Allowed origins: ${allowedOrigins.join(", ")}`);
});
