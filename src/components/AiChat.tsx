import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import { Link } from "@tanstack/react-router";
import { askM4U } from "@/lib/ai.functions";
import type { Movie } from "@/lib/movies";

type Msg = { role: "user" | "assistant"; content: string };

export function AiChat({ titles }: { titles: Movie[] }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: "Hi! Main **M4U AI** hoon 🎬 Koi movie, series ya anime poochho — main batata hoon!" }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  const catalog = titles.map((m) => [m.slug, m.t, m.y, m.type, m.genres.join("/"), m.lang, m.audio ?? "", m.rating, m.ott].join(" | ")).join("\n").slice(0, 19000);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user" as const, content: q }];
    setMsgs(next); setText(""); setBusy(true);
    try {
      const { text: a } = await askM4U({ data: { messages: next.slice(1).slice(-20).map((m) => ({ ...m, content: m.content.slice(0, 2000) })), catalog } });
      setMsgs((p) => [...p, { role: "assistant", content: a }]);
    } catch (err) {
      setMsgs((p) => [...p, { role: "assistant", content: `⚠️ ${err instanceof Error ? err.message : "Kuch galat ho gaya"}` }]);
    } finally { setBusy(false); }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Ask M4U AI" className="fixed bottom-20 left-4 z-40 sm:bottom-4 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg hover:opacity-90">
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2" aria-hidden><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6"/></svg>
        Ask AI
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9998] flex items-end bg-background/70 sm:items-end sm:justify-start sm:p-4" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:h-[600px] sm:w-[380px] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="font-display text-xl tracking-wider">M4U <span className="text-primary">AI</span></p>
              <button onClick={() => setOpen(false)} aria-label="Close" className="text-2xl leading-none text-muted-foreground">×</button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
              {msgs.map((m, i) => m.role === "user" ? (
                <div key={i} className="ml-auto max-w-[80%] rounded-2xl bg-primary px-3 py-2 text-primary-foreground">{m.content}</div>
              ) : (
                <div key={i} className="prose prose-sm prose-invert max-w-[90%] [&_a]:text-accent">
                  <ReactMarkdown components={{ a: ({ href, children }) => href?.startsWith("/") ? <Link to={href} onClick={() => setOpen(false)}>{children}</Link> : <a href={href} target="_blank" rel="noopener">{children}</a> }}>{m.content}</ReactMarkdown>
                </div>
              ))}
              {busy && <p className="text-muted-foreground">Soch raha hoon…</p>}
              <div ref={end} />
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Koi movie poochho..." className="flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm outline-none focus:border-primary" />
              <button disabled={busy || !text.trim()} className="rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">Send</button>
            </form>
          </div>
        </div>, document.body)}
    </>
  );
}
