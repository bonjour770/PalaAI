const express = require("express");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");

const app = express();
const port = process.env.PORT || 3001;
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "https://bonjour770.github.io,http://localhost:3000")
  .split(",").map((origin) => origin.trim()).filter(Boolean);

app.disable("x-powered-by");
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origine non autorisée."));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
}));
app.use(express.json({ limit: "400kb" }));
app.use("/api/", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Trop de requêtes. Réessaie dans quelques minutes." },
}));

const DEFAULT_SYSTEM_PROMPT =
  "Tu es PalaAI, un assistant utile, clair et honnête. Réponds en français sauf demande contraire.";

function selectGeminiModel(prompt) {
  const fastModel = process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite";
  const reasoningModel = process.env.GEMINI_REASONING_MODEL || "gemini-3.5-flash-lite";
  const looksAdvanced =
    prompt.length > 1800 ||
    /\b(debug|débog|architecture|refactor|optimis|algorith|raisonnement|analyse approfondie|étape par étape|complexe|sécurité|audit|code|typescript|javascript|python|sql|roblox|luau)\b/i.test(prompt);
  return looksAdvanced ? reasoningModel : fastModel;
}

app.get("/healthz", (_req, res) => res.json({ ok: true, service: "palaai-api" }));

app.post("/api/chat", async (req, res) => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "PalaAI n'est pas encore connecté à Gemini. Configure API_KEY dans les variables d'environnement Render." });
  }

  const body = req.body || {};
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return res.status(400).json({ error: "La conversation est vide." });
  }
  const messages = body.messages.slice(-30)
    .filter((message) => message && ["user", "assistant"].includes(message.role) && typeof message.content === "string")
    .map((message) => ({ role: message.role, content: message.content.slice(0, 12000) }));
  if (!messages.length || !messages.some((message) => message.role === "user")) {
    return res.status(400).json({ error: "Aucun message utilisateur valide." });
  }

  const lastPrompt = [...messages].reverse().find((message) => message.role === "user")?.content || "";
  const model = selectGeminiModel(lastPrompt);
  const systemPrompt = typeof body.systemPrompt === "string"
    ? body.systemPrompt.slice(0, 4000)
    : DEFAULT_SYSTEM_PROMPT;

  try {
    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) abortController.abort();
    });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        generationConfig: { temperature: 0.7 },
      }),
      signal: abortController.signal,
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      return res.status(502).json({ error: `Gemini a répondu (${upstream.status}). ${detail.slice(0, 500)}` });
    }
    if (!upstream.body) return res.status(502).json({ error: "Le flux Gemini est indisponible." });

    res.status(200);
    res.set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-PalaAI-Provider": "gemini",
      "X-PalaAI-Model": model,
    });
    res.flushHeaders?.();

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let closed = false;
    res.on("close", () => { closed = true; reader.cancel().catch(() => {}); });

    const processLine = (line) => {
      if (!line.startsWith("data:")) return;
      const payload = line.slice(5).trim();
      if (!payload) return;
      try {
        const data = JSON.parse(payload);
        const text = (data.candidates?.[0]?.content?.parts || [])
          .map((part) => part.text || "").join("");
        if (text && !closed) {
          res.write(`data: ${JSON.stringify({
            id: "palaai-gemini-stream",
            object: "chat.completion.chunk",
            created: Math.floor(Date.now() / 1000),
            model,
            choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
          })}\n\n`);
        }
      } catch { /* Ignore malformed SSE events. */ }
    };

    try {
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) processLine(line.trimEnd());
      }
      if (buffer.trim() && !closed) processLine(buffer.trimEnd());
      if (!closed) res.write("data: [DONE]\n\n");
    } finally {
      reader.releaseLock();
      if (!res.writableEnded) res.end();
    }
  } catch (error) {
    if (!res.headersSent) {
      const message = error instanceof Error ? error.message : "Erreur inconnue";
      return res.status(502).json({ error: `Impossible de joindre Gemini : ${message}` });
    }
    if (!res.writableEnded) res.end();
  }
});

app.listen(port, () => {
  console.log(`PalaAI API listening on port ${port}`);
});
