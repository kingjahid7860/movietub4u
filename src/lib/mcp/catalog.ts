import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "./supabase";
import { normalizeMovie, type Movie } from "@/lib/movies";

export async function readCatalog(ctx: ToolContext) {
  const sb = supabaseForUser(ctx);
  const { data, error } = await sb.from("titles").select("slug,data").eq("hidden", false).order("sort").limit(500);
  if (error) throw new ToolError("Could not read the M4U catalog. Please retry.");
  return (data ?? []).map((row) => ({ slug: row.slug, movie: normalizeMovie(row.data, row.slug) }));
}

export function titleSummary(row: { slug: string; movie: Movie }) {
  const m = row.movie;
  return { slug: row.slug, title: m.t, year: m.y, type: m.type, genres: m.genres,
    language: m.lang, rating: m.rating, synopsis: m.desc, platform: m.ott,
    page: `https://movietub4u.vercel.app/movie/${encodeURIComponent(row.slug)}` };
}