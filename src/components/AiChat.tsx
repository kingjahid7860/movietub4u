import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import { Link } from "@tanstack/react-router";
import { askM4U } from "@/lib/ai.functions";
import type { FloatingButtonSettings, Movie } from "@/lib/movies";

type Msg = { role: "user" | "assistant"; content: string; imgs?: string[] };

function shrink(src: CanvasImageSource, w: number, h: number) {
  const k = Math.min(1, 768 / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.75);
}
async function fileToImages(f: File): Promise<string[]> {
  const url = URL.createObjectURL(f);
  try {
    if (f.type.startsWith("image/")) {
      const img = new Image(); img.src = url; await img.decode();
      return [shrink(img, img.naturalWidth, img.naturalHeight)];
    }
    const v = document.createElement("video"); v.muted = true; v.src = url; v.preload = "auto";
    await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error("Video nahi khul paya")); });
    if (v.duration > 90) throw new Error("Video 90 second se chhota hona chahiye");
    const out: string[] = [];
    for (const t of [0.15, 0.5, 0.85]) {
      v.currentTime = v.duration * t;
      await new Promise((r) => { v.onseeked = r; });
      out.push(shrink(v, v.videoWidth, v.videoHeight));
    }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

export function AiChat({ titles, button }: { titles: Movie[]; button: FloatingButtonSettings }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: "Hi! Main **M4U AI** hoon 🎬 Koi movie, series ya anime poochho — main batata hoon!" }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [imgs, setImgs] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const slugs = new Set(titles.map((m) => m.slug));
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) { setMsgs((p) => [...p, { role: "assistant", content: "⚠️ File 50MB se chhoti honi chahiye" }]); return; }
    try { setImgs((await fileToImages(f)).slice(0, 4)); }
    catch (err) { setMsgs((p) => [...p, { role: "assistant", content: `⚠️ ${err instanceof Error ? err.message : "File nahi chali"}` }]); }
  }
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  const catalog = titles.map((m) => [m.slug, m.t, m.y, m.type, (Array.isArray(m.genres) ? m.genres : []).join("/"), m.lang, m.audio ?? "", m.rating, m.ott].join(" | ")).join("\n").slice(0, 19000);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim() || (imgs.length ? "Ye kaun si movie/series/anime ka scene hai?" : "");
    if (!q || busy) return;
    const sent = imgs;
    const next = [...msgs, { role: "user" as const, content: q, imgs: sent }];
    setMsgs(next); setText(""); setImgs([]); setBusy(true);
    try {
      const { text: a } = await askM4U({ data: { messages: next.slice(1).slice(-20).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })), catalog, images: sent.length ? sent : undefined } });
      setMsgs((p) => [...p, { role: "assistant", content: a }]);
    } catch (err) {
      setMsgs((p) => [...p, { role: "assistant", content: `⚠️ ${err instanceof Error ? err.message : "Kuch galat ho gaya"}` }]);
    } finally { setBusy(false); }
  }

  return (
    <>
      {button.enabled && <button onClick={() => setOpen(true)} aria-label={button.label || "Ask M4U AI"} style={{ "--float-mobile-bottom": `${button.bottom}px`, "--float-desktop-bottom": `${button.desktopBottom}px`, height: `${button.size}px`, fontSize: `${Math.max(12, Math.round(button.size * 0.24))}px`, paddingInline: `${Math.round(button.size * 0.32)}px` } as React.CSSProperties} className="fixed bottom-[calc(var(--float-mobile-bottom)+env(safe-area-inset-bottom))] left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-primary font-bold text-primary-foreground shadow-lg hover:opacity-90 sm:bottom-[var(--float-desktop-bottom)]">
        <svg viewBox="0 0 24 24" style={{ width: `${Math.round(button.size * 0.42)}px`, height: `${Math.round(button.size * 0.42)}px` }} className="shrink-0 fill-none stroke-current" strokeWidth="2" aria-hidden><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6"/></svg>
        <span className="break-words">{button.label}</span>
      </button>}
      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9998] flex items-end bg-background/70 sm:items-end sm:justify-start sm:p-4" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:h-[600px] sm:w-[380px] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="font-display text-xl tracking-wider">M4U <span className="text-primary">AI</span></p>
              <button onClick={() => setOpen(false)} aria-label="Close" className="text-2xl leading-none text-muted-foreground">×</button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
              {msgs.map((m, i) => m.role === "user" ? (
                <div key={i} className="ml-auto max-w-[80%] rounded-2xl bg-primary px-3 py-2 text-primary-foreground">
                  {m.imgs?.length ? <div className="mb-1 flex gap-1">{m.imgs.map((u, j) => <img key={j} src={u} alt="" className="h-14 w-14 rounded object-cover" />)}</div> : null}
                  {m.content}</div>
              ) : (
                <div key={i} className="prose prose-sm prose-invert max-w-[90%] [&_a]:text-accent">
                  <ReactMarkdown components={{ a: ({ href, children }) => {
                    if (href?.startsWith("/movie/")) {
                      const slug = decodeURIComponent(href.slice(7));
                      const mv = titles.find((t) => t.slug === slug);
                      if (!mv) return <span>{children}</span>;
                      return (
                        <Link to="/movie/$slug" params={{ slug }} onClick={() => setOpen(false)} className="not-prose my-2 flex items-center gap-3 rounded-xl border border-border bg-background/60 p-2 no-underline hover:border-primary">
                          {mv.poster ? <img src={mv.poster} alt={mv.t} className="h-20 w-14 shrink-0 rounded-lg object-cover" /> : <span className="h-20 w-14 shrink-0 rounded-lg bg-muted" />}
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 block font-bold text-foreground">{mv.t}</span>
                            <span className="mt-1 block truncate text-xs text-muted-foreground">{[Array.isArray(mv.genres) ? mv.genres[0] : undefined, mv.audio ?? mv.lang, mv.ott].filter(Boolean).join(" · ")}</span>
                          </span>
                          {mv.rating ? <span className="shrink-0 font-bold text-accent">★ {mv.rating}</span> : null}
                        </Link>
                      );
                    }
                    if (href?.startsWith("/request")) {
                      const t = new URLSearchParams(href.split("?")[1] ?? "").get("title") ?? undefined;
                      return <Link to="/request" search={t ? { title: t } : {}} onClick={() => setOpen(false)} className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground no-underline">📩 {children}</Link>;
                    }
                    return href?.startsWith("/") ? <Link to={href} onClick={() => setOpen(false)}>{children}</Link> : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>; } }}>{m.content}</ReactMarkdown>
                </div>
              ))}
              {busy && <p className="text-muted-foreground">Soch raha hoon…</p>}
              <div ref={end} />
            </div>
            {imgs.length > 0 && (
              <div className="flex items-center gap-2 border-t border-border px-3 pt-2">
                {imgs.map((u, j) => <img key={j} src={u} alt="Upload preview" className="h-12 w-12 rounded object-cover" />)}
                <button type="button" onClick={() => setImgs([])} aria-label="Remove file" className="ml-auto text-xl text-muted-foreground">×</button>
              </div>
            )}
            <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
              <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={pick} />
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Photo ya video upload karo" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-xl text-primary">+</button>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Koi movie poochho..." className="flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm outline-none focus:border-primary" />
              <button disabled={busy || (!text.trim() && !imgs.length)} className="rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">Send</button>
            </form>
          </div>
        </div>, document.body)}
    </>
  );
}
