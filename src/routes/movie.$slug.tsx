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

// Single Movie Fetcher: 1,00,000 movies me se kisi bhi movie ko direct kholta hai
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

// On-Demand Page Fetcher: Har page par sirf 10 movies layega, aur total 8,891 movies count batayega
export const getLatestPage = createServerFn({ method: "GET" })
  .inputValidator((d: { page?: number; pageSize?: number }) => ({
    page: Math.max(1, Number(d?.page ?? 1)),
    pageSize: Math.max(1, Math.min(50, Number(d?.pageSize ?? 10))),
  }))
  .handler(async ({ data }) => {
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

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;

    const [{ count, error: countErr }, { data: rows, error: rowsErr }] = await Promise.all([
      sb.from("titles").select("*", { count: "exact", head: true }).eq("hidden", false),
      sb.from("titles")
        .select("slug,data")
        .eq("hidden", false)
        .order("sort", { ascending: true })
        .order("created_at", { ascending: false })
        .order("slug", { ascending: true })
        .range(from, to),
    ]);

    if (countErr) throw countErr;
    if (rowsErr) throw rowsErr;

    const total = count ?? 0;
    const totalPages = Math.ceil(total / data.pageSize);
    const items = (rows ?? []).map((row) =>
      proxyPublicMovieMedia(normalizeMovie(row.data, row.slug), row.slug)
    );

    return {
      items,
      page: data.page,
      totalPages,
      totalCount: total,
    };
  });
