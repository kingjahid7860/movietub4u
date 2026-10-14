import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { MOVIES, mergeSettings, type Movie, type Settings } from "./movies";

// Public read of visible titles + site settings, used for SSR so Google sees real content.
export const getCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<{ titles: Movie[]; settings: Settings }> => {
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
    const [t, s] = await Promise.all([
      sb.from("titles").select("data").eq("hidden", false).order("sort", { ascending: true }).order("created_at", { ascending: false }),
      sb.from("site_settings").select("data").eq("id", 1).maybeSingle(),
    ]);
    if (t.error) throw t.error;
    return { titles: (t.data ?? []).map((r) => r.data as unknown as Movie), settings: mergeSettings(s.data?.data) };
  } catch (e) {
    console.error("catalog load failed", e);
    return { titles: MOVIES, settings: mergeSettings({}) };
  }
});
