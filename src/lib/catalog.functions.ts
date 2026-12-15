import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { MOVIES, mergeSettings, normalizeMovie, type Movie, type Settings } from "./movies";
import { proxyPublicMovieMedia } from "./media-links";

// 10 minute ka server cache
let catalogCache: { data: { titles: Movie[]; settings: Settings }; expiresAt: number } | null = null;

function createServerSupabase() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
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
}

export const getCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<{ titles: Movie[]; settings: Settings }> => {
  if (catalogCache && Date.now() < catalogCache.expiresAt) {
    return catalogCache.data;
  }

  try {
    const sb = createServerSupabase();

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

// Single Movie Fetcher: 1,00,000 movies me se kisi bhi movie ko direct kholta hai
export const getMovieBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug ?? "") }))
  .handler(async ({ data }): Promise<Movie | null> => {
    if (!data.slug) return null;
    try {
      const sb = createServerSupabase();
      const { data: row, error } = await sb
        .from("titles")
        .select("slug,data")
        .eq("slug", data.slug)
        .eq("hidden", false)
        .maybeSingle();
      if (error || !row) return null;
      return proxyPublicMovieMedia(normalizeMovie(row.data, row.slug), row.slug);
    } catch {
      return null;
    }
  });

// Home Page: Har page par 10 movies + total count
export const getLatestPage = createServerFn({ method: "GET" })
  .inputValidator((d: { page?: number; pageSize?: number }) => ({
    page: Math.max(1, Number(d?.page ?? 1)),
    pageSize: Math.max(1, Math.min(50, Number(d?.pageSize ?? 10))),
  }))
  .handler(async ({ data }) => {
    const sb = createServerSupabase();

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

// Browse Page: Search + Movie / Series / Anime / K-Drama + Genre + Year filter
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
    const sb = createServerSupabase();

    let query = sb.from("titles").select("slug,data", { count: "exact" }).eq("hidden", false);

    // 1. Type / Category filter (Movie, Series / Web Series, Anime, K-Drama)
    if (data.type) {
      const t = data.type.toLowerCase();
      if (t === "k-drama" || t === "kdrama" || t === "korean") {
        query = query.or("data->>lang.ilike.%korean%,data->>genres.ilike.%k-drama%,data->>genres.ilike.%kdrama%,data->>type.ilike.%k-drama%");
      } else if (t === "series" || t === "web series" || t === "tv") {
        query = query.or("data->>type.ilike.%series%,data->>type.ilike.%tv%");
      } else if (t === "anime") {
        query = query.or("data->>type.ilike.%anime%,data->>genres.ilike.%anime%");
      } else if (t === "movie" || t === "movies") {
        query = query.ilike("data->>type", "%movie%");
      } else {
        query = query.ilike("data->>type", `%${data.type}%`);
      }
    }

    // 2. Genre filter (JSON array/text safe match)
    if (data.genre) {
      query = query.ilike("data->>genres", `%${data.genre}%`);
    }

    // 3. Year filter
    if (data.year) {
      query = query.eq("data->>y", data.year);
    }

    // 4. Search filter: Title (data->>t) aur slug dono par search
    if (data.q) {
      const cleanQ = data.q.replace(/[%_,()]/g, " ").replace(/\s+/g, " ").trim();
      const slugQ = cleanQ.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (cleanQ && slugQ) {
        query = query.or(`data->>t.ilike.%${cleanQ}%,slug.ilike.%${slugQ}%`);
      } else if (cleanQ) {
        query = query.ilike("data->>t", `%${cleanQ}%`);
      }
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
