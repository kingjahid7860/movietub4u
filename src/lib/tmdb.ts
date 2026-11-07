import type { Episode, Movie } from "./movies";

// Browser-side TMDB/OMDb helpers used only inside the admin panel (keys come from the admin-only api_keys table).
const T = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p/";

export type TmdbHit = { id: number; media: "movie" | "tv"; title: string; year: string; poster?: string; overview: string; originalTitle?: string };

const get = async (path: string, key: string, params: Record<string, string> = {}, signal?: AbortSignal) => {
  const isBearer = key.length > 60;
  const u = new URL(T + path);
  if (!isBearer) u.searchParams.set("api_key", key);
  Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { ...(signal ? { signal } : {}), ...(isBearer ? { headers: { Authorization: `Bearer ${key}` } } : {}) });
  if (!r.ok) throw new Error(r.status === 401 ? "TMDB key galat hai" : `TMDB error ${r.status}`);
  return r.json();
};

export async function tmdbSearch(q: string, key: string, signal?: AbortSignal): Promise<TmdbHit[]> {
  const d = await get("/search/multi", key, { query: q, include_adult: "false" }, signal);
  return (d.results ?? [])
    .filter((r: { media_type: string }) => r.media_type === "movie" || r.media_type === "tv")
    .slice(0, 12)
    .map((r: Record<string, string & number>) => ({
      id: r["id"], media: r["media_type"], title: r["title"] || r["name"], originalTitle: r["original_title"] || r["original_name"],
      year: String(r["release_date"] || r["first_air_date"] || "").slice(0, 4),
      poster: r["poster_path"] ? `${IMG}w185${r["poster_path"]}` : undefined, overview: r["overview"] || "",
    }));
}

const LANG: Record<string, string> = { hi: "Hindi", en: "English", ta: "Tamil", te: "Telugu", ml: "Malayalam", kn: "Kannada", pa: "Punjabi", ja: "Japanese", ko: "Korean", bn: "Bengali", mr: "Marathi", gu: "Gujarati", zh: "Chinese", es: "Spanish" };
const GMAP: Record<string, string> = { "Science Fiction": "Sci-Fi", "Sci-Fi & Fantasy": "Fantasy", "Action & Adventure": "Action", Adventure: "Action", Animation: "Animation" };

export async function tmdbDetails(hit: Pick<TmdbHit, "id" | "media">, key: string): Promise<Partial<Movie>> {
  const d = await get(`/${hit.media}/${hit.id}`, key, { append_to_response: "credits,videos,watch/providers,external_ids,images", include_image_language: "null,en,hi" });
  const shots: string[] = (d.images?.backdrops ?? []).slice(0, 6).map((b: { file_path: string }) => `${IMG}w1280${b.file_path}`);
  const isTv = hit.media === "tv";
  const date: string = d.release_date || d.first_air_date || "";
  const isAnime = (d.genres ?? []).some((g: { name: string }) => g.name === "Animation") && d.original_language === "ja";
  const vid = (d.videos?.results ?? []).find((v: { site: string; type: string }) => v.site === "YouTube" && v.type === "Trailer") ?? (d.videos?.results ?? [])[0];
  const prov = d["watch/providers"]?.results?.IN ?? d["watch/providers"]?.results?.US;
  const ott = prov?.flatrate?.[0]?.provider_name ?? prov?.rent?.[0]?.provider_name ?? "";
  const director = isTv ? (d.created_by ?? []).map((c: { name: string }) => c.name).slice(0, 2).join(", ")
    : (d.credits?.crew ?? []).filter((c: { job: string }) => c.job === "Director").map((c: { name: string }) => c.name).slice(0, 2).join(", ");
  const genres = [...new Set<string>((d.genres ?? []).map((g: { name: string }) => GMAP[g.name] ?? g.name))].slice(0, 3);
  return {
    t: d.title || d.name, y: Number(date.slice(0, 4)) || new Date().getFullYear(),
    type: isAnime ? "Anime" : isTv ? "Series" : "Movie",
    genres, lang: LANG[d.original_language] ?? d.original_language?.toUpperCase() ?? "",
    dur: isTv ? `${d.number_of_episodes ?? "?"} Episodes` : d.runtime ? `${Math.floor(d.runtime / 60)}h ${String(d.runtime % 60).padStart(2, "0")}m` : "",
    ...(isTv && d.number_of_seasons ? { seasons: `${d.number_of_seasons} Season${d.number_of_seasons > 1 ? "s" : ""}` } : {}),
    cast: (d.credits?.cast ?? []).slice(0, 4).map((c: { name: string }) => c.name).join(", "),
    director: director || "—", rating: Math.round((d.vote_average ?? 0) * 10) / 10, ott: ott || "Theatres",
    release: date ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Coming Soon",
    desc: d.overview || "",
    ...(d.poster_path ? { poster: `${IMG}w500${d.poster_path}` } : {}),
    ...(d.backdrop_path ? { backdrop: `${IMG}w1280${d.backdrop_path}` } : {}),
    ...(vid ? { trailer: `https://www.youtube.com/watch?v=${vid.key}` } : {}),
    tmdb: d.id, ...(d.external_ids?.imdb_id || d.imdb_id ? { imdb: d.external_ids?.imdb_id || d.imdb_id } : {}),
    upcoming: !!date && new Date(date) > new Date(),
    ...(shots.length ? { shots } : {}),
  };
}

export async function omdbRating(imdb: string, key: string): Promise<number | null> {
  const r = await fetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdb)}&apikey=${encodeURIComponent(key)}`);
  const d = await r.json();
  const n = Number(d.imdbRating);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export type TmdbSeason = { s: number; name: string; count: number; poster?: string; year?: string };
export async function tmdbSeasons(id: number, key: string, signal?: AbortSignal): Promise<TmdbSeason[]> {
  const d = await get(`/tv/${id}`, key, {}, signal);
  return (d.seasons ?? []).filter((x: { season_number: number }) => x.season_number > 0)
    .map((x: { season_number: number; name: string; episode_count: number; poster_path?: string; air_date?: string }) => ({
      s: x.season_number, name: x.name, count: x.episode_count,
      ...(x.poster_path ? { poster: `${IMG}w500${x.poster_path}` } : {}),
      ...(x.air_date ? { year: x.air_date.slice(0, 4) } : {}),
    }));
}
export async function tmdbSeasonEpisodes(id: number, s: number, key: string, signal?: AbortSignal): Promise<Episode[]> {
  const d = await get(`/tv/${id}/season/${s}`, key, {}, signal);
  return (d.episodes ?? []).map((e: { episode_number: number; name: string; still_path?: string; air_date?: string; runtime?: number }) => ({
    s, e: e.episode_number, title: e.name || `Episode ${e.episode_number}`, url: "",
    ...(e.still_path ? { img: `${IMG}w300${e.still_path}` } : {}),
    ...(e.air_date ? { date: new Date(e.air_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) } : {}),
    ...(e.runtime ? { dur: `${e.runtime}m` } : {}),
  }));
}

// IMDb hits resolve by exact external ID, never by guessing a different show's seasons.
export async function tmdbTvForImdb(id: string, key: string, signal?: AbortSignal): Promise<number | null> {
  const d = await get(`/find/${encodeURIComponent(id)}`, key, { external_source: "imdb_id" }, signal);
  return d.tv_results?.[0]?.id ?? null;
}
