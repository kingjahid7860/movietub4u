import Fuse from "fuse.js";
import { seasonNum, titleBase, type Movie } from "./movies";

export const SEARCH_DELAY = 350;
export function parseTitleQuery(value: string) {
  const match = value.match(/\b(?:season|s|part|cour)\s*0*(\d{1,2})\b/i);
  return {
    season: match ? Number(match[1]) : null,
    query: value.replace(/\b(?:season|s|part|cour)\s*\d{1,2}\b/gi, "").replace(/\s+/g, " ").trim(),
  };
}

export function correctedTitle(query: string, titles: string[]) {
  const candidates = [...new Set(titles.map(titleBase).filter(Boolean))];
  const result = new Fuse(candidates, { threshold: 0.4, ignoreLocation: true, includeScore: true }).search(query)[0];
  return result && result.item.toLowerCase() !== query.toLowerCase() ? result.item : query;
}

export function publishedSeason(hit: { title: string; season?: number | undefined; tmdb?: number | undefined; imdb?: string | undefined; year?: string | undefined }, movies: Movie[]) {
  const normalize = (s: string) => titleBase(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const wanted = hit.season ?? seasonNum(hit.title);
  return movies.find((m) => {
    const identity = (hit.tmdb && m.tmdb === hit.tmdb) || (hit.imdb && m.imdb === hit.imdb) || normalize(m.t) === normalize(hit.title);
    if (!identity) return false;
    if (wanted !== null && wanted !== undefined) return movieSeason(m) === wanted;
    return movieSeason(m) === null && (!hit.year || String(m.y) === hit.year);
  });
}

export function movieSeason(m: Pick<Movie, "t" | "slug" | "season" | "episodes" | "type">): number | null {
  const named = m.season ?? seasonNum(m.t) ?? seasonNum(m.slug.replace(/-\d{4}$/, "").replace(/-/g, " "));
  if (named && named > 0) return named;
  const seasons = [...new Set((m.episodes ?? []).map((e) => e.s).filter((s) => s > 0))];
  return m.type !== "Movie" && seasons.length === 1 ? seasons[0] ?? null : null;
}

// Limit provider concurrency without limiting how many shows/seasons are returned.
export async function mapConcurrent<T, R>(items: T[], run: (item: T) => Promise<R>, limit = 4): Promise<R[]> {
  const output: R[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      const item = items[index];
      if (item !== undefined) output[index] = await run(item);
    }
  }));
  return output;
}