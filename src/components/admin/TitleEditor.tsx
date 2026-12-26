import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { persistedMediaReference } from "@/lib/media-links";
import { AUDIOS, GENRES, INDUSTRIES, isHttpLink, seasonNum, slugify, titleBase, type DlLink, type Episode, type Movie } from "@/lib/movies";
import type { AdminHit as Hit } from "@/lib/admin-title-search";
import type { TmdbSeason } from "@/lib/tmdb";
import { requestAdminProvider } from "@/lib/admin-provider";
import { parseTitleQuery, publishedSeason, SEARCH_DELAY } from "@/lib/title-search";
import { SeasonBadge } from "@/components/SeasonBadge";
import { mdDetailsFn } from "@/lib/mangadex.functions";
const mdDetails = (id: string) => mdDetailsFn({ data: { id } });

import { refresh, titlesQ, type Row } from "./data";
import { Field, Toggle, btn, btn2, inp } from "./ui";
import { refreshImageUrl, uploadImage, type UploadedImage } from "./upload";

function UrlPreview({ url, label = "Preview ↗" }: { url?: string; label?: string }) {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) return null;
  const ok = isHttpLink(trimmed);
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-md border border-border bg-secondary/50 px-2.5 py-1.5 text-xs">
      {ok ? (
        <a
          href={trimmed}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded bg-primary px-2.5 py-1 font-semibold text-primary-foreground hover:opacity-90"
        >
          {label}
        </a>
      ) : (
        <span className="font-semibold text-destructive">Invalid URL (https:// se start karein)</span>
      )}
      <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">{trimmed}</span>
    </div>
  );
}

function UploadBtn({ folder, onUrls, multiple, label = "📁 Upload" }: { folder: string; onUrls: (u: UploadedImage[]) => void; multiple?: boolean; label?: string }) {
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
  rating: 0, ott: "", release: "", desc: "", c: PALETTE[Math.floor(Math.random() * PALETTE.length)] ?? ["#8a1020", "#16090c"], watch: [["Official Trailer", "https://www.youtube.com"]],
});

