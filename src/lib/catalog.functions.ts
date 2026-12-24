import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { MOVIES, mergeSettings, normalizeMovie, type Movie, type Settings } from "./movies";
import { proxyPublicMovieMedia } from "./media-links";

let catalogCache: { data: { titles: Movie[]; settings: Settings }; expiresAt: number } | null = null;

function makeClient() {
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
    const sb = makeClient();
    const [titlesRes, s] = await Promise.all([
      sb.from("titles")
        .select("slug,data")
        .eq("hidden", false)
        .or("data->>is_watch.is.null,data->>is_watch.neq.true")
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

export const getMovieBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug ?? "") }))
  .handler(async ({ data }): Promise<Movie | null> => {
    if (!data.slug) return null;
    try {
      const sb = makeClient();
      const { data: row, error } = await sb.from("titles").select("slug,data").eq("slug", data.slug).eq("hidden", false).maybeSingle();
      if (error || !row) return null;
      return proxyPublicMovieMedia(normalizeMovie(row.data, row.slug), row.slug);
    } catch {
      return null;
    }
  });

export const getLatestPage = createServerFn({ method: "GET" })
  .inputValidator((d: { page?: number; pageSize?: number }) => ({
    page: Math.max(1, Number(d?.page ?? 1)),
    pageSize: Math.max(1, Math.min(50, Number(d?.pageSize ?? 10))),
  }))
  .handler(async ({ data }) => {
    const sb = makeClient();
    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;

    const [{ count, error: countErr }, { data: rows, error: rowsErr }] = await Promise.all([
      sb.from("titles").select("*", { count: "exact", head: true }).eq("hidden", false).or("data->>is_watch.is.null,data->>is_watch.neq.true"),
      sb.from("titles")
        .select("slug,data")
        .eq("hidden", false)
        .or("data->>is_watch.is.null,data->>is_watch.neq.true")
        .order("sort", { ascending: true })
        .order("created_at", { ascending: false })
        .order("slug", { ascending: true })
        .range(from, to),
    ]);
    if (countErr) throw countErr;
    if (rowsErr) throw rowsErr;

    const total = count ?? 0;
    return {
      items: (rows ?? []).map((row) =>
        proxyPublicMovieMedia(normalizeMovie(row.data, row.slug), row.slug)
      ),
      page: data.page,
      totalPages: Math.ceil(total / data.pageSize),
      totalCount: total,
    };
  });

type BrowseResult = { items: Movie[]; page: number; totalPages: number; totalCount: number };

export const getBrowsePage = createServerFn({ method: "GET" })
  .inputValidator((d: {
    page?: number; pageSize?: number; type?: string;
    genre?: string; year?: string; q?: string; ind?: string;
  }) => ({
    page: Math.max(1, Number(d?.page ?? 1)),
    pageSize: Math.max(1, Math.min(60, Number(d?.pageSize ?? 24))),
    type: d?.type ? String(d.type).trim() : undefined,
    genre: d?.genre ? String(d.genre).trim() : undefined,
    year: d?.year ? String(d.year).trim() : undefined,
    q: d?.q ? String(d.q).trim() : undefined,
    ind: d?.ind ? String(d.ind).trim() : undefined,
  }))
  .handler(async ({ data }): Promise<BrowseResult> => {
    const sb = makeClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query: any = sb.from("titles").select("slug,data", { count: "exact" }).eq("hidden", false).or("data->>is_watch.is.null,data->>is_watch.neq.true");

    if (data.type) query = query.ilike("data->>type", data.type);
    if (data.genre) query = query.contains("data->genres", JSON.stringify([data.genre]));
    if (data.year) query = query.eq("data->>y", data.year);

    if (data.ind) {
      const i = data.ind.replace(/[%,()*]/g, " ").trim();
      if (i) {
        const parts = [`data->>ind.ilike.${i}`, `data->>industry.ilike.${i}`];
        if (/k-?drama/i.test(i)) parts.push("data->>lang.ilike.%Korean%");
        query = query.or(parts.join(","));
      }
    }

        if (data.q) {
      const safe = data.q.replace(/[%,()*]/g, " ").replace(/\s+/g, " ").trim();
      const yearMatch = safe.match(/\b((?:19|20)\d{2})\b/);
      const yearPart = yearMatch ? yearMatch[1] : "";
      const textOnly = yearPart ? safe.replace(yearPart, "").replace(/\s+/g, " ").trim() : safe;
      const slugQ = (textOnly || safe).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

      if (yearPart && textOnly) {
        // Naam + Year dono diya ho (jaise: "Pushpa 2024")
        query = query.eq("data->>y", yearPart);
        query = query.or(
          `data->>t.ilike.%${textOnly}%,data->>title.ilike.%${textOnly}%,data->>cast.ilike.%${textOnly}%,slug.ilike.%${slugQ}%`
        );
      } else if (yearPart) {
        // Sirf Year diya ho (jaise: "2025")
        query = query.eq("data->>y", yearPart);
      } else if (safe) {
        // Normal Naam search
        query = query.or(
          `data->>t.ilike.%${safe}%,data->>title.ilike.%${safe}%,data->>cast.ilike.%${safe}%,slug.ilike.%${slugQ}%,data->>y.eq.${safe}`
        );
      }
    }

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;

    query = query
      .order("sort", { ascending: true })
      .order("created_at", { ascending: false })
      .order("slug", { ascending: true })
      .range(from, to);

    const res = await query;
    if (res.error) {
      console.error("Browse query error:", res.error);
      return { items: [], page: data.page, totalPages: 1, totalCount: 0 };
    }

    const total: number = res.count ?? 0;
    const rows: Array<{ slug: string; data: unknown }> = res.data ?? [];
    return {
      items: rows.map((row) =>
        proxyPublicMovieMedia(normalizeMovie(row.data as never, row.slug), row.slug)
      ),
      page: data.page,
      totalPages: Math.max(1, Math.ceil(total / data.pageSize)),
      totalCount: total,
    };
  });
