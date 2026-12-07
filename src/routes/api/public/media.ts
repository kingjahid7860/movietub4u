import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Movie } from "@/lib/movies";
import { isAllowedPrivateMediaPath, movieReferencesPrivateMedia } from "@/lib/media-links";

const MediaQuery = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,120}$/i),
  path: z.string().min(1).max(512),
});

const PREVIEW_TTL_SECONDS = 60 * 15;

export const Route = createFileRoute("/api/public/media")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestUrl = new URL(request.url);
        const parsed = MediaQuery.safeParse({
          slug: requestUrl.searchParams.get("slug"),
          path: requestUrl.searchParams.get("path"),
        });
        if (!parsed.success || !isAllowedPrivateMediaPath(parsed.data.path)) {
          return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        }

        const supabaseUrl = process.env["SUPABASE_URL"];
        const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!supabaseUrl || !publishableKey) {
          return new Response("Unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
        }

        const publicClient = createClient<Database>(supabaseUrl, publishableKey, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          global: {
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

        const { data: title, error } = await publicClient.from("titles")
          .select("data")
          .eq("slug", parsed.data.slug)
          .eq("hidden", false)
          .maybeSingle();
        if (error || !title || !movieReferencesPrivateMedia(title.data as unknown as Movie, parsed.data.path)) {
          return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: signed, error: signingError } = await supabaseAdmin.storage
          .from("media")
          .createSignedUrl(parsed.data.path, PREVIEW_TTL_SECONDS);
        if (signingError || !signed?.signedUrl) {
          return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        }

        return new Response(null, {
          status: 302,
          headers: {
            Location: signed.signedUrl,
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});