"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, Plus, MessageSquare, Settings2, Send, PanelLeftClose, PanelLeft, Sparkles, Trash2, Copy, Check, Menu, X, Zap, Code2, Lightbulb, Compass } from "lucide-react";

type Message = { id: string; role: "user" | "assistant"; content: string };
type Chat = { id: string; title: string; messages: Message[]; updatedAt: number };
const STORAGE_KEY = "palaai.chats.v1";
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\\/+$/, "");
const makeId = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());

function readChats(): Chat[] {
  try { const value = localStorage.getItem(STORAGE_KEY); return value ? JSON.parse(value) : []; } catch { return []; }
}

export default function Home() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState("Tu es PalaAI, un assistant utile, clair et honnête. Réponds en français sauf demande contraire.");
  const [copied, setCopied] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const saved = readChats();
    setChats(saved);
    if (saved.length) setActiveId(saved[0].id);
  }, []);

  useEffect(() => { if (chats.length || activeId) localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)); }, [chats, activeId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chats, activeId, loading]);

  const activeChat = useMemo(() => chats.find((chat) => chat.id === activeId), [chats, activeId]);
  const messages = activeChat?.messages || [];

  function newChat() {
    abortRef.current?.abort();
    const chat: Chat = { id: makeId(), title: "Nouvelle conversation", messages: [], updatedAt: Date.now() };
    setChats((old) => [chat, ...old]);
    setActiveId(chat.id);
    setInput("");
    setLoading(false);
    textareaRef.current?.focus();
  }

  function updateMessages(chatId: string, next: Message[]) {
    setChats((old) => old.map((chat) => chat.id === chatId
      ? { ...chat, messages: next, title: chat.messages.length ? chat.title : (next.find((m) => m.role === "user")?.content.slice(0, 42) || "Nouvelle conversation"), updatedAt: Date.now() }
      : chat));
  }

  async function sendMessage(text = input) {
    const prompt = text.trim();
    if (!prompt || loading) return;
    let chat = activeChat;
    if (!chat) {
      chat = { id: makeId(), title: "Nouvelle conversation", messages: [], updatedAt: Date.now() };
      setChats((old) => [chat!, ...old]);
      setActiveId(chat.id);
    }
    const userMessage: Message = { id: makeId(), role: "user", content: prompt };
    const assistantMessage: Message = { id: makeId(), role: "assistant", content: "" };
    const next = [...chat.messages, userMessage, assistantMessage];
    updateMessages(chat.id, next);
    setInput("");
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...chat.messages, userMessage].map(({ role, content }) => ({ role, content })), systemPrompt }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Une erreur est survenue.");
      }
      if (!response.body) throw new Error("Le flux de réponse est indisponible.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const data = JSON.parse(payload);
            answer += data.choices?.[0]?.delta?.content || "";
            updateMessages(chat.id, [...next.slice(0, -1), { ...assistantMessage, content: answer }]);
          } catch { /* Ignore incomplete SSE frames. */ }
        }
      }
      if (!answer) updateMessages(chat.id, [...next.slice(0, -1), { ...assistantMessage, content: "Je n'ai pas reçu de réponse. Réessaie." }]);
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        updateMessages(chat.id, [...next.slice(0, -1), { ...assistantMessage, content: `⚠️ ${(error as Error).message}` }]);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
      textareaRef.current?.focus();
    }
  }

  function onSubmit(event: FormEvent) { event.preventDefault(); void sendMessage(); }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); }
  }
  function deleteChat(id: string) {
    const remaining = chats.filter((chat) => chat.id !== id);
    setChats(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id || "");
  }
  async function copyText(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(id);
    window.setTimeout(() => setCopied(""), 1400);
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} /></div>
          <span className="brand-name">pala<span>.</span></span>
          <button className="icon-btn sidebar-toggle" onClick={() => setSidebarOpen(false)} aria-label="Fermer le menu"><PanelLeftClose size={18}/></button>
        </div>
        <button className="new-chat-btn" onClick={newChat}><Plus size={17}/> Nouveau chat <span>⌘ K</span></button>
        <div className="history-label">RÉCENT</div>
        <div className="chat-list">
          {chats.map((chat) => (
            <div className={`chat-row ${activeId === chat.id ? "chat-active" : ""}`} key={chat.id}>
              <button className="chat-select" onClick={() => { setActiveId(chat.id); setInput(""); }}><MessageSquare size={15}/><span>{chat.title}</span></button>
              <button className="chat-delete" onClick={() => deleteChat(chat.id)} aria-label="Supprimer la conversation"><Trash2 size={14}/></button>
            </div>
          ))}
          {!chats.length && <p className="empty-history">Tes conversations apparaîtront ici.</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="user-avatar">P</div>
          <div className="user-info"><strong>PalaAI</strong><span>Assistant personnel</span></div>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Paramètres"><Settings2 size={18}/></button>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            {!sidebarOpen && <button className="icon-btn" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu"><PanelLeft size={19}/></button>}
            <span className="model-pill"><span className="status-dot"/> Ton espace <span className="model-version">personnel</span></span>
          </div>
          <div className="topbar-right"><span className="secure-label">Simplement utile, au quotidien</span><button className="icon-btn mobile-new" onClick={newChat} aria-label="Nouveau chat"><Plus size={19}/></button></div>
        </header>

        <div className="conversation">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-orb"><Sparkles size={27}/></div>
              <div className="eyebrow">UN ESPACE POUR TES IDÉES</div>
              <h1>On commence<br/><span>par quoi ?</span></h1>
              <p>Un endroit calme pour réfléchir, apprendre, écrire ou construire quelque chose. Dis-moi ce que tu as en tête.</p>
              <div className="suggestion-grid">
                <button onClick={() => void sendMessage("Aide-moi à créer un projet étape par étape.")}><span className="suggestion-icon violet"><Lightbulb size={18}/></span><strong>Développer une idée</strong><small>Transformer une idée en projet concret</small></button>
                <button onClick={() => void sendMessage("Explique-moi un concept complexe simplement.")}><span className="suggestion-icon blue"><Compass size={18}/></span><strong>Apprendre quelque chose</strong><small>Comprendre un sujet pas à pas</small></button>
                <button onClick={() => void sendMessage("Écris un exemple de code propre et explique-le.")}><span className="suggestion-icon green"><Code2 size={18}/></span><strong>Écrire du code</strong><small>Créer, corriger et expliquer du code</small></button>
                <button onClick={() => void sendMessage("Donne-moi cinq idées créatives originales.")}><span className="suggestion-icon orange"><Sparkles size={18}/></span><strong>Être créatif</strong><small>Explorer de nouvelles possibilités</small></button>
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((message) => (
                <article className={`message message-${message.role}`} key={message.id}>
                  <div className="message-avatar">{message.role === "assistant" ? <div className="mini-mark"><Sparkles size={15}/></div> : <div className="mini-user">P</div>}</div>
                  <div className="message-body">
                    <div className="message-author">{message.role === "assistant" ? "PalaAI" : "Toi"}</div>
                    {message.role === "assistant" ? <div className="markdown-content"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content || (loading ? " " : "…")}</ReactMarkdown>{loading && message.id === messages[messages.length - 1]?.id && <span className="typing-cursor"/>}</div> : <p className="user-content">{message.content}</p>}
                    {message.role === "assistant" && message.content && <button className="copy-btn" onClick={() => void copyText(message.id, message.content)}>{copied === message.id ? <Check size={13}/> : <Copy size={13}/>} {copied === message.id ? "Copié" : "Copier"}</button>}
                  </div>
                </article>
              ))}
              <div ref={bottomRef}/>
            </div>
          )}
        </div>

        <div className="composer-wrap">
          <form className="composer" onSubmit={onSubmit}>
            <textarea ref={textareaRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKeyDown} placeholder="Écris ici…" rows={1} aria-label="Ton message" />
            <div className="composer-footer"><span><kbd>Entrée</kbd> pour envoyer · <kbd>Maj + Entrée</kbd> pour un saut de ligne</span><button className="send-btn" type="submit" disabled={!input.trim() || loading} aria-label="Envoyer"><Send size={17}/></button></div>
          </form>
          <p className="disclaimer">PalaAI peut faire des erreurs. Pense à vérifier les informations importantes.</p>
        </div>
      </section>

      {settingsOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}>
        <section className="settings-modal">
          <div className="modal-heading"><div><span className="eyebrow">PERSONNALISATION</span><h2>Paramètres de PalaAI</h2></div><button className="icon-btn" onClick={() => setSettingsOpen(false)} aria-label="Fermer"><X size={19}/></button></div>
          <label className="setting-label" htmlFor="system-prompt">Instructions de l'assistant</label>
          <textarea id="system-prompt" className="system-prompt" value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} rows={5}/>
          <p className="setting-help">Ces instructions définissent le comportement de PalaAI pour les prochaines réponses.</p>
          <div className="settings-note"><Zap size={16}/> La connexion au service se configure côté serveur avec la variable <code>API_KEY</code>.</div>
          <button className="save-btn" onClick={() => setSettingsOpen(false)}>Terminé</button>
        </section>
      </div>}
    </main>
  );
}