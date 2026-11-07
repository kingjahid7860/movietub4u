import { tmdbSearch, tmdbSeasons, tmdbTvForImdb, type TmdbHit, type TmdbSeason } from "./tmdb";
import { imdbSearch, type ImdbHit } from "./imdb";
import type { MdHit } from "./mangadex";
import { correctedTitle, mapConcurrent, parseTitleQuery } from "./title-search";
import { titleBase } from "./movies";

type SeasonInfo = { season?: number; seasonPoster?: string; episodeCount?: number; tmdbId?: number; seasonUnavailable?: boolean };
export type AdminHit = ((TmdbHit & { src: "tmdb" }) | (ImdbHit & { src: "imdb" }) | (MdHit & { src: "md" })) & SeasonInfo;
export type SearchKeys = { tmdb: string | null; imdb: string | null };
const seasonCache = new Map<number, TmdbSeason[]>();

export async function searchAdminTitles(input: string, keys: SearchKeys, knownTitles: string[], signal: AbortSignal, onResults: (hits: AdminHit[]) => void, onCorrection: (title: string) => void, mangaSearch: (q: string) => Promise<MdHit[]>) {
  const { query, season } = parseTitleQuery(input);
  const errors: string[] = [];
  const safe = async <T>(request: Promise<T[]>): Promise<T[]> => {
    try { return await request; } catch (e) {
      if (!signal.aborted) errors.push(e instanceof Error ? e.message : "Search fail");
      return [];
    }
  };
  const fetchSources = async (q: string) => {
    const [tmdb, imdb] = await Promise.all([
      keys.tmdb ? safe(tmdbSearch(q, keys.tmdb, signal)) : [],
      keys.imdb ? safe(imdbSearch(q, keys.imdb, signal)) : [],
    ]);
    return [...tmdb.map((h): AdminHit => ({ ...h, src: "tmdb" })), ...imdb.map((h): AdminHit => ({ ...h, src: "imdb" }))];
  };
  let base = await fetchSources(query);
  if (signal.aborted) return;
  if (!base.length) {
    let corrected = correctedTitle(query, knownTitles);
    if (corrected === query && query.split(" ").length > 1) {
      // Discover candidates with the unchanged first word, then fuzzy-match the FULL title.
      const candidates = await fetchSources(query.split(" ")[0] ?? query);
      corrected = correctedTitle(query, candidates.map((h) => h.title));
    }
    if (corrected !== query && !signal.aborted) {
      onCorrection(corrected);
      base = await fetchSources(corrected);
    }
  }
  if (signal.aborted) return;
  const groups = base.map((h) => [h]);
  const emit = () => {
    if (signal.aborted) return;
    // Prefer TMDB when the same show appears in both sources.
    const seen = new Set<string>();
    const hits = groups.flat().filter((h) => {
      const id = `${h.tmdbId ?? (h.src === "tmdb" ? h.id : h.title.toLowerCase())}:${h.season ?? 0}:${h.year}`;
      if (seen.has(id)) return false;
      seen.add(id); return true;
    });
    hits.sort((a, b) => Number(b.season === season) - Number(a.season === season));
    onResults(hits);
  };
  emit();
  await mapConcurrent(base.map((h, index) => ({ h, index })), async ({ h, index }) => {
    if (signal.aborted || h.src === "md" || h.media !== "tv") return;
    try {
      const tmdbKey = keys.tmdb;
      const id = h.src === "tmdb" ? h.id : tmdbKey ? await tmdbTvForImdb(h.id, tmdbKey, signal) : null;
      if (!id || !tmdbKey) { groups[index] = [{ ...h, seasonUnavailable: true }]; emit(); return; }
      const seasons = seasonCache.get(id) ?? await tmdbSeasons(id, tmdbKey, signal);
      if (signal.aborted) return;
      seasonCache.set(id, seasons);
      groups[index] = seasons.length ? seasons.map((s): AdminHit => ({
        ...h, tmdbId: id, season: s.s, title: `${titleBase(h.title)} S${String(s.s).padStart(2, "0")}`,
        year: s.year || h.year, ...(s.poster ? { poster: s.poster } : {}),
        ...(s.poster ? { seasonPoster: s.poster } : {}), episodeCount: s.count,
      })) : [{ ...h, seasonUnavailable: true }];
      emit();
    } catch (e) {
      if (!signal.aborted) {
        errors.push(e instanceof Error ? e.message : "Seasons fail");
        groups[index] = [{ ...h, seasonUnavailable: true }]; emit();
      }
    }
  });
  if (signal.aborted) return;
  if (!base.length) {
    const manga = await safe(mangaSearch(query));
    if (!signal.aborted) onResults(manga.map((h) => ({ ...h, src: "md" })));
  }
  return [...new Set(errors)];
}