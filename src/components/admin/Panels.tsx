import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { mergeSettings, type Settings } from "@/lib/movies";
import { keysQ, refresh, requestsQ, saveSettings, settingsQ, titlesQ, type Row } from "./data";
import { requestAdminProvider } from "@/lib/admin-provider";
import type { Movie } from "@/lib/movies";
import { Card, Field, Toggle, btn, btn2, inp } from "./ui";
import { getCustomCodes, type CustomCode } from "@/lib/movies";
import { getPrivateMediaPath } from "@/lib/media-links";

function CustomCodes({ s, setS }: { s: Settings; setS: (v: Settings) => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const list = getCustomCodes(s.seo);
  const put = (l: CustomCode[]) => setS({ ...s, seo: { ...s.seo, customCodes: l, headCode: "" } });
  const add = () => {
    if (!code.trim()) { toast.error("Code paste karo"); return; }
    put([...list, { id: crypto.randomUUID(), name: name.trim() || `Custom code ${list.length + 1}`, code, on: true }]);
    setName(""); setCode(""); toast.success("Add ho gaya — Save Settings dabao");
  };
  return (
    <Card title="Extra Custom Codes / Ads" desc="Jitne chaho utne script add karo. Jo ON hoga wahi website par chalega.">
      <div className="grid gap-3">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naam (jaise Adsterra Popunder)" className={inp} />
        <textarea rows={4} value={code} onChange={(e) => setCode(e.target.value)} placeholder="<script ...></script>" className={`${inp} font-mono text-xs`} />
        <div><button onClick={add} className={btn}>+ Add Code</button></div>
        {list.length ? (
          <ul className="divide-y divide-border">
            {list.map((c) => (
              <li key={c.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                  <Toggle on={c.on} onChange={(v) => put(list.map((x) => (x.id === c.id ? { ...x, on: v } : x)))} label={c.on ? "ON" : "OFF"} />
                  <button onClick={() => put(list.filter((x) => x.id !== c.id))} className={btn2} aria-label="Delete">🗑</button>
                </div>
                <p className="break-all font-mono text-[11px] text-muted-foreground line-clamp-2">{c.code}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Abhi koi code nahi hai.</p>}
      </div>
    </Card>
  );
}

export function Dashboard({ go }: { go: (t: string) => void }) {
  const t = useQuery(titlesQ).data ?? [];
  const r = useQuery(requestsQ).data ?? [];
  const open = r.filter((x) => x.status === "open");
  const stats: [string, number | string][] = [
    ["Total titles", t.length], ["Movies", t.filter((x) => x.data.type === "Movie").length],
    ["Web Series", t.filter((x) => x.data.type === "Series").length], ["Anime", t.filter((x) => x.data.type === "Anime").length],
    ["Hidden / Draft", t.filter((x) => x.hidden).length], ["Total views", t.reduce((a, b) => a + b.clicks, 0)],
    ["Open requests", open.filter((x) => x.kind === "request").length], ["Broken link reports", open.filter((x) => x.kind === "broken").length],
  ];
  const top = [...t].sort((a, b) => b.clicks - a.clicks).slice(0, 8);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([k, v]) => <div key={k} className="rounded-xl border border-border bg-card p-4"><p className="text-xs uppercase tracking-wider text-muted-foreground">{k}</p><p className="mt-1 font-display text-4xl">{v}</p></div>)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Most Viewed" desc="Kis title par sabse zyada log aaye">
          <ol className="space-y-2">{top.map((x, i) => <li key={x.slug} className="flex justify-between text-sm"><span><b className="mr-2 text-primary">{i + 1}</b>{x.data.t}</span><span className="text-muted-foreground">{x.clicks} views</span></li>)}</ol>
        </Card>
        <Card title="Latest Requests" action={<button onClick={() => go("requests")} className={btn2}>Open inbox</button>}>
          {open.length ? <ul className="space-y-2">{open.slice(0, 6).map((x) => <li key={x.id} className="text-sm"><span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${x.kind === "broken" ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"}`}>{x.kind === "broken" ? "Broken" : "Request"}</span>{x.title}</li>)}</ul> : <p className="text-sm text-muted-foreground">Koi nayi request nahi.</p>}
        </Card>
      </div>
      <div className="flex flex-wrap gap-2"><button onClick={() => go("new")} className={btn}>+ Add new title</button><button onClick={() => go("ads")} className={btn2}>Ads settings</button><button onClick={() => go("settings")} className={btn2}>Site settings</button></div>
    </div>
  );
}
export function TitlesList({ onEdit }: { onEdit: (r: Row | null) => void }) {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery(titlesQ);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 40;
  const list = data.filter((r) => (!type || r.data.type === type || (type === "hidden" && r.hidden)) && (!q || r.data.t.toLowerCase().includes(q.toLowerCase())));
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = list.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const patch = async (r: Row, p: { hidden?: boolean; data?: Row["data"] }) => {
    const { error } = await supabase.from("titles").update({ ...(p.hidden !== undefined ? { hidden: p.hidden } : {}), ...(p.data ? { data: p.data as unknown as NonNullable<Json> } : {}) }).eq("slug", r.slug);
    if (error) toast.error(error.message); else { await refresh(qc); toast.success("Updated"); }
  };
  const del = async (r: Row) => {
    if (!confirm(`"${r.data.t}" ko hamesha ke liye delete karein? (Hide karna safe hai)`)) return;
    const { error } = await supabase.from("titles").delete().eq("slug", r.slug);
    if (error) toast.error(error.message); else { await refresh(qc); toast.success("Deleted"); }
  };
  return (
    <Card title="All Titles" desc={`${data.length} titles`} action={<button onClick={() => onEdit(null)} className={btn}>+ Add new</button>}>
      <div className="mb-3 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search…" className={`${inp} max-w-xs`} />
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className={`${inp} w-auto`}><option value="">All</option><option>Movie</option><option>Series</option><option>Anime</option><option value="hidden">Hidden</option></select>
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <>
          <div className="divide-y divide-border">
            {visible.map((r) => (
              <div key={r.slug} className="flex flex-wrap items-center gap-3 py-3">
                <div className="h-16 w-11 flex-none overflow-hidden rounded" style={{ background: `linear-gradient(160deg,${r.data.c?.[0] ?? "#333"},${r.data.c?.[1] ?? "#111"})` }}>{r.data.poster && <img src={r.data.poster} alt="" className="h-full w-full object-cover" />}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.data.t} <span className="text-muted-foreground">({r.data.y})</span></p>
                  <p className="text-xs text-muted-foreground">{r.data.type} · {r.data.lang} · {r.clicks} views {r.hidden && <b className="ml-1 text-primary">· HIDDEN</b>}{r.data.featured && " · Featured"}{r.data.trending && " · Trending"}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => patch(r, { data: { ...r.data, trending: !r.data.trending } })} className={btn2} title="Trending">{r.data.trending ? "🔥" : "☆"}</button>
                  <button onClick={() => patch(r, { hidden: !r.hidden })} className={btn2}>{r.hidden ? "Show" : "Hide"}</button>
                  <button onClick={() => onEdit(r)} className={btn}>Edit</button>
                  <button onClick={() => del(r)} className={btn2} aria-label="Delete">🗑</button>
                </div>
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
              <p className="text-muted-foreground">Page {currentPage} of {totalPages} ({list.length} titles)</p>
              <div className="flex gap-2">
                <button disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className={btn2}>← Prev</button>
                <button disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className={btn2}>Next →</button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
function parseRequestMeta(msg: string | null) {
  const text = msg ?? "";
  const tmdbMatch = text.match(/\bTMDB\s+(\d+)\b/i);
  const posterMatch = text.match(/\bPOSTER\s+(https?:\/\/[^\s·]+)/i);
  const media: "movie" | "tv" = /\bSeries\b/i.test(text) ? "tv" : "movie";
  const cleanMsg = text.replace(/·?\s*POSTER\s+https?:\/\/[^\s·]+/i, "").replace(/^\s*·\s*|\s*·\s*$/g, "").trim();
  return {
    tmdbId: tmdbMatch ? Number(tmdbMatch[1]) : undefined,
    poster: posterMatch ? posterMatch[1] : undefined,
    media,
    cleanMsg,
  };
}

export function Requests({ onAdd }: { onAdd?: (title: string, id: string, tmdbId?: number, media?: "movie" | "tv") => void }) {
  const qc = useQueryClient();
  const { data = [] } = useQuery(requestsQ);
  const { data: allTitles = [] } = useQuery(titlesQ);
  const [f, setF] = useState("open");
  const list = data.filter((x) => f === "all" || x.status === f);
  const norm = (s: string) => s.replace(/\(\d{4}\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const upd = async (id: string, status: string) => { const { error } = await supabase.from("requests").update({ status }).eq("id", id); if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ["admin", "requests"] }); };
  const del = async (id: string) => { const { error } = await supabase.from("requests").delete().eq("id", id); if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ["admin", "requests"] }); };
  return (
    <Card title="Requests & Reports" desc="Visitors ki movie demands aur broken link reports" action={<select value={f} onChange={(e) => setF(e.target.value)} className={`${inp} w-auto`}><option value="open">Open</option><option value="done">Done</option><option value="all">All</option></select>}>
      {list.length ? (
        <ul className="divide-y divide-border">
          {list.map((x) => {
            const meta = parseRequestMeta(x.message);
            const matched = allTitles.find((t) =>
              (meta.tmdbId && t.data.tmdb === meta.tmdbId) || norm(t.data.t) === norm(x.title)
            );
            return (
              <li key={x.id} className="flex flex-wrap items-start gap-3 py-3 text-sm">
                <div className="h-16 w-11 shrink-0 overflow-hidden rounded bg-secondary">
                  {(meta.poster || matched?.data.poster) && (
                    <img src={meta.poster || matched?.data.poster} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${x.kind === "broken" ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"}`}>{x.kind === "broken" ? "Broken" : "Request"}</span>
                    {matched && (
                      <span className="rounded bg-emerald-600/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-400">
                        {matched.hidden ? "DRAFT" : "✓ PUBLISHED"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-semibold">{x.title}</p>
                  {meta.cleanMsg && <p className="text-muted-foreground">{meta.cleanMsg}</p>}
                  <p className="text-xs text-muted-foreground">{new Date(x.created_at).toLocaleString("en-IN")}{x.contact && ` · ${x.contact}`}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {x.kind !== "broken" && x.status === "open" && onAdd && (
                    <button onClick={() => onAdd(x.title, x.id, meta.tmdbId, meta.media)} className={btn}>⚡ Auto-Add</button>
                  )}
                  {x.status === "open" ? <button onClick={() => upd(x.id, "done")} className={btn2}>✓ Done</button> : <button onClick={() => upd(x.id, "open")} className={btn2}>Reopen</button>}
                  <button onClick={() => del(x.id)} className={btn2} aria-label="Delete">🗑</button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">Yahan kuch nahi hai.</p>}
    </Card>
  );
}

function useSettingsForm() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQ);
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => { if (data) setS(data); }, [data]);
  const save = async () => {
    if (!s) return;
    try { await saveSettings(s); await refresh(qc); toast.success("Save ho gaya — website par live!"); } catch (e) { toast.error(e instanceof Error ? e.message : "Save fail"); }
  };
  return { s, setS, save };
}

export function Ads() {
  const { s, setS, save } = useSettingsForm();
  if (!s) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const slots: [keyof Settings["ads"]["slots"], string, string][] = [
    ["top", "Header / Top Banner", "Har page ke upar, menu ke neeche"],
    ["middle", "Content Ad", "Home rows ke beech aur movie details ke neeche"],
    ["download", "Download Button Ad", "Official download buttons ke theek upar"],
  ];
  return (
    <div className="space-y-5">
      <Card title="Google AdSense" desc="Publisher ID dalte hi AdSense script poori site par lag jayegi (Auto Ads bhi chalenge).">
        <Field label="Publisher ID" hint="Format: ca-pub-1234567890123456"><input value={s.ads.adsense} onChange={(e) => setS({ ...s, ads: { ...s.ads, adsense: e.target.value.trim() } })} placeholder="ca-pub-…" className={inp} /></Field>
      </Card>
      {slots.map(([k, t, d]) => (
        <Card key={k} title={t} desc={d} action={<Toggle on={s.ads.slots[k].on} onChange={(v) => setS({ ...s, ads: { ...s.ads, slots: { ...s.ads.slots, [k]: { ...s.ads.slots[k], on: v } } } })} label={s.ads.slots[k].on ? "ON" : "OFF"} />}>
          <Field label="Ad code" hint="AdSense unit, Adsterra, Monetag ya kisi bhi network ka HTML/script code paste karein"><textarea rows={5} value={s.ads.slots[k].code} onChange={(e) => setS({ ...s, ads: { ...s.ads, slots: { ...s.ads.slots, [k]: { ...s.ads.slots[k], code: e.target.value } } } })} className={`${inp} font-mono text-xs`} /></Field>
        </Card>
      ))}
      <div className="flex justify-end"><button onClick={save} className={btn}>Save Ads</button></div>
    </div>
  );
}

export function SiteSettings() {
  const { s, setS, save } = useSettingsForm();
  if (!s) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const soc = ["youtube", "instagram", "whatsapp", "facebook", "x"] as const;
  return (
    <div className="space-y-5">
      <Card title="Telegram & Notice Bar">
        <div className="grid gap-3">
          <Field label="Telegram channel link" hint="Khali chhodne par Telegram button chhup jayega"><input value={s.telegram} onChange={(e) => setS({ ...s, telegram: e.target.value })} className={inp} /></Field>
          <Field label="Notice bar text"><input value={s.notice} onChange={(e) => setS({ ...s, notice: e.target.value })} placeholder="Join our Telegram for daily updates!" className={inp} /></Field>
          <Toggle on={s.noticeOn} onChange={(v) => setS({ ...s, noticeOn: v })} label="Notice bar dikhayein" />
        </div>
      </Card>
      <Card title="Social Links">
        <div className="grid gap-3 sm:grid-cols-2">{soc.map((k) => <Field key={k} label={k[0]!.toUpperCase() + k.slice(1)}><input value={s.socials[k] ?? ""} onChange={(e) => setS({ ...s, socials: { ...s.socials, [k]: e.target.value } })} placeholder="https://…" className={inp} /></Field>)}</div>
      </Card>
      <Card title="SEO & Google Tools">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Google Search Console code" hint="Sirf content=&quot;…&quot; wala code"><input value={s.seo.google ?? ""} onChange={(e) => setS({ ...s, seo: { ...s.seo, google: e.target.value.trim() } })} className={inp} /></Field>
          <Field label="Bing verification code"><input value={s.seo.bing ?? ""} onChange={(e) => setS({ ...s, seo: { ...s.seo, bing: e.target.value.trim() } })} className={inp} /></Field>
          <Field label="Google Analytics ID" hint="G-XXXXXXX"><input value={s.seo.ga ?? ""} onChange={(e) => setS({ ...s, seo: { ...s.seo, ga: e.target.value.trim() } })} className={inp} /></Field>
        </div>
      </Card>
      <CustomCodes s={s} setS={setS} />
      <div className="flex justify-end"><button onClick={save} className={btn}>Save Settings</button></div>
    </div>
  );
}

const PROVIDERS: [string, string, string][] = [
  ["tmdb", "TMDB", "Movie/Anime ka poster, cast, story, OTT — themoviedb.org → Settings → API"],
  ["imdb", "IMDb (RapidAPI)", "rapidapi.com → imdb236 → x-rapidapi-key. TMDB me na mile tab IMDb se search hoga."],
  ["omdb", "OMDb (IMDb rating)", "omdbapi.com → API Key (free)"],
  ["mangadex", "MangaDex (Manga/Anime)", "Free hai — key ki zaroorat nahi. Fetch box hamesha TMDB + MangaDex dono me ek saath search karta hai."],
  ["youtube", "YouTube Data", "Google Cloud Console → YouTube Data API v3"],
  ["custom", "Other / Custom", "Kisi bhi platform ki key yahan safe rakhein"],
];

export function ApiKeys() {
  const qc = useQueryClient();
  const { data = [] } = useQuery(keysQ);
  const [form, setForm] = useState({ provider: "tmdb", label: "", key: "" });
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [newBotKey, setNewBotKey] = useState<string | null>(null);
  const [generatingBotKey, setGeneratingBotKey] = useState(false);

  const botKeyActive = data.find((k) => k.provider === "bot" && k.active);

  const add = async () => {
    if (!form.key.trim()) return;
    const { error } = await supabase.from("api_keys").insert({ provider: form.provider, label: form.label.trim(), key: form.key.trim() });
    if (error) toast.error(error.message); else { setForm({ ...form, label: "", key: "" }); qc.invalidateQueries({ queryKey: ["admin", "keys"] }); toast.success("API key add ho gayi"); }
  };
  const upd = async (id: string, p: { active?: boolean }) => { await supabase.from("api_keys").update(p).eq("id", id); qc.invalidateQueries({ queryKey: ["admin", "keys"] }); };
  const del = async (id: string) => { if (!confirm("Ye key delete karein?")) return; await supabase.from("api_keys").delete().eq("id", id); qc.invalidateQueries({ queryKey: ["admin", "keys"] }); };

  // Nayi secure Bot Key generate karne ka handler
  const generateBotKey = async () => {
    if (!confirm("Nayi Bot API Key generate karein? Purani active key turant disable ho jayegi.")) return;
    setGeneratingBotKey(true);
    try {
      // 1. 32-character random secure token
      const array = new Uint8Array(24);
      window.crypto.getRandomValues(array);
      const rawToken = "m4u_bot_" + Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");

      // 2. SHA-256 Hash nikalte hain database ke liye
      const msgUint8 = new TextEncoder().encode(rawToken);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

      // 3. Purani bot keys ko inactive karte hain
      await supabase.from("api_keys").update({ active: false }).eq("provider", "bot");

      // 4. Naya hash insert karte hain
      const { error } = await supabase.from("api_keys").insert({
        provider: "bot",
        label: "Python Bot Access Key",
        key: hashHex,
        active: true,
      });

      if (error) {
        toast.error("Failed to save key: " + error.message);
      } else {
        setNewBotKey(rawToken);
        qc.invalidateQueries({ queryKey: ["admin", "keys"] });
        toast.success("Nayi Bot API Key ban gayi! Isse copy karke bot me save karein.");
      }
    } catch (err) {
      toast.error("Error: " + String(err));
    } finally {
      setGeneratingBotKey(false);
    }
  };

  const botEndpoint = typeof window !== "undefined" ? `${window.location.origin}/api/public/bot` : "/api/public/bot";

  return (
    <div className="space-y-5">
      {/* Bot REST API Access Card */}
      <Card title="Python Bot REST API Access" desc="Is API ke zariye aapka Python bot movie aur episodes ke watch_link bina download link ko chhue add/update kar sakta hai.">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Bot API Base URL</label>
            <div className="mt-1 flex items-center gap-2">
              <input readOnly value={botEndpoint} className={`${inp} flex-1 font-mono text-xs`} />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(botEndpoint);
                  toast.success("API URL copied!");
                }}
                className={btn2}
              >
                📋 Copy URL
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card/40 p-3">
            <div>
              <p className="text-sm font-semibold">Bot Access Key Status</p>
              <p className="text-xs text-muted-foreground">
                {botKeyActive ? (
                  <span className="text-green-500 font-bold">● Active (Hashed in DB)</span>
                ) : (
                  <span className="text-amber-500">Koi active key nahi hai. Nayi generate karein.</span>
                )}
              </p>
            </div>
            <button onClick={generateBotKey} disabled={generatingBotKey} className={btn}>
              {generatingBotKey ? "Generating..." : "⚡ Generate New Bot Key"}
            </button>
          </div>

          {newBotKey && (
            <div className="rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-4 space-y-2">
              <p className="text-sm font-bold text-yellow-500">⚠️ Nayi Bot API Key (Sirf ek baar dikhegi!):</p>
              <div className="flex items-center gap-2">
                <input readOnly value={newBotKey} className={`${inp} flex-1 font-mono text-xs font-bold text-foreground`} />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(newBotKey);
                    toast.success("Bot Key copied!");
                  }}
                  className={btn}
                >
                  📋 Copy Key
                </button>
              </div>
              <p className="text-xs text-muted-foreground">Ise copy karke apne Python script ke `API_KEY` me paste kar lein. Page refresh karne par yeh key dubara nahi dikhegi.</p>
            </div>
          )}
        </div>
      </Card>

      <Card title="Add API Key" desc="Ek saath kai keys rakh sakte ho. Har provider ki pehli ON key use hoti hai — limit khatam ho to dusri ON kar do.">
        <div className="grid gap-3 sm:grid-cols-[180px_1fr_1.5fr_auto] sm:items-end">
          <Field label="Platform"><select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} className={inp}>{PROVIDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Name"><input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Main key" className={inp} /></Field>
          <Field label="API key"><input value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} className={inp} /></Field>
          <button onClick={add} className={btn}>Add</button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{PROVIDERS.find((p) => p[0] === form.provider)?.[2]}</p>
      </Card>

      <Card title="Saved Keys">
        {data.filter((k) => k.provider !== "bot").length ? (
          <ul className="divide-y divide-border">{data.filter((k) => k.provider !== "bot").map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="rounded bg-secondary px-2 py-0.5 text-xs font-bold uppercase">{k.provider}</span>
              <span className="font-semibold">{k.label || "—"}</span>
              <code className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{show[k.id] ? k.key : `${k.key.slice(0, 4)}••••••••${k.key.slice(-4)}`}</code>
              <button onClick={() => setShow({ ...show, [k.id]: !show[k.id] })} className={btn2}>{show[k.id] ? "Hide" : "Show"}</button>
              <Toggle on={k.active} onChange={(v) => upd(k.id, { active: v })} label={k.active ? "ON" : "OFF"} />
              <button onClick={() => del(k.id)} className={btn2} aria-label="Delete">🗑</button>
            </li>
          ))}</ul>
        ) : <p className="text-sm text-muted-foreground">Abhi koi key nahi. TMDB key add karein taaki auto-fill chale.</p>}
      </Card>
    </div>
  );
            }


export function Backup() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const exportAll = async () => {
    const [t, s, r] = await Promise.all([supabase.from("titles").select("*"), supabase.from("site_settings").select("data").eq("id", 1).maybeSingle(), supabase.from("requests").select("*")]);
    const blob = new Blob([JSON.stringify({ version: 1, exported: new Date().toISOString(), titles: t.data, settings: s.data?.data, requests: r.data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `movietub4u-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importAll = async (f: File) => {
    if (!confirm("Backup restore karein? Same slug wale titles overwrite ho jayenge.")) return;
    setBusy(true);
    try {
      const j = JSON.parse(await f.text()) as { titles?: Row[]; settings?: unknown };
      if (j.titles?.length) {
        const { error } = await supabase.from("titles").upsert(j.titles.map((x) => ({ slug: x.slug, data: x.data as unknown as NonNullable<Json>, hidden: x.hidden, sort: x.sort, clicks: x.clicks })));
        if (error) throw error;
      }
      if (j.settings) await saveSettings(mergeSettings(j.settings));
      await refresh(qc);
      toast.success("Backup restore ho gaya");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Galat file"); }
    setBusy(false);
  };
  return (
    <Card title="Backup & Restore" desc="Apna poora data (titles, settings, requests) ek file me download karein.">
      <div className="flex flex-wrap gap-3">
        <button onClick={exportAll} className={btn}>⬇ Download Backup</button>
        <label className={`${btn2} cursor-pointer`}>{busy ? "Restoring…" : "⬆ Restore from file"}<input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importAll(e.target.files[0])} /></label>
      </div>
    </Card>
  );
}

export function Workers() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin", "staff"], queryFn: async () => { const { data, error } = await supabase.from("staff_emails").select("*").order("created_at"); if (error) throw error; return data ?? []; } });
  const [email, setEmail] = useState("");
  const add = async () => {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) { toast.error("Sahi Gmail likhiye"); return; }
    const { error } = await supabase.from("staff_emails").insert({ email: e });
    if (error) toast.error(error.message); else { setEmail(""); qc.invalidateQueries({ queryKey: ["admin", "staff"] }); toast.success("Worker add ho gaya"); }
  };
  const del = async (e: string) => { if (!confirm(`${e} ko hatayein?`)) return; await supabase.from("staff_emails").delete().eq("email", e); qc.invalidateQueries({ queryKey: ["admin", "staff"] }); };
  return (
    <Card title="Worker Access" desc="Yahan jis Gmail ko add karoge, woh worker wale panel se movies add/edit aur photo upload kar sakega. Delete, settings aur ads sirf aap (owner) ke paas rahenge.">
      <div className="flex flex-wrap gap-3">
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="worker@gmail.com" className={`${inp} min-w-0 flex-1`} />
        <button onClick={add} className={btn}>Add Worker</button>
      </div>
      <ul className="mt-4 divide-y divide-border">
        {data.map((s) => <li key={s.email} className="flex items-center gap-3 py-2 text-sm"><span className="flex-1 font-semibold">{s.email}</span><button onClick={() => del(s.email)} className={btn2} aria-label="Remove">🗑</button></li>)}
        {!data.length && <li className="py-2 text-sm text-muted-foreground">Abhi koi worker nahi.</li>}
      </ul>
    </Card>
  );
}

const MEDIA_PATH_RE = /\/storage\/v1\/object\/sign\/media\/([^?"\\]+)|\/api\/public\/media\?[^"\\]*?path=([^&"\\]+)|m4u-media:([^?"\\]+)/g;
const pathOf = (u?: string) => getPrivateMediaPath(u);

async function listAll(prefix = ""): Promise<string[]> {
  const { data, error } = await supabase.storage.from("media").list(prefix, { limit: 1000 });
  if (error) throw error;
  const out: string[] = [];
  for (const f of data ?? []) {
    const p = prefix ? `${prefix}/${f.name}` : f.name;
    if (f.id === null) out.push(...await listAll(p)); else out.push(p);
  }
  return out;
}

async function findTmdb(d: Movie) {
  return requestAdminProvider<Partial<Movie> | null>({
    action: "find-tmdb",
    title: d.t,
    year: d.y,
    type: d.type,
    ...(d.tmdb ? { tmdb: d.tmdb } : {}),
  });
}

export function StorageClean() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState("");
  const run = async () => {
    if (!confirm("Purane upload kiye photos TMDB ke online photos se badal kar storage se delete ho jayenge. Jin movies ka TMDB photo nahi milega unke photos safe rahenge. Shuru karein?")) return;
    try {
      const { data: rows, error } = await supabase.from("titles").select("slug,data");
      if (error) throw error;
      let changed = 0;
      const all = (rows ?? []) as unknown as { slug: string; data: Movie }[];
      for (const [n, r] of all.entries()) {
        const d = r.data;
        const upShots = (d.shots ?? []).some((s) => pathOf(s));
        if (!pathOf(d.poster) && !pathOf(d.backdrop) && !upShots) continue;
        setBusy(`TMDB se photo la rahe hain… ${n + 1}/${all.length}`);
        let t: Partial<Movie> | null = null;
        try { t = await findTmdb(d); } catch { t = null; }
        if (!t) continue;
        const next: Movie = { ...d };
        if (pathOf(d.poster) && t.poster) next.poster = t.poster;
        if (pathOf(d.backdrop) && t.backdrop) next.backdrop = t.backdrop;
        if (upShots && t.shots?.length) next.shots = t.shots;
        if (!next.tmdb && t.tmdb) next.tmdb = t.tmdb;
        if (JSON.stringify(next) === JSON.stringify(d)) continue;
        const u = await supabase.from("titles").update({ data: next as unknown as NonNullable<Json>, updated_at: new Date().toISOString() }).eq("slug", r.slug);
        if (!u.error) { changed++; r.data = next; }
      }
      setBusy("Storage saaf kar rahe hain…");
      const s = await supabase.from("site_settings").select("data").eq("id", 1).maybeSingle();
      const used = new Set<string>();
      for (const match of JSON.stringify([all.map((r) => r.data), s.data?.data ?? null]).matchAll(MEDIA_PATH_RE)) {
        const encodedPath = match[1] ?? match[2] ?? match[3];
        if (!encodedPath) continue;
        try { used.add(decodeURIComponent(encodedPath)); } catch { /* ignore malformed media references */ }
      }
      const files = await listAll();
      const dead = files.filter((f) => !used.has(f));
      for (let i = 0; i < dead.length; i += 100) {
        const del = await supabase.storage.from("media").remove(dead.slice(i, i + 100));
        if (del.error) throw del.error;
      }
      await refresh(qc);
      toast.success(`${changed} titles me TMDB photos lag gaye · ${dead.length} purani files delete · ${files.length - dead.length} files abhi use me hain`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Kuch galat ho gaya"); }
    setBusy("");
  };
  return (
    <Card title="Storage Khali Karein (TMDB Photos)" desc="Upload kiye gaye poster/screenshots ko TMDB ke online photos se badal deta hai aur bekaar files cloud storage se hata deta hai. Jo photo kisi movie me abhi bhi lagi hai, woh kabhi delete nahi hogi.">
      <button onClick={run} disabled={!!busy} className={btn}>{busy || "🧹 Auto Fetch & Clean Storage"}</button>
    </Card>
  );
}
