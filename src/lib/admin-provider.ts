import { supabase } from "@/integrations/supabase/client";
import type { Movie } from "@/lib/movies";
import type { AdminHit } from "@/lib/admin-title-search";
import type { TmdbSeason } from "@/lib/tmdb";

export type AdminProviderRequest =
  | { action: "search"; query: string; knownTitles: string[] }
  | { action: "details"; id: number; media: "movie" | "tv" }
  | { action: "seasons"; id: number }
  | { action: "episodes"; id: number; season: number }
  | { action: "rating"; imdb: string }
  | { action: "find-tmdb"; title: string; year: number; type: Movie["type"]; tmdb?: number };

type SearchReply = { hits: AdminHit[]; correction: string; errors: string[] };
type ProviderReply<T> = { data?: T; error?: string };

export async function requestAdminProvider<T>(request: AdminProviderRequest, signal?: AbortSignal): Promise<T> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.access_token) throw new Error("Sign in karke phir try karein");

  const response = await fetch("/api/admin/providers", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(request),
    ...(signal ? { signal } : {}),
  });
  const body = await response.json().catch(() => ({})) as ProviderReply<T>;
  if (!response.ok) throw new Error(body.error || "Provider request fail");
  return body.data as T;
}

export type AdminProviderSearchReply = SearchReply;