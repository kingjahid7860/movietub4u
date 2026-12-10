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
        const { data: image, error: downloadError } = await supabaseAdmin.storage
          .from("media")
          .download(parsed.data.path);
        if (downloadError || !image) {
          return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        }

        const contentType = /^image\/[a-z0-9.+-]+$/i.test(image.type) ? image.type : "application/octet-stream";
        return new Response(image, {
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'",
          },
        });
      },
    },
  },
});
