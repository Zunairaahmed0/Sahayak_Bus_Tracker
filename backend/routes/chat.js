const express = require("express");
const { chatLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const ALLOWED_MODELS = [
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
  "mixtral-8x7b-32768",
];

// Retry Groq call up to maxRetries times on 429 with exponential backoff
async function callGroqWithRetry(payload, maxRetries = 3) {
  let delay = 1000;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (groqRes.status !== 429) return groqRes;

    // On the last attempt don't wait, just return the 429
    if (attempt === maxRetries) return groqRes;

    // Respect Retry-After header if Groq sends one, otherwise use backoff
    const retryAfter = groqRes.headers.get("retry-after");
    const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : delay;
    console.warn(`[chat] 429 rate limit — waiting ${waitMs}ms before retry ${attempt + 1}/${maxRetries}`);
    await new Promise((r) => setTimeout(r, waitMs));
    delay *= 2;
  }
}

router.post("/", chatLimiter, async (req, res) => {
  const { model, messages, temperature, max_tokens } = req.body;

  if (!model || !messages) {
    return res.status(400).json({ error: "model and messages are required" });
  }

  if (!ALLOWED_MODELS.includes(model)) {
    return res.status(400).json({ error: `Model not allowed. Use one of: ${ALLOWED_MODELS.join(", ")}` });
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages must be a non-empty array" });
  }

  const clampedTokens = Math.min(max_tokens || 200, 500);

  try {
    const groqRes = await callGroqWithRetry({
      model,
      messages,
      temperature: temperature ?? 0.7,
      max_tokens: clampedTokens,
    });

    if (!groqRes.ok) {
      const rawText = await groqRes.text().catch(() => "");
      let errBody = {};
      try { errBody = JSON.parse(rawText); } catch {}
      console.error("[chat] Groq error:", groqRes.status, rawText);

      if (groqRes.status === 429) {
        return res.status(429).json({
          error: "Groq rate limit reached. Please wait a moment and try again.",
        });
      }
      const msg = errBody?.error?.message || errBody?.message || rawText || "Groq API error";
      return res.status(groqRes.status).json({ error: msg });
    }

    const data = await groqRes.json();
    return res.json(data);
  } catch (err) {
    console.error("[chat] Fetch error:", err.message);
    return res.status(500).json({ error: "Failed to reach AI service" });
  }
});

module.exports = router;
