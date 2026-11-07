import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { AUDIOS, GENRES, INDUSTRIES, seasonNum, slugify, titleBase, type DlLink, type Episode, type Movie } from "@/lib/movies";
import { omdbRating, tmdbDetails, tmdbSearch, tmdbSeasonEpisodes, tmdbSeasons, type TmdbHit, type TmdbSeason } from "@/lib/tmdb";
import type { MdHit } from "@/lib/mangadex";
import { mdDetailsFn, mdSearchFn } from "@/lib/mangadex.functions";
const mdSearch = (q: string) => mdSearchFn({ data: { q } });
const mdDetails = (id: string) => mdDetailsFn({ data: { id } });

import { imdbSearch, type ImdbHit } from "@/lib/imdb";
type Hit = (TmdbHit & { src: "tmdb"; season?: number; seasonPoster?: string }) | (ImdbHit & { src: "imdb" }) | (MdHit & { src: "md" });
import { activeKey, refresh, titlesQ, type Row } from "./data";
import { Field, Toggle, btn, btn2, inp } from "./ui";
import { uploadImage } from "./upload";

function UploadBtn({ folder, onUrls, multiple, label = "📁 Upload" }: { folder: string; onUrls: (u: string[]) => void; multiple?: boolean; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className={`${btn2} shrink-0 cursor-pointer whitespace-nowrap ${busy ? "opacity-60" : ""}`}>
      {busy ? "Uploading…" : label}
      <input type="file" accept="image/*" multiple={multiple} hidden disabled={busy} onChange={async (e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (!files.length) return;
        setBusy(true);
        try { onUrls(await Promise.all(files.map((f) => uploadImage(f, folder)))); toast.success("Photo upload ho gayi"); }
        catch (err) { toast.error(err instanceof Error ? err.message : "Upload fail"); }
        setBusy(false);
      }} />
    </label>
  );
}

const PALETTE: [string, string][] = [["#8a1020", "#16090c"], ["#0f4c7a", "#0a1622"], ["#5b1a7a", "#12081a"], ["#1c6b5a", "#071a16"], ["#8a5a00", "#1d1303"], ["#3a1a6b", "#0c0718"]];
const blank = (): Movie => ({
  slug: "", t: "", y: new Date().getFullYear(), type: "Movie", genres: [], lang: "Hindi", dur: "", cast: "", director: "",
  rating: 0, ott: "", release: "", desc: "", c: PALETTE[Math.floor(Math.random() * PALETTE.length)]!, watch: [["Official Trailer", "https://www.youtube.com"]],
});

