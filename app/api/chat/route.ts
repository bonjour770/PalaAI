import { NextRequest } from "next/server";

export const runtime = "nodejs";

type Message = { role: "user" | "assistant"; content: string };

const DEFAULT_SYSTEM_PROMPT =
  "Tu es PalaAI, un assistant utile, clair et honnête. Réponds en français sauf demande contraire.";

// Le routage reste volontairement simple et prévisible : Flash pour le quotidien,
// Pro pour les demandes qui semblent demander du raisonnement ou du code approfondi.
function selectGeminiModel(prompt: string) {
  const fastModel = process.env.GEMINI_FAST_MODEL || "gemini-2.5-flash";
  const reasoningModel = process.env.GEMINI_REASONING_MODEL || "gemini-2.5-pro";
  const looksAdvanced =
    prompt.length > 1800 ||
    /\b(debug|débog|architecture|refactor|optimis|algorith|raisonnement|analyse approfondie|étape par étape|complexe|sécurité|audit|code|typescript|javascript|python|sql|roblox|luau)\b/i.test(prompt);
  return { model: looksAdvanced ? reasoningModel : fastModel, mode: looksAdvanced ? "reasoning" : "fast" };
}

function toOpenAIChunk(text: string, model: string) {
  return `data: ${JSON.stringify({
    id: "palaai-gemini-stream",
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
  })}\n\n`;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "PalaAI n'est pas encore connecté à Gemini. Ajoute API_KEY dans les variables d'environnement du serveur (clé Google AI Studio)." },
      { status: 503 }
    );
  }

  let body: { messages?: Message[]; systemPrompt?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "La conversation est vide." }, { status: 400 });
  }

  const messages = body.messages
    .slice(-30)
    .filter((message) =>
      message &&
      (message.role === "user" || message.role === "assistant") &&
      typeof message.content === "string"
    )
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 12000),
    }));

  if (!messages.length || !messages.some((message) => message.role === "user")) {
    return Response.json({ error: "Aucun message utilisateur valide." }, { status: 400 });
  }

  const lastUserPrompt = [...messages].reverse().find((message) => message.role === "user")?.content || "";
  const { model } = selectGeminiModel(lastUserPrompt);
  const systemPrompt = typeof body.systemPrompt === "string"
    ? body.systemPrompt.slice(0, 4000)
    : DEFAULT_SYSTEM_PROMPT;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        generationConfig: { temperature: 0.7 },
      }),
      signal: request.signal,
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      return Response.json(
        { error: `Gemini a répondu (${upstream.status}). ${detail.slice(0, 500)}` },
        { status: 502 }
      );
    }
    if (!upstream.body) {
      return Response.json({ error: "Le flux Gemini est indisponible." }, { status: 502 });
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const reader = upstream.body!.getReader();
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let buffer = "";

        const processLine = (line: string) => {
          if (!line.startsWith("data:")) return;
          const payload = line.slice(5).trim();
          if (!payload) return;
          try {
            const data = JSON.parse(payload);
            const text = (data.candidates?.[0]?.content?.parts || [])
              .map((part: { text?: string }) => part.text || "")
              .join("");
            if (text) controller.enqueue(encoder.encode(toOpenAIChunk(text, model)));
          } catch {
            // Ignore malformed or incomplete SSE events.
          }
        };

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) processLine(line.trimEnd());
          }
          if (buffer.trim()) processLine(buffer.trimEnd());
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          controller.error(error);
        } finally {
          reader.releaseLock();
        }
      },
      cancel() {
        request.signal.throwIfAborted?.();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-PalaAI-Provider": "gemini",
        "X-PalaAI-Model": model,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return Response.json({ error: `Impossible de joindre Gemini : ${message}` }, { status: 502 });
  }
}
