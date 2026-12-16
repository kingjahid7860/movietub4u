import { createFileRoute } from "@tanstack/react-router";

// Web Crypto API se SHA-256 Hash nikalne ka helper
async function sha256(text: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(text.trim());
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Key verify karne ka function
async function verifyBotKey(request: Request): Promise<boolean> {
  const authHeader = request.headers.get("x-api-key") || request.headers.get("authorization")?.replace(/^bearer\s+/i, "");
  if (!authHeader || !authHeader.trim()) return false;

  const keyHash = await sha256(authHeader.trim());
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("api_keys")
    .select("id")
    .eq("provider", "bot")
    .eq("active", true)
    .eq("key", keyHash)
    .maybeSingle();

  return !error && !!data;
}

// Single movie data patcher (Non-destructive: sirf target fields update karega)
function patchMovieData(
  data: Record<string, unknown>,
  u: { season?: number; episode?: number; watch_url?: string; download_url?: string }
): boolean {
  // Agar Series ya Anime ka specific episode hai
  if (u.season !== undefined && u.episode !== undefined && Array.isArray(data["episodes"])) {
    const ep = (data["episodes"] as Array<Record<string, unknown>>).find(
      (x) => Number(x["s"]) === Number(u.season) && Number(x["e"]) === Number(u.episode)
    );
    if (!ep) return false;
    if (u.watch_url) ep["watchUrl"] = u.watch_url.trim();
    if (u.download_url) ep["url"] = u.download_url.trim();
    return true;
  }

  // Agar Movie hai (links array update)
  let links = (Array.isArray(data["links"]) ? data["links"] : []) as Array<Record<string, unknown>>;
  if (links.length === 0) {
    links = [{ label: "Server 1", url: u.download_url?.trim() || "", watchUrl: u.watch_url?.trim() || "", quality: "1080p" }];
    data["links"] = links;
    return true;
  }

  const primary = links[0];
  if (primary) {
    if (u.watch_url) primary["watchUrl"] = u.watch_url.trim();
    if (u.download_url) primary["url"] = u.download_url.trim();
  }
  return true;
}

export const Route = createFileRoute("/api/public/bot")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      // 1. GET: Missing watch links ki list lene ke liye
      GET: async ({ request }: { request: Request }) => {
        const isAuthorized = await verifyBotKey(request);
        if (!isAuthorized) {
          return new Response(JSON.stringify({ error: "Unauthorized: Invalid or revoked X-API-Key" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const url = new URL(request.url);
        const page = Math.max(1, Number(url.searchParams.get("page") || 1));
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 25)));
        const typeFilter = url.searchParams.get("type") || "all";

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const from = (page - 1) * limit;
        const to = from + limit - 1;

        let query = supabaseAdmin
          .from("titles")
          .select("slug, data")
          .eq("hidden", false)
          .order("sort", { ascending: true })
          .order("created_at", { ascending: false })
          .range(from, to);

        if (typeFilter !== "all") {
          query = query.ilike("data->>type", typeFilter);
        }

        const { data: rows, error } = await query;
        if (error || !rows) {
          return new Response(JSON.stringify({ error: error?.message || "Failed to fetch" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        const missingItems: Array<Record<string, unknown>> = [];

        for (const row of rows) {
          const d = (row.data || {}) as Record<string, unknown>;
          const title = String(d["t"] || row.slug);
          const type = String(d["type"] || "Movie");
          const episodes = Array.isArray(d["episodes"]) ? (d["episodes"] as Array<Record<string, unknown>>) : [];
          const links = Array.isArray(d["links"]) ? (d["links"] as Array<Record<string, unknown>>) : [];

          if (episodes.length > 0) {
            for (const ep of episodes) {
              const watch = typeof ep["watchUrl"] === "string" ? ep["watchUrl"].trim() : "";
              if (!watch) {
                missingItems.push({
                  slug: row.slug,
                  title,
                  type,
                  season: Number(ep["s"] || 1),
                  episode: Number(ep["e"] || 1),
                  episode_title: String(ep["title"] || `Episode ${ep["e"] || 1}`),
                  download_url: String(ep["url"] || ""),
                });
              }
            }
          } else {
            const firstLink = links[0];
            const watch = firstLink && typeof firstLink["watchUrl"] === "string" ? firstLink["watchUrl"].trim() : "";
            if (!watch) {
              missingItems.push({
                slug: row.slug,
                title,
                type,
                download_url: String(firstLink?.["url"] || d["dl"] || ""),
              });
            }
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            page,
            limit,
            count: missingItems.length,
            items: missingItems,
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      },

      // 2. POST: Single ya Batch Links update karne ke liye
      POST: async ({ request }: { request: Request }) => {
        const isAuthorized = await verifyBotKey(request);
        if (!isAuthorized) {
          return new Response(JSON.stringify({ error: "Unauthorized: Invalid or revoked X-API-Key" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        let body: Record<string, unknown>;
        try {
          body = await request.json();
        } catch {
          return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        // Batch updates ya single update ko ek array me treat karte hain
        type UpdateItem = { slug: string; season?: number; episode?: number; watch_url?: string; download_url?: string };
        let updates: UpdateItem[] = [];

        if (Array.isArray(body["updates"])) {
          updates = body["updates"] as UpdateItem[];
        } else if (typeof body["slug"] === "string") {
          updates = [
            {
              slug: String(body["slug"]),
              season: body["season"] !== undefined ? Number(body["season"]) : undefined,
              episode: body["episode"] !== undefined ? Number(body["episode"]) : undefined,
              watch_url: typeof body["watch_url"] === "string" ? body["watch_url"] : undefined,
              download_url: typeof body["download_url"] === "string" ? body["download_url"] : undefined,
            },
          ];
        }

        if (updates.length === 0) {
          return new Response(JSON.stringify({ error: "No valid updates provided" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Slug ke hisaab se group karte hain taaki ek hi movie ke 10 episodes ek saath update hon
        const bySlug = new Map<string, UpdateItem[]>();
        for (const u of updates) {
          if (!u.slug) continue;
          const list = bySlug.get(u.slug) || [];
          list.push(u);
          bySlug.set(u.slug, list);
        }

        let updatedCount = 0;
        const failedSlugs: string[] = [];

        for (const [slug, itemUpdates] of bySlug.entries()) {
          const { data: row, error } = await supabaseAdmin.from("titles").select("data").eq("slug", slug).maybeSingle();
          if (error || !row || !row.data) {
            failedSlugs.push(slug);
            continue;
          }

          const movieData = row.data as Record<string, unknown>;
          let changed = false;

          for (const u of itemUpdates) {
            const ok = patchMovieData(movieData, u);
            if (ok) {
              changed = true;
              updatedCount++;
            }
          }

          if (changed) {
            await supabaseAdmin
              .from("titles")
              .update({ data: movieData, updated_at: new Date().toISOString() })
              .eq("slug", slug);
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            updated_items: updatedCount,
            failed_slugs: failedSlugs,
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      },
    },
  },
});