export function TitleEditor({ row, onDone, onSavedNew, initialQuery, requestId }: { row: Row | null; onDone: () => void; onSavedNew?: () => void; initialQuery?: string | undefined; requestId?: string | undefined }) {
  const qc = useQueryClient();
  const { data: allTitles } = useQuery(titlesQ);
  const [m, setM] = useState<Movie>(row?.data ?? blank());
  const [hidden, setHidden] = useState(row?.hidden ?? false);
  const [sort, setSort] = useState(row?.sort ?? 0);
  const [q, setQ] = useState(initialQuery ?? "");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [bulk, setBulk] = useState({ s: 1, n: 12 });
  const isNew = !row;
  const set = <K extends keyof Movie>(k: K, v: Movie[K]) => setM((p) => ({ ...p, [k]: v }));
  const links = m.links ?? [];
  const eps = m.episodes ?? [];
  const shots = m.shots ?? [];
  const [shotUrl, setShotUrl] = useState("");
  const [tvSeasons, setTvSeasons] = useState<TmdbSeason[]>([]);
  const setLinks = (l: DlLink[]) => set("links", l);
  const setEps = (e: Episode[]) => set("episodes", e);
  const autoRan = useRef(false);
  useEffect(() => {
    if (initialQuery && !autoRan.current) { autoRan.current = true; void search(initialQuery); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const search = async (qq: string = q) => {
    if (!qq.trim()) return;
    setBusy(true);
    // "Solo Leveling S01" / "s1" / "season 2" / "part 1": APIs only know the show name.
    const sm = qq.match(/\b(?:s|season)\s*0*(\d{1,2})\b/i);
    const want = sm ? Number(sm[1]) : null;
    const clean = qq.replace(/\b(?:s|season)\s*\d{1,2}\b/gi, "").replace(/\b(?:part|cour)\s*\d{1,2}\b/gi, "").replace(/\s+/g, " ").trim() || qq.trim();
    qq = clean;
    // Order: main source first, next source only when previous found nothing.
    let all: Hit[] = [];
    const key = await activeKey("tmdb");
    if (key) {
      let base = await tmdbSearch(qq, key).catch(() => [] as TmdbHit[]);
      // Galat spelling / lamba naam: aakhri shabd hata kar dobara try.
      for (let w = qq.split(" "); !base.length && w.length > 1; ) { w = w.slice(0, -1); base = await tmdbSearch(w.join(" "), key).catch(() => [] as TmdbHit[]); }
      // TV series ke har season ka alag card (pehli 4 series tak, taaki search fast rahe).
      let tvDone = 0;
      for (const h of base) {
        if (h.media === "tv" && tvDone < 4) {
          tvDone++;
          const ss = await tmdbSeasons(h.id, key).catch(() => [] as TmdbSeason[]);
          if (ss.length) {
            const { poster: _p, ...hr } = h;
            for (const s of ss) all.push({ ...hr, src: "tmdb", season: s.s, title: `${titleBase(h.title)} S${String(s.s).padStart(2, "0")}`, year: s.year || h.year, ...((s.poster || h.poster) ? { poster: (s.poster || h.poster)! } : {}), ...(s.poster ? { seasonPoster: s.poster } : {}) });
            continue;
          }
        }
        all.push({ ...h, src: "tmdb" });
      }
    }
    if (!all.length) {
      const ik = await activeKey("imdb");
      if (ik) all = (await imdbSearch(qq, ik).catch((e) => { toast.error(e instanceof Error ? e.message : "IMDb fail"); return []; })).map((h) => ({ ...h, src: "imdb" as const }));
    }
    if (!all.length) all = (await mdSearch(qq).catch(() => [] as MdHit[])).map((h) => ({ ...h, src: "md" as const }));
    if (want != null) {
      const has = (h: Hit) => "season" in h && h.season === want;
      all = [...all.filter(has), ...all.filter((h) => !has(h))];
    }
    setHits(all);
    if (!all.length) toast.error("Kuch nahi mila — naam dobara check karein");
    setBusy(false);
  };
  // Live search: typing rukte hi 600ms baad apne aap search.
  useEffect(() => {
    if (q.trim().length < 3 || q === initialQuery) return;
    const t = setTimeout(() => void search(q), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const pick = async (h: Hit) => {
    setBusy(true);
    try {
      let d: Partial<Movie>;
      if (h.src === "md") d = await mdDetails(h.id);
      else if (h.src === "imdb") d = h.data;
      else {
        const key = await activeKey("tmdb");
        if (!key) throw new Error("TMDB key OFF hai");
        d = await tmdbDetails(h, key);
        const omdb = d.imdb ? await activeKey("omdb") : null;
        if (omdb && d.imdb) { const r = await omdbRating(d.imdb, omdb).catch(() => null); if (r) d.rating = r; }
      }
      if (h.src === "tmdb" && h.season) {
        const key3 = await activeKey("tmdb");
        const epsS = key3 ? await tmdbSeasonEpisodes(h.id, h.season, key3).catch(() => [] as Episode[]) : [];
        d = { ...d, t: h.title, ...(h.seasonPoster ? { poster: h.seasonPoster } : {}), ...(h.year ? { y: Number(h.year) || d.y } : {}),
          seasons: `Season ${h.season}`, dur: epsS.length ? `${epsS.length} Episodes` : d.dur,
          episodes: epsS.map((g) => ({ ...g, url: "", audio: m.audio ?? "" })) } as Partial<Movie>;
      }
      const newShots = d.shots ?? [];
      setM((p) => ({ ...p, ...d, shots: [...new Set([...(p.shots ?? []), ...newShots])], slug: isNew ? slugify(d.t ?? p.t, d.y) : p.slug }));
      setHits([]);
      setTvSeasons([]);
      if (d.tmdb && d.type === "Series") {
        const key2 = await activeKey("tmdb");
        if (key2) setTvSeasons(await tmdbSeasons(d.tmdb, key2).catch(() => []));
      }
      toast.success(newShots.length ? `Details + ${newShots.length} screenshots aa gaye!` : "Details aa gayi! Ab links daal kar Save karein.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fetch fail"); }
    setBusy(false);
  };
  const loadSeasons = async () => {
    setBusy(true);
    try {
      const key = await activeKey("tmdb");
      if (!key || !m.tmdb) throw new Error("TMDB key OFF hai");
      const s = await tmdbSeasons(m.tmdb, key);
      setTvSeasons(s);
      if (!s.length) toast.error("Is title ke seasons nahi mile (shayad movie hai)");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fetch fail"); }
    setBusy(false);
  };
  const importSeasons = async (list: number[]) => {
    setBusy(true);
    try {
      const key = await activeKey("tmdb");
      if (!key || !m.tmdb) throw new Error("TMDB key OFF hai");
      const got = (await Promise.all(list.map((s) => tmdbSeasonEpisodes(m.tmdb!, s, key)))).flat();
      const old = new Map(eps.map((e) => [`${e.s}-${e.e}`, e]));
      const merged = got.map((g) => { const o = old.get(`${g.s}-${g.e}`); return { ...g, url: o?.url ?? "", audio: o?.audio ?? m.audio ?? "" }; });
      const keys = new Set(merged.map((e) => `${e.s}-${e.e}`));
      setEps([...eps.filter((e) => !keys.has(`${e.s}-${e.e}`)), ...merged].sort((a, b) => a.s - b.s || a.e - b.e));
      toast.success(`${got.length} episodes aa gaye! Ab links daal kar Save karein.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fetch fail"); }
    setBusy(false);
  };
  // Ek season ko alag post banata hai: title "Show S02", slug naya, sirf us season ke episodes.
  const seasonAsPost = async (s: number) => {
    setBusy(true);
    try {
      const key = await activeKey("tmdb");
      if (!key || !m.tmdb) throw new Error("TMDB key OFF hai");
      const got = await tmdbSeasonEpisodes(m.tmdb, s, key);
      const t2 = `${titleBase(m.t)} S${String(s).padStart(2, "0")}`;
      setM((p) => ({
        ...p, t: t2, slug: isNew ? slugify(t2, p.y) : p.slug,
        episodes: got.map((g) => ({ ...g, url: "", audio: p.audio ?? "" })),
      }));
      toast.success(`Season ${s} alag post ke roop me ready — links daal kar Publish karein`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fetch fail"); }
    setBusy(false);
  };
  // ZIP quick-add labels: All Episodes + 12-12 episode ranges.
  const zipLabels = (() => {
    if (m.type === "Movie" || !eps.length) return [] as string[];
    const out = [`All Episodes ZIP (${eps.length} ep)`];
    for (let i = 0; i < eps.length; i += 12) out.push(`Ep ${String(i + 1).padStart(2, "0")}-${String(Math.min(i + 12, eps.length)).padStart(2, "0")} ZIP`);
    return out;
  })();

  const save = async () => {
    if (!m.t.trim()) { toast.error("Title zaroori hai"); return; }
    const slug = (m.slug || slugify(m.t, m.y)).trim();
    const data = { ...m, slug, links: links.filter((l) => l.url.trim()), episodes: eps };
    setBusy(true);
    const payload = { slug, data: data as unknown as Json, hidden, sort, updated_at: new Date().toISOString() };
    const res = isNew ? await supabase.from("titles").insert(payload) : await supabase.from("titles").update(payload).eq("slug", row.slug);
    setBusy(false);
    if (res.error) { toast.error(res.error.code === "23505" ? "Ye slug pehle se hai, badal dein" : res.error.message); return; }
    if (requestId) await supabase.from("requests").update({ status: "done" }).eq("id", requestId);
    await refresh(qc);
    toast.success(isNew ? "Title public ho gaya! Agli movie ke liye form ready hai." : "Changes save ho gaye");
    if (isNew && onSavedNew) { onSavedNew(); window.scrollTo({ top: 0 }); } else onDone();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-3xl tracking-wide">{isNew ? "Add New Title" : `Edit: ${row.data.t}`}</h2>
        <div className="flex gap-2"><button onClick={onDone} className={btn2}>Cancel</button><button onClick={save} disabled={busy} className={btn}>{busy ? "Saving…" : isNew ? "Publish" : "Save"}</button></div>
      </div>

      <section className="rounded-xl border border-accent/40 bg-accent/5 p-4">
        <p className="mb-2 text-sm font-semibold text-accent">⚡ Auto-fill — sirf naam likho</p>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())} placeholder="e.g. Pushpa 2, Solo Leveling" className={inp} />
          <button onClick={() => search()} disabled={busy} className={btn}>Fetch</button>
        </div>
        {hits.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {hits.map((h) => {
              const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
              const hsn = seasonNum(h.title);
              // Season card: sirf wahi season PUBLISHED dikhe jo sach me add hua hai.
              const found = (allTitles ?? []).find((r) => hsn !== null
                ? norm(titleBase(r.data.t)) === norm(titleBase(h.title)) && seasonNum(r.data.t) === hsn
                : (h.src === "tmdb" && r.data.tmdb === Number(h.id) && seasonNum(r.data.t) === null) || (norm(r.data.t) === norm(h.title) && (!h.year || !r.data.y || String(r.data.y) === String(h.year))));
              return (
              <button key={`${h.src}${h.id}-${"season" in h ? h.season ?? 0 : 0}`} onClick={() => pick(h)} className="text-left">
                <div className={`relative aspect-[2/3] overflow-hidden rounded-md bg-secondary ${found ? (found.hidden ? "ring-2 ring-accent" : "ring-2 ring-green-500") : ""}`}>
                  {h.poster && <img src={h.poster} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
                  {hsn !== null && <span className="absolute right-1 top-1 rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">S{String(hsn).padStart(2, "0")}</span>}
                  {found && <span className={`absolute left-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${found.hidden ? "bg-accent text-accent-foreground" : "bg-green-600 text-white"}`}>{found.hidden ? "DRAFT" : "✓ PUBLISHED"}</span>}
                </div>
                <p className="mt-1 truncate text-xs font-semibold">{h.title}</p>
                <p className="text-[10px] uppercase text-muted-foreground">{h.src === "md" ? "Manga" : h.media === "tv" ? "Series" : "Movie"}{h.year && ` · ${h.year}`}</p>
              </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[200px_1fr]">
        <div className="space-y-2">
          <div className="aspect-[2/3] overflow-hidden rounded-lg ring-1 ring-border" style={{ background: `linear-gradient(160deg,${m.c[0]},${m.c[1]})` }}>
            {m.poster && <img src={m.poster} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
            <Toggle on={!hidden} onChange={(v) => setHidden(!v)} label={hidden ? "Hidden (draft)" : "Public"} />
            <Toggle on={!!m.featured} onChange={(v) => set("featured", v)} label="Featured slider" />
            <Toggle on={!!m.trending} onChange={(v) => set("trending", v)} label="Trending" />
            <Toggle on={!!m.upcoming} onChange={(v) => set("upcoming", v)} label="Coming Soon" />
          </div>
          <Field label="Order" hint="Chhota number = pehle"><input type="number" value={sort} onChange={(e) => setSort(Number(e.target.value))} className={inp} /></Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title *"><input value={m.t} onChange={(e) => set("t", e.target.value)} className={inp} /></Field>
          <Field label="URL slug" hint={`/movie/${m.slug || slugify(m.t, m.y) || "…"}`}><input value={m.slug} onChange={(e) => set("slug", slugify(e.target.value))} disabled={!isNew} className={inp} /></Field>
          <Field label="Type"><select value={m.type} onChange={(e) => set("type", e.target.value as Movie["type"])} className={inp}><option>Movie</option><option>Series</option><option>Anime</option></select></Field>
          <Field label="Industry"><select value={m.industry ?? ""} onChange={(e) => set("industry", (e.target.value || undefined) as Movie["industry"])} className={inp}><option value="">Auto (language se)</option>{INDUSTRIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Year"><input type="number" value={m.y} onChange={(e) => set("y", Number(e.target.value))} className={inp} /></Field>
          <Field label="Language"><input value={m.lang} onChange={(e) => set("lang", e.target.value)} className={inp} /></Field>
          <Field label="Genres" hint={`Comma se alag: ${GENRES.slice(0, 5).join(", ")}…`}><input value={m.genres.join(", ")} onChange={(e) => set("genres", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} className={inp} /></Field>
          <Field label="Audio"><select value={m.audio ?? ""} onChange={(e) => setM((p) => { const { audio: _a, ...r } = p; return e.target.value ? { ...r, audio: e.target.value as NonNullable<Movie["audio"]> } : r; })} className={inp}><option value="">—</option>{AUDIOS.map((a) => <option key={a}>{a}</option>)}</select></Field>
          <Field label="Quality"><input value={m.quality ?? ""} onChange={(e) => set("quality", e.target.value)} placeholder="1080p, 4K, 720p" className={inp} /></Field>
          <div className="sm:col-span-2">
            <p className="mb-1 text-xs font-semibold text-muted-foreground">⚡ Quick Tags (1 tap)</p>
            <div className="flex flex-wrap gap-2">
              {AUDIOS.map((a) => <button type="button" key={a} onClick={() => setM((p) => ({ ...p, audio: a }))} className={`rounded-full border px-3 py-1 text-xs ${m.audio === a ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{a}</button>)}
              {["480p", "720p", "1080p", "4K", "1080p Web-DL", "4K Ultra HD"].map((q2) => <button type="button" key={q2} onClick={() => set("quality", q2)} className={`rounded-full border px-3 py-1 text-xs ${m.quality === q2 ? "border-accent bg-accent text-accent-foreground" : "border-border"}`}>{q2}</button>)}
            </div>
          </div>
          <Field label="Rating (out of 10)"><input type="number" step="0.1" min="0" max="10" value={m.rating} onChange={(e) => set("rating", Number(e.target.value))} className={inp} /></Field>
          <Field label="Available On (OTT)"><input value={m.ott} onChange={(e) => set("ott", e.target.value)} placeholder="Netflix, Prime Video…" className={inp} /></Field>
          <Field label="Duration / Episodes"><input value={m.dur} onChange={(e) => set("dur", e.target.value)} placeholder="2h 30m or 24 Episodes" className={inp} /></Field>
          <Field label="Seasons"><input value={m.seasons ?? ""} onChange={(e) => set("seasons", e.target.value)} placeholder="2 Seasons" className={inp} /></Field>
          <Field label="Release date"><input value={m.release} onChange={(e) => set("release", e.target.value)} placeholder="14 Feb 2026" className={inp} /></Field>
          <Field label="Director"><input value={m.director} onChange={(e) => set("director", e.target.value)} className={inp} /></Field>
          <Field label="Starcast" className="sm:col-span-2"><input value={m.cast} onChange={(e) => set("cast", e.target.value)} className={inp} /></Field>
          <Field label="Story / Description" className="sm:col-span-2"><textarea rows={4} value={m.desc} onChange={(e) => set("desc", e.target.value)} className={inp} /></Field>
          <Field label="Poster image (URL ya upload)"><div className="flex gap-2"><input value={m.poster ?? ""} onChange={(e) => set("poster", e.target.value)} placeholder="https://…" className={inp} /><UploadBtn folder="posters" onUrls={(u) => set("poster", u[0])} /></div></Field>
          <Field label="Backdrop image (URL ya upload)"><div className="flex gap-2"><input value={m.backdrop ?? ""} onChange={(e) => set("backdrop", e.target.value)} placeholder="https://…" className={inp} /><UploadBtn folder="backdrops" onUrls={(u) => set("backdrop", u[0])} /></div></Field>
          <div className="sm:col-span-2 rounded-lg border border-border p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Screenshots ({shots.length})</p>
              <UploadBtn folder="shots" multiple label="📷 Gallery se upload" onUrls={(u) => set("shots", [...shots, ...u])} />
            </div>
            <div className="flex gap-2">
              <input value={shotUrl} onChange={(e) => setShotUrl(e.target.value)} placeholder="Ya screenshot ka URL paste karein" className={inp} />
              <button type="button" onClick={() => { if (/^https?:\/\//.test(shotUrl.trim())) { set("shots", [...shots, shotUrl.trim()]); setShotUrl(""); } else toast.error("Sahi URL daalein"); }} className={btn2}>+ Add</button>
            </div>
            {shots.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {shots.map((s, i) => (
                  <div key={i} className="relative aspect-video overflow-hidden rounded bg-secondary">
                    <img src={s} alt="" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => set("shots", shots.filter((_, k) => k !== i))} className="absolute right-1 top-1 rounded bg-background/80 px-1.5 text-xs" aria-label="Remove screenshot">✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <Field label="Trailer URL (YouTube)" className="sm:col-span-2"><input value={m.trailer ?? ""} onChange={(e) => set("trailer", e.target.value)} className={inp} /></Field>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <div><h3 className="font-semibold">Official Download / Watch Links</h3><p className="text-xs text-muted-foreground">Sirf official/legal links. Khali link website par nahi dikhega.</p></div>
          <button onClick={() => setLinks([...links, { label: `Server ${links.length + 1}`, url: "", quality: "" }])} className={btn2}>+ Add link</button>
        </div>
        <Field label="Download Now link (main button)"><input value={m.dl ?? ""} onChange={(e) => set("dl", e.target.value)} placeholder="https://…" className={inp} /></Field>
        {zipLabels.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-border p-2">
            <span className="text-xs font-semibold text-muted-foreground">📦 ZIP quick-add (URL baad me daalein):</span>
            {zipLabels.map((z) => (
              <button key={z} type="button" disabled={links.some((l) => l.label === z)} onClick={() => setLinks([...links, { label: z, url: "", quality: "ZIP" }])} className={`${btn2} disabled:opacity-40`}>+ {z}</button>
            ))}
          </div>
        )}
        <div className="mt-3 space-y-2">
          {links.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_90px_auto] gap-2 sm:grid-cols-[160px_1fr_110px_auto]">
              <input value={l.label} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} placeholder="Label" className={inp} />
              <input value={l.url} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} placeholder="https://…" className={`${inp} col-span-3 row-start-2 sm:col-span-1 sm:row-start-auto`} />
              <select value={l.quality ?? ""} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, quality: e.target.value } : x)))} className={inp}><option value="">Quality</option>{["480p", "720p", "1080p", "4K", "ZIP"].map((x) => <option key={x}>{x}</option>)}</select>
              <button onClick={() => setLinks(links.filter((_, k) => k !== i))} className={btn2} aria-label="Remove link">✕</button>
            </div>
          ))}
        </div>
      </section>

      {m.type !== "Movie" && (
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div><h3 className="font-semibold">Episodes Manager</h3><p className="text-xs text-muted-foreground">{eps.length} episodes · Same naam + S01/S02 wale alag posts website par apne aap jud jaate hain</p></div>
            {m.tmdb && (
              <div className="w-full rounded-lg border border-border p-2">
                <button onClick={loadSeasons} disabled={busy} className={btn2}>📺 TMDB se saare Seasons laao</button>
                {tvSeasons.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button onClick={() => importSeasons(tvSeasons.map((x) => x.s))} disabled={busy} className={btn}>Sab seasons ({tvSeasons.length})</button>
                    {tvSeasons.map((x) => (
                      <span key={x.s} className="flex items-center gap-1">
                        <button onClick={() => importSeasons([x.s])} disabled={busy} className={btn2}>S{x.s} · {x.count} ep</button>
                        <button onClick={() => seasonAsPost(x.s)} disabled={busy} className={btn2} title={`Season ${x.s} ko alag post banao`}>＋S{String(x.s).padStart(2, "0")} post</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Season"><input type="number" min={1} value={bulk.s} onChange={(e) => setBulk({ ...bulk, s: Number(e.target.value) })} className={`${inp} w-20`} /></Field>
              <Field label="Count"><input type="number" min={1} max={200} value={bulk.n} onChange={(e) => setBulk({ ...bulk, n: Number(e.target.value) })} className={`${inp} w-20`} /></Field>
              <button onClick={() => { const have = new Set(eps.filter((e) => e.s === bulk.s).map((e) => e.e)); const add = Array.from({ length: bulk.n }, (_, i) => i + 1).filter((n) => !have.has(n)).map((n) => ({ s: bulk.s, e: n, title: `Episode ${n}`, url: "", audio: m.audio ?? "" })); setEps([...eps, ...add]); }} className={btn2}>+ Add bulk</button>
            </div>
          </div>
          <div className="max-h-[420px] space-y-2 overflow-y-auto">
            {[...eps].map((ep, i) => (
              <div key={i} className="grid grid-cols-[52px_52px_1fr_auto] gap-2 sm:grid-cols-[60px_60px_1fr_1.4fr_130px_auto]">
                <input type="number" value={ep.s} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, s: Number(e.target.value) } : x)))} className={inp} aria-label="Season" />
                <input type="number" value={ep.e} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, e: Number(e.target.value) } : x)))} className={inp} aria-label="Episode" />
                <input value={ep.title} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} placeholder="Title" className={inp} />
                <input value={ep.url ?? ""} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} placeholder="Official link" className={`${inp} col-span-3 row-start-2 sm:col-span-1 sm:row-start-auto`} />
                <input value={ep.audio ?? ""} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, audio: e.target.value } : x)))} placeholder="Audio" className={`${inp} hidden sm:block`} />
                <button onClick={() => setEps(eps.filter((_, k) => k !== i))} className={btn2} aria-label="Remove episode">✕</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex justify-end gap-2"><button onClick={onDone} className={btn2}>Cancel</button><button onClick={save} disabled={busy} className={btn}>{busy ? "Saving…" : isNew ? "Publish" : "Save"}</button></div>
    </div>
  );
}
