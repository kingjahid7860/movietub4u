import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type WatchEpisode = {
  s: number;
  e: number;
  title?: string;
  streamUrl: string;
  thumbnail?: string;
  duration?: string;
};

export type WatchTitle = {
  id: string;
  title: string;
  slug: string;
  poster: string;
  category: "Movie" | "Web Series" | "Anime";
  language?: string;
  badge?: "4K" | "HD" | "TRENDING" | "NEW";
  trailerUrl?: string;
  streamUrl?: string;
  downloadSlug?: string;
  episodes?: WatchEpisode[];
  heroMode: "auto" | "pinned";
  pinned: boolean;
  rowPlacement: "Popular Releases" | "Trending Trailers" | "None";
  views: number;
  hidden: boolean;
  createdAt: string;
};

// Universal episode normalizer handles s/season/seasonNumber, e/episode, url/streamUrl, still_path/img/thumbnail
export function normalizeWatchEpisode(ep: any, index: number): WatchEpisode {
  const s = Number(ep?.s ?? ep?.season ?? ep?.seasonNumber ?? 1) || 1;
  const e = Number(ep?.e ?? ep?.episode ?? ep?.episodeNumber ?? index + 1) || (index + 1);
  const streamUrl = String(ep?.streamUrl ?? ep?.url ?? ep?.link ?? ep?.streamLink ?? "").trim();
  const title = String(ep?.title ?? ep?.episodeTitle ?? ep?.name ?? `Episode ${e}`).trim();
  const thumbnail = String(ep?.thumbnail ?? ep?.poster ?? ep?.img ?? ep?.image ?? ep?.still_path ?? "").trim();
  const duration = String(ep?.duration ?? ep?.runtime ?? ep?.dur ?? "").trim();

  return { s, e, title, streamUrl, thumbnail, duration };
}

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

// 1. OTT Watch Home Feed (Max 5 Hero slides, Max 10 items per row)
export const getWatchHome = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sb = makeClient();
    const { data: rows, error } = await sb
      .from("titles")
      .select("slug,data")
      .eq("hidden", false)
      .eq("data->>is_watch", "true")
      .limit(60);

    if (error || !rows) return { hero: [], popular: [], trending: [] };

    const items: WatchTitle[] = rows.map((r: any) => ({
      id: r.slug,
      slug: r.slug,
      title: r.data?.title || r.data?.t || "Untitled",
      poster: r.data?.poster || r.data?.p || "",
      category: r.data?.category || r.data?.type || "Movie",
      language: r.data?.language || r.data?.lang || "",
      badge: r.data?.badge || "HD",
      trailerUrl: r.data?.trailerUrl || r.data?.trailer || "",
      streamUrl: r.data?.streamUrl || r.data?.watchUrl || "",
      downloadSlug: r.data?.download_slug || r.data?.downloadSlug || "",
      episodes: Array.isArray(r.data?.episodes)
        ? r.data.episodes.map((ep: any, idx: number) => normalizeWatchEpisode(ep, idx))
        : [],
      heroMode: r.data?.heroMode || (r.data?.pinned ? "pinned" : "auto"),
      pinned: Boolean(r.data?.pinned),
      rowPlacement: r.data?.rowPlacement || "Popular Releases",
      views: Number(r.data?.views || 0),
      hidden: Boolean(r.data?.hidden),
      createdAt: r.data?.createdAt || new Date().toISOString(),
    }));

    // Hero: Pinned first, then highest views, capped strictly at max 5
    const hero = [...items]
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.views - a.views)
      .slice(0, 5);

    // Row 1: Popular Releases (Max 10 items)
    const popular = items
      .filter((x) => x.rowPlacement === "Popular Releases" || (!x.rowPlacement && x.views >= 0))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    // Row 2: Trending Trailers (Max 10 items with trailers)
    const trending = items
      .filter((x) => x.rowPlacement === "Trending Trailers" || Boolean(x.trailerUrl))
      .slice(0, 10);

    return { hero, popular, trending };
  } catch (err) {
    console.error("Watch home load failed:", err);
    return { hero: [], popular: [], trending: [] };
  }
});

