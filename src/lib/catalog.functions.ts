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
        .limit(60),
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

// Home Page: Har page par 10 movies + total 8,891 count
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

// Browse Page: Poore 8,891 titles me se filter karke 24 per page layega (Movies -> 6,600, Series -> 1,584, Anime -> 707)
export const getBrowsePage = createServerFn({ method: "GET" })
  .inputValidator((d: {
    page?: number;
    pageSize?: number;
    type?: string;
    genre?: string;
    year?: string;
    q?: string;
  }) => ({
    page: Math.max(1, Number(d?.page ?? 1)),
    pageSize: Math.max(1, Math.min(60, Number(d?.pageSize ?? 24))),
    type: d?.type ? String(d.type).trim() : undefined,
    genre: d?.genre ? String(d.genre).trim() : undefined,
    year: d?.year ? String(d.year).trim() : undefined,
    q: d?.q ? String(d.q).trim() : undefined,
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

    let query = sb.from("titles").select("slug,data", { count: "exact" }).eq("hidden", false);

    if (data.type) {
      query = query.ilike("data->>type", data.type);
    }
    if (data.genre) {
      query = query.contains("data->genres", JSON.stringify([data.genre]));
    }
    if (data.year) {
      query = query.eq("data->>y", data.year);
    }
    if (data.q) {
      const slugQuery = data.q.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      query = query.ilike("slug", `%${slugQuery}%`);
    }

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;

    query = query
      .order("sort", { ascending: true })
      .order("created_at", { ascending: false })
      .order("slug", { ascending: true })
      .range(from, to);

    const { data: rows, count, error } = await query;
    if (error) {
      console.error("Browse query error:", error);
      return { items: [], page: data.page, totalPages: 1, totalCount: 0 };
    }

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / data.pageSize));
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
