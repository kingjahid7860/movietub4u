import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type DiscoverHit = { id: number; title: string; year: string; poster?: string; media: string };

export const hasDiscoverySession = (accessToken: string | null, isAnonymous = false): boolean =>
  typeof accessToken === "string" && accessToken.length > 0 && !isAnonymous;

// Movie-service searches require a signed-in session; the saved key stays server-side.
export const discoverSearch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q: string }) => ({ q: String(d.q ?? "").slice(0, 80) }))
  .handler(async ({ data, context }): Promise<DiscoverHit[]> => {
    const anonymousClaim = context.claims["is_anonymous"];
    if (anonymousClaim === true) {
      throw new Error("Sign in to search movie suggestions.");
    }
    if (data.q.trim().length < 2) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: keys } = await supabaseAdmin.from("api_keys").select("key").eq("active", true).ilike("provider", "tmdb").limit(1);
    const key = keys?.[0]?.key;
    if (!key) return [];
    const bearer = key.length > 60;
    const u = new URL("https://api.themoviedb.org/3/search/multi");
    u.searchParams.set("query", data.q);
    u.searchParams.set("include_adult", "false");
    if (!bearer) u.searchParams.set("api_key", key);
    const r = await fetch(u, bearer ? { headers: { Authorization: `Bearer ${key}` } } : undefined);
    if (!r.ok) return [];
    const d = (await r.json()) as { results?: Record<string, unknown>[] };
    return (d.results ?? [])
      .filter((x) => x["media_type"] === "movie" || x["media_type"] === "tv")
      .slice(0, 8)
      .map((x) => ({
        id: x["id"] as number,
        media: x["media_type"] === "tv" ? "Series" : "Movie",
        title: String(x["title"] || x["name"] || ""),
        year: String(x["release_date"] || x["first_air_date"] || "").slice(0, 4),
        ...(x["poster_path"] ? { poster: `https://image.tmdb.org/t/p/w185${x["poster_path"]}` } : {}),
      }));
  });