// 2. Isolated Watch-only Search (Strict limit of 10 items)
export const searchWatchTitles = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string }) => ({ q: String(d.q || "").trim() }))
  .handler(async ({ data }) => {
    if (!data.q) return [];
    try {
      const sb = makeClient();
      const safe = data.q.replace(/[%,()*]/g, " ").trim();
      const { data: rows } = await sb
        .from("titles")
        .select("slug,data")
        .eq("hidden", false)
        .eq("data->>is_watch", "true")
        .or(`data->>title.ilike.%${safe}%,data->>t.ilike.%${safe}%,slug.ilike.%${safe}%`)
        .limit(10);

      return (rows || []).map((r: any) => ({
        id: r.slug,
        slug: r.slug,
        title: r.data?.title || r.data?.t || "Untitled",
        poster: r.data?.poster || r.data?.p || "",
        category: (r.data?.category || "Movie") as WatchTitle["category"],
        language: r.data?.language || r.data?.lang || "",
        badge: (r.data?.badge || "HD") as WatchTitle["badge"],
        streamUrl: r.data?.streamUrl || r.data?.watchUrl || "",
        downloadSlug: r.data?.download_slug || r.data?.downloadSlug || "",
        trailerUrl: r.data?.trailerUrl || r.data?.trailer || "",
        episodes: Array.isArray(r.data?.episodes)
          ? r.data.episodes.map((ep: any, idx: number) => normalizeWatchEpisode(ep, idx))
          : [],
      }));
    } catch {
      return [];
    }
  });

// 3. Exact Single Title by Slug (Never misses any of the 750+ titles)
export const getWatchTitleBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug || "").trim() }))
  .handler(async ({ data }): Promise<WatchTitle | null> => {
    if (!data.slug) return null;
    try {
      const sb = makeClient();
      const { data: row } = await sb
        .from("titles")
        .select("slug,data")
        .eq("slug", data.slug)
        .eq("hidden", false)
        .eq("data->>is_watch", "true")
        .maybeSingle();

      if (!row) return null;
      return {
        id: row.slug,
        slug: row.slug,
        title: row.data?.title || row.data?.t || "Untitled",
        poster: row.data?.poster || row.data?.p || "",
        category: (row.data?.category || row.data?.type || "Movie") as WatchTitle["category"],
        language: row.data?.language || row.data?.lang || "",
        badge: (row.data?.badge || "HD") as WatchTitle["badge"],
        trailerUrl: row.data?.trailerUrl || row.data?.trailer || "",
        streamUrl: row.data?.streamUrl || row.data?.watchUrl || "",
        downloadSlug: row.data?.download_slug || row.data?.downloadSlug || "",
        episodes: Array.isArray(row.data?.episodes)
          ? row.data.episodes.map((ep: any, idx: number) => normalizeWatchEpisode(ep, idx))
          : [],
        heroMode: (row.data?.heroMode || "auto") as WatchTitle["heroMode"],
        pinned: Boolean(row.data?.pinned),
        rowPlacement: (row.data?.rowPlacement || "Popular Releases") as WatchTitle["rowPlacement"],
        views: Number(row.data?.views || 0),
        hidden: Boolean(row.data?.hidden),
        createdAt: row.data?.createdAt || new Date().toISOString(),
      };
    } catch {
      return null;
    }
  });

// 4. Increment Watch View count
export const incrementWatchView = createServerFn({ method: "POST" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug || "") }))
  .handler(async ({ data }) => {
    if (!data.slug) return { ok: false };
    try {
      const sb = makeClient();
      const { data: row } = await sb
        .from("titles")
        .select("data")
        .eq("slug", data.slug)
        .maybeSingle();

      if (row && row.data) {
        const cur = Number(row.data.views || 0) + 1;
        await sb
          .from("titles")
          .update({ data: { ...row.data, views: cur } })
          .eq("slug", data.slug);
      }
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });
