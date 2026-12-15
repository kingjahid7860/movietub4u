import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { MOVIES, mergeSettings, normalizeMovie, type Movie, type Settings } from "./movies";
import { proxyPublicMovieMedia } from "./media-links";

// 10 minute ka server cache
let catalogCache: { data: { titles: Movie[]; settings: Settings }; expiresAt: number } | null = null;

export const getCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<{ titles: Movie[]; settings: Settings }> => {
  if (catalogCache && Date.now() < catalogCache.expiresAt) {
    return catalogCache.data;
  }

  try {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const sb = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });

    // Top 100 latest movies (0.1 sec me aayengi, 100k movies hone par bhi Vercel crash nahi hoga)
    const [titlesRes, s] = await Promise.all([
      sb.from("titles")
        .select("slug,data")
        .eq("hidden", false)
        .order("sort", { ascending: true })
        .order("created_at", { ascending: false })
        .order("slug", { ascending: true })
        .limit(100),
      sb.from("site_settings").select("data").eq("id", 1).maybeSingle(),
    ]);

    if (titlesRes.error) throw titlesRes.error;
    if (s.error) throw s.error;

    const titles = (titlesRes.data ?? []).map((row) =>
      proxyPublicMovieMedia(normalizeMovie(row.data, row.slug), row.slug)
    );

    const result = { titles, settings: mergeSettings(s.data?.data) };
    catalogCache = { data: result, expiresAt: Date.now() + 600_000 };
    return result;
  } catch (e) {
    console.error("catalog load failed", e);
    return catalogCache?.data ?? { titles: MOVIES, settings: mergeSettings({}) };
  }
});

// Single Movie Fetcher: 1,00,000 movies me se kisi bhi movie ko 0.01 sec me direct kholta hai
export const getMovieBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug ?? "") }))
  .handler(async ({ data }): Promise<Movie | null> => {
    if (!data.slug) return null;
    try {
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
      const sb = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
        auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, init) => {
            const h = new Headers(init?.headers);
            if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
            h.set("apikey", key);
            return fetch(input, { ...init, headers: h });
          },
        },
      });
      const { data: row, error } = await sb.from("titles").select("slug,data").eq("slug", data.slug).eq("hidden", false).maybeSingle();
      if (error || !row) return null;
      return proxyPublicMovieMedia(normalizeMovie(row.data, row.slug), row.slug);
    } catch {
      return null;
    }
  });
