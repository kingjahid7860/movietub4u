import type { Movie } from "./movies";

// Browser-side IMDb (RapidAPI imdb236) helper for the admin panel; key comes from the admin-only api_keys table.
const HOST = "imdb236.p.rapidapi.com";

export type ImdbHit = { id: string; media: "movie" | "tv"; title: string; year: string; poster?: string | undefined; overview: string; data: Partial<Movie> };

type Raw = {
  id: string; primaryTitle?: string; originalTitle?: string; type?: string; description?: string | null;
  primaryImage?: string | null; trailer?: string | null; releaseDate?: string | null; startYear?: number | null;
  runtimeMinutes?: number | null; genres?: string[] | null; spokenLanguages?: string[] | null;
  averageRating?: number | null; interests?: string[] | null;
};

const LANG: Record<string, string> = { hi: "Hindi", en: "English", ta: "Tamil", te: "Telugu", ml: "Malayalam", kn: "Kannada", ja: "Japanese", ko: "Korean" };

export function mapImdb(r: Raw): ImdbHit {
  const isTv = /series|tv/i.test(r.type ?? "") && !/movie/i.test(r.type ?? "");
  const anime = (r.interests ?? []).some((i) => /anime/i.test(i));
  const title = r.primaryTitle || r.originalTitle || "Untitled";
  const y = r.startYear ?? (Number(String(r.releaseDate ?? "").slice(0, 4)) || new Date().getFullYear());
  const date = r.releaseDate ?? "";
  const rt = r.runtimeMinutes ?? 0;
  const lang = r.spokenLanguages?.[0] ?? "";
  const data: Partial<Movie> = {
    t: title, y, type: anime ? "Anime" : isTv ? "Series" : "Movie",
    genres: (r.genres ?? []).slice(0, 3),
    lang: LANG[lang] ?? lang.toUpperCase(),
    dur: rt ? `${Math.floor(rt / 60)}h ${String(rt % 60).padStart(2, "0")}m` : "",
    rating: r.averageRating ?? 0,
    release: date ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Coming Soon",
    desc: r.description ?? "",
    imdb: r.id,
    ...(r.primaryImage ? { poster: r.primaryImage } : {}),
    ...(r.trailer ? { trailer: r.trailer } : {}),
    upcoming: !!date && new Date(date) > new Date(),
  };
  return { id: r.id, media: isTv ? "tv" : "movie", title, year: String(y), poster: r.primaryImage ?? undefined, overview: r.description ?? "", data };
}

export async function imdbSearch(q: string, key: string, signal?: AbortSignal): Promise<ImdbHit[]> {
  const r = await fetch(`https://${HOST}/api/imdb/autocomplete?query=${encodeURIComponent(q)}`, {
    headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST }, ...(signal ? { signal } : {}),
  });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "IMDb key galat hai" : `IMDb error ${r.status}`);
  const d = await r.json();
  return (Array.isArray(d) ? d : []).slice(0, 12).map(mapImdb);
}
