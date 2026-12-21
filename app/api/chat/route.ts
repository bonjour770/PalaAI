import { NextRequest } from "next/server";

export const runtime = "nodejs";

type Message = { role: "user" | "assistant"; content: string };

export async function POST(request: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    return Response.json(
      { error: "PalaAI n'est pas encore connecté à un fournisseur IA. Ajoutez OPENAI_API_KEY dans .env.local." },
      { status: 503 }
    );
  }

  let body: { messages?: Message[]; systemPrompt?: string };
  try { body = await request.json(); } catch {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "La conversation est vide." }, { status: 400 });
  }

  const messages = body.messages.slice(-30).filter((m) =>
    m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
  ).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 12000),
  }));

  if (!messages.length) {
    return Response.json({ error: "Aucun message valide." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [
          { role: "system", content: typeof body.systemPrompt === "string" ? body.systemPrompt.slice(0, 4000) : "Tu es PalaAI, un assistant utile, clair et honnête. Réponds en français sauf demande contraire." },
          ...messages,
        ],
      }),
      signal: request.signal,
    });

    if (!upstream.ok) {
      const detail = await upstream.text();
      return Response.json({ error: `Le fournisseur IA a répondu (${upstream.status}). ${detail.slice(0, 300)}` }, { status: 502 });
    }
    if (!upstream.body) return Response.json({ error: "Flux IA indisponible." }, { status: 502 });

    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return Response.json({ error: `Impossible de joindre le fournisseur IA : ${message}` }, { status: 502 });
  }
}