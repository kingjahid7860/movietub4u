import type { Movie } from "./movies";

const SIGNED_MEDIA_PATH = /\/storage\/v1\/object\/sign\/media\/([^?#]+)/;
const ALLOWED_MEDIA_FOLDERS = new Set(["posters", "backdrops", "shots"]);
const STORED_MEDIA_PREFIX = "m4u-media:";

export function isAllowedPrivateMediaPath(path: string): boolean {
  if (path.length > 512 || path.includes("\\") || path.includes("\0")) return false;
  const parts = path.split("/");
  const folder = parts[0];
  return parts.length >= 2
    && typeof folder === "string"
    && ALLOWED_MEDIA_FOLDERS.has(folder)
    && parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}

export function getPrivateMediaPath(url: string | null | undefined): string | null {
  if (typeof url !== "string") return null;
  if (url.startsWith(STORED_MEDIA_PREFIX)) {
    try {
      const path = decodeURIComponent(url.slice(STORED_MEDIA_PREFIX.length));
      return isAllowedPrivateMediaPath(path) ? path : null;
    } catch {
      return null;
    }
  }
  try {
    const parsedUrl = new URL(url, "https://movietub4u.invalid");
    if (parsedUrl.pathname === "/api/public/media") {
      const path = parsedUrl.searchParams.get("path");
      return path && isAllowedPrivateMediaPath(path) ? path : null;
    }
  } catch {
    return null;
  }
  const match = SIGNED_MEDIA_PATH.exec(url);
  const encodedPath = match?.[1];
  if (!encodedPath) return null;
  try {
    const path = decodeURIComponent(encodedPath);
    return isAllowedPrivateMediaPath(path) ? path : null;
  } catch {
    return null;
  }
}

export function privateMediaReference(path: string): string {
  return isAllowedPrivateMediaPath(path) ? `${STORED_MEDIA_PREFIX}${encodeURIComponent(path)}` : "";
}

export function persistedMediaReference(url: string): string {
  const path = getPrivateMediaPath(url);
  return path ? privateMediaReference(path) : url;
}

type MovieMediaFields = Pick<Movie, "poster" | "backdrop" | "shots" | "episodes">;

export function movieReferencesPrivateMedia(movie: MovieMediaFields, path: string): boolean {
  if (!isAllowedPrivateMediaPath(path)) return false;
  const urls = [
    movie.poster,
    movie.backdrop,
    ...(movie.shots ?? []),
    ...(movie.episodes ?? []).map((episode) => episode.img),
  ];
  return urls.some((url) => getPrivateMediaPath(url) === path);
}

export function publicMediaUrl(slug: string, path: string): string {
  const params = new URLSearchParams({ slug, path });
  return `/api/public/media?${params.toString()}`;
}

export function proxyPublicMovieMedia(movie: Movie, slug = movie.slug): Movie {
  const proxyUrl = (url: string) => {
    const path = getPrivateMediaPath(url);
    return path ? publicMediaUrl(slug, path) : url;
  };

  return {
    ...movie,
    ...(movie.poster !== undefined ? { poster: proxyUrl(movie.poster) } : {}),
    ...(movie.backdrop !== undefined ? { backdrop: proxyUrl(movie.backdrop) } : {}),
    ...(movie.shots !== undefined ? { shots: movie.shots.map(proxyUrl) } : {}),
    ...(movie.episodes !== undefined ? {
      episodes: movie.episodes.map((episode) => episode.img === undefined
        ? episode
        : { ...episode, img: proxyUrl(episode.img) }),
    } : {}),
  };
}