export function TitleEditor({ row, onDone, onSavedNew, initialQuery, requestId, initialTmdb }: { row: Row | null; onDone: () => void; onSavedNew?: () => void; initialQuery?: string | undefined; requestId?: string | undefined; initialTmdb?: { id: number; media: "movie" | "tv" } | undefined }) {
  const qc = useQueryClient();
  const { data: allTitles } = useQuery(titlesQ);
  const [m, setM] = useState<Movie>(row?.data ?? blank());
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});
  const imagePreviewsRef = useRef(new Map<string, string>());
  const previewUrlsRef = useRef(new Set<string>());
  const [hidden, setHidden] = useState(row?.hidden ?? false);
  const [sort, setSort] = useState(row?.sort ?? 0);
  const [q, setQ] = useState(initialTmdb ? "" : (initialQuery ?? ""));
  const autoPicked = useRef(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");
  const [correction, setCorrection] = useState("");
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedEpisodes = useRef(new Map<string, Episode[]>());
  const [bulk, setBulk] = useState({ s: 1, n: 12 });
  const isNew = !row;
  const set = <K extends keyof Movie>(k: K, v: Movie[K]) => setM((p) => ({ ...p, [k]: v }));
  const genres = Array.isArray(m.genres) ? m.genres : [];
  const previewFor = (url?: string) => url ? imagePreviews[url] ?? url : "";
  const posterPreview = previewFor(m.poster);
  const registerImagePreview = useCallback((source: string, preview: string) => {
    const previous = imagePreviewsRef.current.get(source);
    if (previous?.startsWith("blob:") && previous !== preview) {
      URL.revokeObjectURL(previous);
      previewUrlsRef.current.delete(previous);
    }
    imagePreviewsRef.current.set(source, preview);
    if (preview.startsWith("blob:")) previewUrlsRef.current.add(preview);
    setImagePreviews((current) => ({ ...current, [source]: preview }));
  }, []);
  const links = m.links ?? [];
  const eps = m.episodes ?? [];
  const shots = m.shots ?? [];
  const [shotUrl, setShotUrl] = useState("");
  const [tvSeasons, setTvSeasons] = useState<TmdbSeason[]>([]);

  useEffect(() => () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    if (!row) return;
    let active = true;
    const original = row.data;
    const sources = [...new Set([original.poster, original.backdrop, ...(original.shots ?? [])]
      .filter((url): url is string => typeof url === "string" && url.length > 0))];
    void Promise.all(sources.map(async (url) => [url, await refreshImageUrl(url)] as const))
      .then((results) => {
        if (!active) return;
        for (const [source, preview] of results) {
          if (preview !== source) registerImagePreview(source, preview);
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [registerImagePreview, row?.slug]);

  const setLinks = (l: DlLink[]) => set("links", l);
  const setEps = (e: Episode[]) => set("episodes", e);
  const search = async (qq: string = q) => {
    if (timer.current) clearTimeout(timer.current);
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const id = ++generation.current;
    if (parseTitleQuery(qq).query.length < 2) { setSearching(false); setHits([]); return; }
    setSearching(true); setSearchMessage(""); setCorrection("");
    try {
      const result = await requestAdminProvider<{ hits: Hit[]; correction: string; errors: string[] }>({
        action: "search",
        query: qq,
      knownTitles: (allTitles ?? []).slice(0, 2000).map((r) => r.data.t),
      }, controller.signal);
      if (id !== generation.current) return;
      setHits(result.hits);
      setCorrection(result.correction);
      setSearchMessage(result.errors.length ? result.errors.join(" · ") : result.hits.length ? `${result.hits.length} results` : "Kuch nahi mila — naam check karein");
    } catch (e) {
      if (id === generation.current) setSearchMessage(e instanceof Error ? e.message : "Search fail — dobara try karein");
    } finally { if (id === generation.current) setSearching(false); }
  };
    useEffect(() => {
    if (!initialTmdb || !isNew || autoPicked.current) return;
    autoPicked.current = true;
    void pick({ src: "tmdb", id: initialTmdb.id, media: initialTmdb.media, title: initialQuery ?? "", year: "", overview: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    request.current?.abort(); ++generation.current;
    setHits([]); setCorrection(""); setSearchMessage("");
    if (parseTitleQuery(q).query.length < 2) { setSearching(false); return; }
    setSearching(true);
    timer.current = setTimeout(() => void search(q), SEARCH_DELAY);
    return () => { if (timer.current) clearTimeout(timer.current); request.current?.abort(); ++generation.current; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const pick = async (h: Hit) => {
    request.current?.abort(); ++generation.current; setSearching(false);
    setBusy(true);
    try {
      let d: Partial<Movie>;
      if (h.src === "md") d = await mdDetails(h.id);
      else if (h.src === "imdb") {
        d = h.tmdbId ? { ...h.data, ...await requestAdminProvider<Partial<Movie>>({ action: "details", id: h.tmdbId, media: "tv" }), imdb: h.id } : h.data;
      }
      else {
        d = await requestAdminProvider<Partial<Movie>>({ action: "details", id: h.id, media: h.media });
        if (d.imdb) {
          const rating = await requestAdminProvider<number | null>({ action: "rating", imdb: d.imdb }).catch(() => null);
          if (rating) d.rating = rating;
        }
      }
      if (h.src !== "md" && h.season) {
        const tvId = h.tmdbId ?? (h.src === "tmdb" ? h.id : null);
        if (!tvId) throw new Error("Season episodes abhi available nahi hain");
        const cacheId = `${tvId}:${h.season}`;
        const epsS = selectedEpisodes.current.get(cacheId) ?? await requestAdminProvider<Episode[]>({ action: "episodes", id: tvId, season: h.season });
        selectedEpisodes.current.set(cacheId, epsS);
        d = { ...d, t: h.title, ...(h.seasonPoster ? { poster: h.seasonPoster } : {}), ...(h.year ? { y: Number(h.year) || d.y } : {}),
          season: h.season, seasons: `Season ${h.season}`, dur: `${epsS.length} Episodes`,
          episodes: epsS.map((g) => ({ ...g, url: "", watchUrl: "", audio: m.audio ?? "" })) } as Partial<Movie>;
      }
      const newShots = d.shots ?? [];
      setM((p) => { const { season: _season, ...previous } = p; return { ...previous, ...d, ...(h.season ? { season: h.season } : {}), episodes: d.episodes ?? [], links: [], dl: "", shots: [...new Set([...(p.shots ?? []), ...newShots])], slug: isNew ? slugify(d.t ?? p.t, d.y) : p.slug }; });
      setHits([]); setSearchMessage(""); setCorrection("");
      setTvSeasons([]);
      if (d.tmdb && h.src !== "md" && h.media === "tv") {
        setTvSeasons(await requestAdminProvider<TmdbSeason[]>({ action: "seasons", id: d.tmdb }).catch(() => []));
      }
      toast.success(newShots.length ? `Details + ${newShots.length} screenshots aa gaye!` : "Details aa gayi! Ab links daal kar Save karein.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fetch fail"); }
    setBusy(false);
  };
  const loadSeasons = async () => {
    setBusy(true);
    try {
      if (!m.tmdb) throw new Error("TMDB ID nahi mila");
      const s = await requestAdminProvider<TmdbSeason[]>({ action: "seasons", id: m.tmdb });
      setTvSeasons(s);
      if (!s.length) toast.error("Is title ke seasons nahi mile (shayad movie hai)");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Fetch fail"); }
    setBusy(false);
  };
  const importSeasons = async (list: number[]) => {
    setBusy(true);
    try {
      if (!m.tmdb) throw new Error("TMDB ID nahi mila");
      const tvId = m.tmdb;
      const got = (await Promise.all(list.map((season) => requestAdminProvider<Episode[]>({ action: "episodes", id: tvId, season })))).flat();
      const old = new Map(eps.map((e) => [`${e.s}-${e.e}`, e]));
      const merged = got.map((g) => { const o = old.get(`${g.s}-${g.e}`); return { ...g, url: o?.url ?? "", watchUrl: o?.watchUrl ?? "", audio: o?.audio ?? m.audio ?? "" }; });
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
      if (!m.tmdb) throw new Error("TMDB ID nahi mila");
      const got = await requestAdminProvider<Episode[]>({ action: "episodes", id: m.tmdb, season: s });
      const t2 = `${titleBase(m.t)} S${String(s).padStart(2, "0")}`;
      setM((p) => ({
        ...p, t: t2, season: s, slug: isNew ? slugify(t2, p.y) : p.slug,
        episodes: got.map((g) => ({ ...g, url: "", watchUrl: "", audio: p.audio ?? "" })),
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
    const enteredUrls = [m.dl, ...links.flatMap((link) => [link.url, link.watchUrl]), ...eps.flatMap((episode) => [episode.url, episode.watchUrl])];
    if (enteredUrls.some((value) => Boolean(value?.trim()) && !isHttpLink(value))) { toast.error("Har link ka URL https:// ya http:// se shuru hona chahiye"); return; }
    const slug = (m.slug || slugify(m.t, m.y)).trim();
      const data = {
      ...m,
      slug,
      ...(m.poster ? { poster: persistedMediaReference(m.poster) } : {}),
      ...(m.backdrop ? { backdrop: persistedMediaReference(m.backdrop) } : {}),
      ...(m.shots ? { shots: m.shots.map(persistedMediaReference) } : {}),
      dl: m.dl?.trim() || "",
      links: links.filter((l) => isHttpLink(l.url) || isHttpLink(l.watchUrl)).map((l) => ({ ...l, url: l.url.trim(), ...(l.watchUrl ? { watchUrl: l.watchUrl.trim() } : {}) })),
      episodes: eps.map((episode) => ({ ...episode, ...(episode.img ? { img: persistedMediaReference(episode.img) } : {}), url: episode.url?.trim() ?? "", ...(episode.watchUrl ? { watchUrl: episode.watchUrl.trim() } : {}) })),
    };
    setBusy(true);
    const payload = { slug, data: data as unknown as NonNullable<Json>, hidden, sort, updated_at: new Date().toISOString() };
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
            {isNew && m.t && (() => {
        const dup = (allTitles ?? []).find((r) => (m.tmdb && r.data.tmdb === m.tmdb) || (m.slug && r.slug === m.slug));
        return dup ? (
          <div className="rounded-lg border border-accent bg-accent/10 px-4 py-2 text-sm font-semibold text-accent">
            ⚠️ Ye title pehle se site par hai ({dup.hidden ? "DRAFT / HIDDEN" : "✓ PUBLISHED"}): {dup.data.t}
          </div>
        ) : null;
      })()}
      

      <section className="rounded-xl border border-accent/40 bg-accent/5 p-4">
        <p className="mb-2 text-sm font-semibold text-accent">⚡ Auto-fill — sirf naam likho</p>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <input value={q} aria-label="Title auto-fill search" onChange={(e) => { request.current?.abort(); ++generation.current; setSearching(e.target.value.trim().length >= 2); setQ(e.target.value); }} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), search())} placeholder="e.g. Pushpa 2, Solo Leveling S01" className={`${inp} pr-10`} />
            {searching && <LoaderCircle aria-hidden className="absolute right-3 top-2.5 h-5 w-5 animate-spin text-accent motion-reduce:animate-none" />}
          </div>
          <Button onClick={() => search()} disabled={busy} className="shrink-0"><Search />Fetch</Button>
        </div>
        <div role="status" aria-live="polite" className="mt-2 min-h-5 text-xs text-muted-foreground">{searching ? "Searching… seasons load ho rahe hain" : busy ? "Details aur episodes load ho rahe hain…" : searchMessage}{correction && <span className="ml-2 text-accent">Showing: {correction}</span>}</div>
        {hits.length > 0 && (
          <div aria-busy={searching} className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {hits.map((h) => {
              const hsn = h.season ?? seasonNum(h.title);
              const movie = publishedSeason({ title: h.title, season: h.season, year: h.year, tmdb: h.tmdbId ?? (h.src === "tmdb" ? h.id : undefined), imdb: h.src === "imdb" ? h.id : undefined }, (allTitles ?? []).map((r) => r.data));
              const found = movie ? allTitles?.find((r) => r.slug === movie.slug) : undefined;
              return (
              <Button variant="ghost" disabled={busy || (!h.season && h.src !== "md" && h.media === "tv" && searching)} key={`${h.src}${h.id}-${h.season ?? 0}`} onClick={() => pick(h)} className="block h-auto min-w-0 whitespace-normal p-0 text-left hover:bg-transparent">
                <div className={`relative aspect-[2/3] overflow-hidden rounded-md bg-secondary ${found ? "ring-2 ring-accent" : ""}`}>
                  {h.poster && <img src={h.poster} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
                  {hsn !== null && <span className="absolute bottom-2 left-2 rounded bg-accent px-2 py-1 text-xs font-bold text-accent-foreground">S{String(hsn).padStart(2, "0")}</span>}
                  {found && <span className="absolute left-1 top-1 rounded bg-background/95 px-1.5 py-1 text-[10px] font-bold text-accent">{found.hidden ? "DRAFT" : "✓ PUBLISHED"}</span>}
                </div>
                <p className="mt-1 line-clamp-2 min-h-8 text-xs font-semibold">{h.title}</p>
                <p className="text-[10px] uppercase text-muted-foreground">{h.src === "md" ? "Manga" : h.media === "tv" ? "Series" : "Movie"}{h.year && ` · ${h.year}`}</p>
                {h.episodeCount !== undefined && <p className="text-xs text-muted-foreground">{h.episodeCount} episodes</p>}
                {h.seasonUnavailable && <p className="text-xs text-accent">Season data unavailable</p>}
              </Button>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[200px_1fr]">
        <div className="space-y-2">
          <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-secondary ring-1 ring-border">
            {posterPreview && <img src={posterPreview} alt="" className="h-full w-full object-cover" />}
            <SeasonBadge movie={m} />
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
          <Field label="Genres" hint={`Comma se alag: ${GENRES.slice(0, 5).join(", ")}…`}><input value={genres.join(", ")} onChange={(e) => set("genres", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} className={inp} /></Field>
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
          <Field label="Poster image (URL ya upload)"><div className="flex gap-2"><input value={m.poster ? persistedMediaReference(m.poster) : ""} onChange={(e) => set("poster", e.target.value)} placeholder="https://…" className={inp} /><UploadBtn folder="posters" onUrls={(uploads) => { const uploaded = uploads[0]; if (!uploaded) return; set("poster", uploaded.storedUrl); registerImagePreview(uploaded.storedUrl, uploaded.previewUrl); }} /></div></Field>
          <Field label="Backdrop image (URL ya upload)"><div className="flex gap-2"><input value={m.backdrop ? persistedMediaReference(m.backdrop) : ""} onChange={(e) => set("backdrop", e.target.value)} placeholder="https://…" className={inp} /><UploadBtn folder="backdrops" onUrls={(uploads) => { const uploaded = uploads[0]; if (!uploaded) return; set("backdrop", uploaded.storedUrl); registerImagePreview(uploaded.storedUrl, uploaded.previewUrl); }} /></div></Field>
          <div className="sm:col-span-2 rounded-lg border border-border p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Screenshots ({shots.length})</p>
              <UploadBtn folder="shots" multiple label="📷 Gallery se upload" onUrls={(uploads) => {
                const stored = uploads.map((uploaded) => {
                  registerImagePreview(uploaded.storedUrl, uploaded.previewUrl);
                  return uploaded.storedUrl;
                });
                set("shots", [...shots, ...stored]);
              }} />
            </div>
            <div className="flex gap-2">
              <input value={shotUrl} onChange={(e) => setShotUrl(e.target.value)} placeholder="Ya screenshot ka URL paste karein" className={inp} />
              <button type="button" onClick={() => { if (/^https?:\/\//.test(shotUrl.trim())) { set("shots", [...shots, shotUrl.trim()]); setShotUrl(""); } else toast.error("Sahi URL daalein"); }} className={btn2}>+ Add</button>
            </div>
            {shots.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {shots.map((s, i) => {
                  const preview = previewFor(s);
                  return (
                    <div key={i} className="relative aspect-video overflow-hidden rounded bg-secondary">
                      {preview && <img src={preview} alt="" className="h-full w-full object-cover" />}
                      <button type="button" onClick={() => set("shots", shots.filter((_, k) => k !== i))} className="absolute right-1 top-1 rounded bg-background/80 px-1.5 text-xs" aria-label="Remove screenshot">✕</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <Field label="Trailer URL (YouTube)" className="sm:col-span-2"><input value={m.trailer ?? ""} onChange={(e) => set("trailer", e.target.value)} className={inp} /></Field>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <div><h3 className="font-semibold">Official Download / Watch Links</h3><p className="text-xs text-muted-foreground">Sirf official/legal links. Khali link website par nahi dikhega.</p></div>
          <button onClick={() => setLinks([...links, { label: `Link ${links.length + 1}`, url: "", watchUrl: "", quality: "" }])} className={btn2}>+ Add link</button>
        </div>
        <Field label="Download link (main button)">
          <input value={m.dl ?? ""} onChange={(e) => set("dl", e.target.value)} placeholder="Official/legal URL — https://…" className={inp} />
          <UrlPreview url={m.dl} label="Preview ↗" />
        </Field>
        {zipLabels.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-border p-2">
            <span className="text-xs font-semibold text-muted-foreground">📦 ZIP quick-add (URL baad me daalein):</span>
            {zipLabels.map((z) => (
              <button key={z} type="button" disabled={links.some((l) => l.label === z)} onClick={() => setLinks([...links, { label: z, url: "", watchUrl: "", quality: "ZIP" }])} className={`${btn2} disabled:opacity-40`}>+ {z}</button>
            ))}
          </div>
        )}
        <div className="mt-3 space-y-2">
          {links.map((l, i) => (
            <div key={i} className="space-y-1.5 rounded-md border border-border p-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(110px,0.8fr)_minmax(150px,1.2fr)_minmax(150px,1.2fr)_110px_auto]">
                <input aria-label={`Link label ${i + 1}`} value={l.label} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} placeholder="Quality / label" className={inp} />
                <button onClick={() => setLinks(links.filter((_, k) => k !== i))} className={`${btn2} justify-self-start`} aria-label="Remove link">✕</button>
                <input aria-label={`Download link ${i + 1}`} value={l.url} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} placeholder="Official download URL" className={`${inp} col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto`} />
                <input aria-label={`Watch Online link ${i + 1}`} value={l.watchUrl ?? ""} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, watchUrl: e.target.value } : x)))} placeholder="Watch Online URL (optional)" className={`${inp} col-span-2 row-start-3 sm:col-span-1 sm:row-start-auto`} />
                <select aria-label={`Link quality ${i + 1}`} value={l.quality ?? ""} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, quality: e.target.value } : x)))} className="col-span-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"><option value="">Quality</option>{["480p", "720p", "1080p", "4K", "ZIP"].map((x) => <option key={x}>{x}</option>)}</select>
              </div>
              <UrlPreview url={l.url} label="Preview Download ↗" />
              <UrlPreview url={l.watchUrl} label="Preview Watch ↗" />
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
              <div key={i} className="space-y-1.5 rounded-md border border-border/60 p-2">
                <div className="grid grid-cols-[52px_52px_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[60px_60px_minmax(0,1fr)_1.2fr_1.2fr_130px_auto]">
                  <input type="number" value={ep.s} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, s: Number(e.target.value) } : x)))} className={inp} aria-label="Season" />
                  <input type="number" value={ep.e} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, e: Number(e.target.value) } : x)))} className={inp} aria-label="Episode" />
                  <input value={ep.title} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} placeholder="Title" className={inp} />
                  <input aria-label={`Episode ${ep.e} download link`} value={ep.url ?? ""} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} placeholder="Official download link" className={`${inp} col-span-4 row-start-2 sm:col-span-1 sm:row-start-auto`} />
                  <input aria-label={`Episode ${ep.e} Watch Online link`} value={ep.watchUrl ?? ""} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, watchUrl: e.target.value } : x)))} placeholder="Watch Online URL (optional)" className={`${inp} col-span-4 row-start-3 sm:col-span-1 sm:row-start-auto`} />
                  <input value={ep.audio ?? ""} onChange={(e) => setEps(eps.map((x, k) => (k === i ? { ...x, audio: e.target.value } : x)))} placeholder="Audio" className={`${inp} hidden sm:block`} />
                  <button onClick={() => setEps(eps.filter((_, k) => k !== i))} className={btn2} aria-label="Remove episode">✕</button>
                </div>
                <UrlPreview url={ep.url} label="Preview DL ↗" />
                <UrlPreview url={ep.watchUrl} label="Preview Watch ↗" />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex justify-end gap-2"><button onClick={onDone} className={btn2}>Cancel</button><button onClick={save} disabled={busy} className={btn}>{busy ? "Saving…" : isNew ? "Publish" : "Save"}</button></div>
    </div>
  );
}
