import { movieSeason } from "@/lib/title-search";
import type { Movie } from "@/lib/movies";

export function SeasonBadge({ movie, compact = false }: { movie: Movie; compact?: boolean }) {
  const season = movieSeason(movie);
  if (season === null) return null;
  return <span className={`absolute bottom-2 left-1 z-10 rounded bg-accent px-1.5 py-1 font-bold leading-none text-accent-foreground shadow-sm ${compact ? "text-[10px]" : "text-xs"}`}>S{String(season).padStart(2, "0")}</span>;
}