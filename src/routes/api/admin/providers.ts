import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { searchAdminTitles, type AdminHit } from "@/lib/admin-title-search";
import { mdSearch } from "@/lib/mangadex";
import { omdbRating, tmdbDetails, tmdbSearch, tmdbSeasonEpisodes, tmdbSeasons, type TmdbHit } from "@/lib/tmdb";
import type { Movie } from "@/lib/movies";

const ImdbId = z.string().regex(/^tt\d{7,10}$/i);
const ProviderRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("search"), query: z.string().trim().min(2).max(200), knownTitles: z.array(z.string().max(200)).max(50000).default([]) }),
  z.object({ action: z.literal("details"), id: z.number().int().positive(), media: z.enum(["movie", "tv"]) }),
  z.object({ action: z.literal("seasons"), id: z.number().int().positive() }),
  z.object({ action: z.literal("episodes"), id: z.number().int().positive(), season: z.number().int().min(1).max(100) }),
  z.object({ action: z.literal("rating"), imdb: ImdbId }),
  z.object({ action: z.literal("find-tmdb"), title: z.string().trim().min(1).max(200), year: z.number().int().min(1888).max(2200), type: z.enum(["Movie", "Series", "Anime"]), tmdb: z.number().int().positive().optional() }),
]);

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

const safeProviderMessage = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";
  if (/^(TMDB|IMDb|MangaDex) (key galat hai|error \d+)$/i.test(message)) return message;
  if (/^(TMDB|IMDb|OMDb) key OFF hai$/i.test(message)) return message;
  return "Provider request fail — dobara try karein";
};

export const Route = createFileRoute("/api/admin/providers")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
        if (!token || token.split(".").length !== 3) return json({ error: "Sign in required" }, 401);

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ error: "Invalid request" }, 400);
        }
        const parsed = ProviderRequest.safeParse(body);
        if (!parsed.success) return json({ error: "Invalid request" }, 400);

        const supabaseUrl = process.env["SUPABASE_URL"];
        const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!supabaseUrl || !publishableKey) return json({ error: "Service unavailable" }, 503);

        const userClient = createClient<Database>(supabaseUrl, publishableKey, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          global: {
            headers: { Authorization: `Bearer ${token}` },
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              if (publishableKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${publishableKey}`) {
                headers.delete("Authorization");
              }
              headers.set("apikey", publishableKey);
              return fetch(input, { ...init, headers });
            },
          },
        });
        const { data: userData, error: userError } = await userClient.auth.getUser(token);
        if (userError || !userData.user) return json({ error: "Sign in required" }, 401);
        const { data: staff, error: staffError } = await userClient.rpc("is_staff", { _user_id: userData.user.id });
        if (staffError || !staff) return json({ error: "Not allowed" }, 403);

       try {
          const getKey = async (provider: string) => {
            if (process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
              try {
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const { data } = await supabaseAdmin.from("api_keys").select("key")
                  .eq("provider", provider).eq("active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
                if (data?.key) return data.key;
              } catch {
                // Agar service role key na ho toh userClient use karein
              }
            }
            const { data, error } = await userClient.from("api_keys").select("key")
              .eq("provider", provider).eq("active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
            if (error) throw new Error("Provider key unavailable");
            return data?.key ?? null;
          };
          const requireKey = async (provider: "tmdb" | "imdb" | "omdb") => {
            const key = await getKey(provider);
            if (!key) throw new Error(`${provider.toUpperCase()} key OFF hai`);
            return key;
          };
          const input = parsed.data;

          if (input.action === "search") {
            const [tmdb, imdb] = await Promise.all([getKey("tmdb"), getKey("imdb")]);
            let hits: AdminHit[] = [];
            let correction = "";
            const errors = await searchAdminTitles(input.query, { tmdb, imdb }, input.knownTitles, request.signal,
              (results) => { hits = results; }, (title) => { correction = title; }, mdSearch);
            return json({ data: { hits, correction, errors: (errors ?? []).map(safeProviderMessage) } });
          }
          if (input.action === "details") {
            const key = await requireKey("tmdb");
            return json({ data: await tmdbDetails({ id: input.id, media: input.media }, key) });
          }
          if (input.action === "seasons") {
            const key = await requireKey("tmdb");
            return json({ data: await tmdbSeasons(input.id, key, request.signal) });
          }
          if (input.action === "episodes") {
            const key = await requireKey("tmdb");
            return json({ data: await tmdbSeasonEpisodes(input.id, input.season, key, request.signal) });
          }
          if (input.action === "rating") {
            const key = await requireKey("omdb");
            return json({ data: await omdbRating(input.imdb, key) });
          }

          const key = await requireKey("tmdb");
          const preferred: TmdbHit["media"] = input.type === "Movie" ? "movie" : "tv";
          if (input.tmdb) {
            for (const media of [preferred, preferred === "movie" ? "tv" : "movie"] as const) {
              try {
                const found = await tmdbDetails({ id: input.tmdb, media }, key);
                if (found.t) return json({ data: found });
              } catch {
                // Try the alternate media type for older or mismatched IDs.
              }
            }
          }
          const hits = await tmdbSearch(input.title, key, request.signal);
          const hit = hits.find((item) => item.year === String(input.year)) ?? hits[0];
          return json({ data: hit ? await tmdbDetails(hit, key) : null });
        } catch (error) {
          return json({ error: safeProviderMessage(error) }, 502);
        }
      },
    },
  },
});
