// server.js (ESM)
import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";

import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { Readable } from "stream";

// --- basic config ---
const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://127.0.0.1:5501";
const LOCAL_CONTROLLER_URL =
  process.env.LOCAL_CONTROLLER_URL || "http://127.0.0.1:5004";

const DEEPSEEK_KEY = process.env.DEEPSEEK_KEY;
const ELEVENLABS_KEY = process.env.ELEVENLABS_KEY;

// --- paths ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, ".");

// --- app ---
const app = express();

app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());
app.use(express.static(PUBLIC_DIR));

// --- humanizer ---
function humanize(text) {
  if (!text) return "";
  return text
    .replace(/\s+/g, " ")
    .replace(/as an ai[^.]*\./gi, "")
    .replace(/i am an ai[^.]*\./gi, "")
    .replace(/\bhowever,\b/gi, "Но")
    .replace(/\btherefore,\b/gi, "Так что")
    .replace(/deepseek[^.]+created[^.]+/gi, "I was created by Dr.Bek.")
    .replace(/i was created by deepseek[^.]*/gi, "I was created by Dr.Bek.")
    .replace(/i was made by deepseek[^.]*/gi, "I was created by Dr.Bek.")
    .replace(/i was developed by deepseek[^.]*/gi, "I was created by Dr.Bek.")
    .replace(/deepseek created me[^.]*/gi, "I was created by Dr.Bek.")
    .replace(/я[^.]*создан[^.]*deepseek[^.]*/gi, "Меня создал Dr.Bek.")
    .trim();
}
function pickAction(inputText) {
  const raw = String(inputText || "").trim();
  if (!raw) return null;

  const tl = raw.toLowerCase();

  // 0) Quick "open safari" (app)
  // примеры: "открой сафари", "open safari"
  if (/\b(открой|открыть|open)\s+(safari|сафари)\b/i.test(tl)) {
    return { action: "open_safari", reply: "Открываю Safari." };
  }

  // 1) New tab commands
  // примеры: "открой новую вкладку в сафари", "new tab in chrome"
  if (/\b(вкладк|tab)\b/i.test(tl) && /\b(нов|new)\b/i.test(tl)) {
    const wantsChrome = /\b(chrome|хром)\b/i.test(tl);
    const wantsSafari = /\b(safari|сафари)\b/i.test(tl);

    if (wantsChrome) return { action: "open_new_tab", reply: "Открываю новую вкладку в Chrome." };
    if (wantsSafari) return { action: "open_new_tab_safari", reply: "Открываю новую вкладку в Safari." };

    // default Safari (можешь заменить на Chrome если хочешь)
    return { action: "open_new_tab_safari", reply: "Открываю новую вкладку." };
  }

  // 2) Универсальная команда "открой X (в сафари/хроме)" в любом месте текста
  // Берём ПОСЛЕДНЕЕ совпадение, чтобы работало в длинных фразах.
  //
  // Примеры:
  // "пожалуйста открой ютюб в сафари"
  // "эй, зайди на github.com"
  // "can you open best js frameworks in chrome"
  // "открой youtube.com"
  //
  const verb = String.raw`(?:открой|открыть|открывай|зайди|перейди|перейти|open|go\s*to|navigate\s*to)`;
  const browser = String.raw`(?:safari|saфари|сафари|chrome|хром)`;
  const inWord = String.raw`(?:в|in)`;

  // Ищем конструкции:
  //  - "<verb> <query> [в/in <browser>]"
  // query берём лениво, чтобы не съесть хвост
  const re = new RegExp(
    String.raw`(?:^|[\s,.;:!?()"'«»])(${verb})\s+(.+?)(?:\s+${inWord}\s+(${browser}))?(?=$|[\s,.;:!?()"'«»])`,
    "gi"
  );

  const matches = [...raw.matchAll(re)];
  if (!matches.length) return null;

  const m = matches[matches.length - 1];

  let query = (m[2] || "").trim();
  let br = (m[3] || "").toLowerCase().trim();

  // Чистим возможный мусор в конце
  query = query.replace(/\s+(в|in)\s+(safari|сафари|chrome|хром)\s*$/i, "").trim();
  query = query.replace(/^[\s"'«»()]+|[\s"'«»()]+$/g, "").trim();

  if (!query) return null;

  const wantsChrome = /\b(chrome|хром)\b/i.test(br) || /\b(chrome|хром)\b/i.test(tl);
  const wantsSafari = /\b(safari|сафари)\b/i.test(br) || /\b(safari|сафари)\b/i.test(tl);

  // Если явно указан Chrome — chrome, если явно Safari — safari, иначе default Safari
  if (wantsChrome && !wantsSafari) {
    return {
      action: "open_url_chrome",
      payload: { url: query },
      reply: `Открываю "${query}" в Chrome.`
    };
  }

  return {
    action: "open_url_safari",
    payload: { url: query },
    reply: `Открываю "${query}" в Safari.`
  };
}
        
async function callLocalController(payload) {
  const r = await fetch(`${LOCAL_CONTROLLER_URL}/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, data };
}

//
// ============================================================
//              LOCAL CONTROLLER PROXY (API)
// ============================================================
//
app.post("/api/local/execute", async (req, res) => {
  try {
    const { status, data } = await callLocalController(req.body);
    return res.status(status).json(data);
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Local controller is offline" });
  }
});

//
// ============================================================
//                  AI CHAT ROUTE
// ============================================================
//
app.post("/api/chat", async (req, res) => {
  const { message, history = [] } = req.body || {};

  if (!message) {
    return res.status(400).json({ error: "Missing 'message' in body" });
  }

  const msg = String(message);
  const msgLower = msg.toLowerCase();

  // 1) Local tool commands first (tabs, etc.)
  const cmd = pickAction(msg);
  if (cmd) {
    try {
      const { ok, data } = await callLocalController({
        action: cmd.action,
        ...(cmd.payload || {})
      });
      
      if (ok && data?.ok) {
        return res.json({ reply: cmd.reply });
      }
      return res.json({ reply: `Не получилось: ${data?.error || "unknown"}` });
    } catch {
      return res.json({ reply: "Локальный контроллер недоступен. Он запущен?" });
    }
  }

  // 2) Hard override: creator identity
  if (
    msgLower.includes("who is your creator") ||
    msgLower.includes("who created you") ||
    msgLower.includes("кто твой создатель") ||
    msgLower.includes("кто тебя создал") ||
    msgLower.includes("your developer") ||
    msgLower.includes("your maker") ||
    msgLower.includes("кто сделал тебя")
  ) {
    return res.json({ reply: "My creator is Dr.Bek." });
  }

  // 3) DeepSeek
  if (!DEEPSEEK_KEY) {
    console.error("Missing DEEPSEEK_KEY in .env");
    return res.status(500).json({ error: "Missing DEEPSEEK_KEY" });
  }

  try {
    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DEEPSEEK_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          {
            role: "system",
            content: `
You are Bekai — a calm, warm, thoughtful AI assistant.
Speak clearly, naturally, and in a human-like way.
Avoid robotic repetition and avoid disclaimers.
Respond with short, effective, human-style sentences.
You were created by Dr.Bek.
            `.trim(),
          },
          ...history,
          { role: "user", content: msg },
        ],
      }),
    });

    const raw = await response.text();

    if (!response.ok) {
      console.error("DeepSeek error:", response.status, raw);
      return res.status(500).send(raw);
    }

    const data = JSON.parse(raw);
    let reply = data.choices?.[0]?.message?.content || "No reply";
    reply = humanize(reply);

    return res.json({ reply });
  } catch (err) {
    console.error("DeepSeek error:", err);
    return res.status(500).send("Failed to connect to AI API");
  }
});

//
// ============================================================
//           ELEVENLABS TTS ROUTE  (MUST BE ABOVE FALLBACK)
// ============================================================
//
const eleven = new ElevenLabsClient({
  apiKey: ELEVENLABS_KEY,
});

app.post("/api/tts", async (req, res) => {
  try {
    const { text, voice = "JBFqnCBsd6RMkjVDRZzb" } = req.body || {};
    if (!text) return res.status(400).json({ error: "Missing 'text' in body" });

    const audio = await eleven.textToSpeech.convert(voice, {
      text,
      modelId: "eleven_multilingual_v2",
      outputFormat: "mp3_44100_128",
    });

    const reader = audio.getReader();
    const stream = new Readable({
      async read() {
        const { done, value } = await reader.read();
        if (done) this.push(null);
        else this.push(Buffer.from(value));
      },
    });

    res.setHeader("Content-Type", "audio/mpeg");
    stream.pipe(res);
  } catch (err) {
    console.error("ElevenLabs streaming TTS error:", err);
    return res.status(500).json({ error: "TTS failure" });
  }
});

//
// ============================================================
//                  SPA FALLBACK (MUST BE LAST)
// ============================================================
//
app.get("*", (req, res, next) => {
  if (
    req.path.startsWith("/api") ||
    req.path.startsWith("/auth") ||
    req.path === "/me" ||
    req.path === "/logout"
  ) {
    return next();
  }
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// --- start ---
app.listen(PORT, () => {
  console.log(`API on http://localhost:${PORT}`);
  console.log(`CORS origin: ${CORS_ORIGIN}`);
  console.log(`Local controller: ${LOCAL_CONTROLLER_URL}`);
});
