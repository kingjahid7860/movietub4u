import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { mergeSettings, normalizeMovie, type Movie } from "@/lib/movies";
import type { Json } from "@/integrations/supabase/types";

export type Row = { slug: string; data: Movie; hidden: boolean; clicks: number; sort: number; created_at: string; updated_at: string };

export const titlesQ = queryOptions({
  queryKey: ["admin", "titles"],
  queryFn: () => fetchAllPages(async (from, to) => {
    const { data, error } = await supabase.from("titles").select("*")
      .order("sort").order("created_at", { ascending: false }).order("slug", { ascending: true })
      .range(from, to);
    if (error) throw error;
    return (data ?? []).map((row) => ({ ...row, data: normalizeMovie(row.data, row.slug) })) as unknown as Row[];
  }),
});
export const settingsQ = queryOptions({
  queryKey: ["admin", "settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("site_settings").select("data").eq("id", 1).maybeSingle();
    if (error) throw error;
    return mergeSettings(data?.data);
  },
});
export const requestsQ = queryOptions({
  queryKey: ["admin", "requests"],
  queryFn: async () => {
    const { data, error } = await supabase.from("requests").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    return data ?? [];
  },
});
export const keysQ = queryOptions({
  queryKey: ["admin", "keys"],
  queryFn: async () => {
    const { data, error } = await supabase.from("api_keys").select("*").order("created_at");
    if (error) throw error;
    return data ?? [];
  },
});

export const refresh = (qc: QueryClient) => Promise.all([qc.invalidateQueries({ queryKey: ["admin"] }), qc.invalidateQueries({ queryKey: ["catalog"] })]);

export async function saveSettings(s: unknown) {
  if (s === null || s === undefined) throw new Error("Settings data is required");
  const { error } = await supabase.from("site_settings").upsert({ id: 1, data: s as NonNullable<Json>, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function activeKey(provider: string) {
  const { data } = await supabase.from("api_keys").select("key").eq("provider", provider).eq("active", true).order("created_at").limit(1).maybeSingle();
  return data?.key ?? null;
}
