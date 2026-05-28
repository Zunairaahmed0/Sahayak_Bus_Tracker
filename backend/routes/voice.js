const express = require('express');
const multer = require('multer');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const SARVAM_STT_URL = 'https://api.sarvam.ai/speech-to-text';
const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';

const LANG_SPEAKER = {
  'hi-IN': 'priya',
  'mr-IN': 'pooja',
  'en-IN': 'ishita',
};

// POST /api/sarvam/stt
router.post('/stt', upload.single('audio'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file provided' });
  if (!process.env.SARVAM_API_KEY) return res.status(503).json({ error: 'Sarvam API not configured' });

  try {
    const form = new FormData();
    const blob = new Blob([req.file.buffer], { type: req.file.mimetype || 'audio/webm' });
    form.append('file', blob, 'recording.webm');
    form.append('model', 'saaras:v3');
    form.append('mode', 'codemix');

    const sarvamRes = await fetch(SARVAM_STT_URL, {
      method: 'POST',
      headers: { 'api-subscription-key': process.env.SARVAM_API_KEY },
      body: form,
    });

    if (!sarvamRes.ok) {
      const errText = await sarvamRes.text().catch(() => '');
      console.error('[stt] Sarvam error:', sarvamRes.status, errText);
      return res.status(sarvamRes.status).json({ error: 'STT service error' });
    }

    const data = await sarvamRes.json();
    return res.json({
      transcript: data.transcript || '',
      language_code: data.language_code || 'hi-IN',
    });
  } catch (err) {
    console.error('[stt] Request failed:', err.message);
    return res.status(500).json({ error: 'STT request failed' });
  }
});

// POST /api/sarvam/tts
router.post('/tts', async (req, res) => {
  const { text, language_code } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });
  if (!process.env.SARVAM_API_KEY) return res.status(503).json({ error: 'Sarvam API not configured' });

  const lang = language_code || 'hi-IN';
  const speaker = LANG_SPEAKER[lang] || 'anushka';

  try {
    const sarvamRes = await fetch(SARVAM_TTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': process.env.SARVAM_API_KEY,
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: lang,
        speaker,
        model: 'bulbul:v3',
        enable_preprocessing: true,
        pace: 1.0,
      }),
    });

    if (!sarvamRes.ok) {
      const errText = await sarvamRes.text().catch(() => '');
      console.error('[tts] Sarvam error:', sarvamRes.status, errText);
      return res.status(sarvamRes.status).json({ error: 'TTS service error' });
    }

    const contentType = sarvamRes.headers.get('content-type') || '';
    if (contentType.includes('audio')) {
      const audioBuffer = await sarvamRes.arrayBuffer();
      res.set('Content-Type', contentType);
      return res.send(Buffer.from(audioBuffer));
    }

    // Sarvam returns JSON { "audios": ["<base64_wav>"] }
    const data = await sarvamRes.json();
    const base64Audio = data.audios?.[0] || data.audio;
    if (!base64Audio) return res.status(500).json({ error: 'No audio in Sarvam response' });

    res.set('Content-Type', 'audio/wav');
    return res.send(Buffer.from(base64Audio, 'base64'));
  } catch (err) {
    console.error('[tts] Request failed:', err.message);
    return res.status(500).json({ error: 'TTS request failed' });
  }
});

module.exports = router;
