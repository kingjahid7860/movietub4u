import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiText } from "./ai.server";

const ChatIn = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) })).min(1).max(20),
  catalog: z.string().max(20000),
  images: z.array(z.string().max(1_500_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)).max(4).optional(),
});

// Visitor chat is disabled; no public request can spend AI credits or alter prompts.
export const askM4U = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ChatIn.parse(d))
  .handler(async () => ({ text: "AI chat is currently unavailable." }));

const AgentIn = z.object({
  note: z.string().min(2).max(2000),
  type: z.enum(["Movie", "Series", "Anime"]),
  images: z.array(z.string().url()).max(6),
});

const schema = {
  type: "object", additionalProperties: false,
  required: ["t", "y", "genres", "lang", "dur", "cast", "director", "rating", "ott", "release", "desc", "audio", "quality", "seasons"],
  properties: {
    t: { type: "string" }, y: { type: "integer" }, genres: { type: "array", items: { type: "string" } },
    lang: { type: "string" }, dur: { type: "string" }, cast: { type: "string" }, director: { type: "string" },
    rating: { type: "number" }, ott: { type: "string" }, release: { type: "string" }, desc: { type: "string" },
    audio: { type: "string", enum: ["Hindi Dubbed", "Dual Audio", "Subbed", ""] }, quality: { type: "string" }, seasons: { type: "string" },
  },
};

// Admin-only: drafts a full title entry from a short note + photos.
export const agentDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => AgentIn.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Sirf admin use kar sakta hai");
    const content: Record<string, unknown>[] = [
      { type: "input_text", text: `Type: ${data.type}\nAdmin note: ${data.note}\nIdentify the title (use the photos too) and fill every field with accurate real info.` },
      ...data.images.map((u) => ({ type: "input_image", image_url: u })),
    ];
    const raw = await aiText({
      instructions: `You fill movie/series/anime entries for the website movietub4u. Use real facts you know. Fields: t=title, y=release year, genres from [Action, Comedy, Drama, Thriller, Horror, Romance, Sci-Fi, Crime, Mystery, Family, Fantasy, Anime, Adventure], lang=original language, dur like "2h 10m" or "12 Episodes", cast=comma list of top actors/voice actors, director, rating=IMDb-style 0-10, ott=official platform (Netflix, Prime Video, Crunchyroll, JioHotstar...), release like "14 Feb 2026", desc=2-3 sentence engaging English synopsis without spoilers, audio guess from the note ("" if unknown), quality like "1080p" or "4K" from the note else "HD", seasons like "Season 2" or "".`,
      input: [{ role: "user", content }],
      schema: { name: "title_entry", schema },
    });
    return JSON.parse(raw) as {
      t: string; y: number; genres: string[]; lang: string; dur: string; cast: string; director: string; rating: number;
      ott: string; release: string; desc: string; audio: string; quality: string; seasons: string;
    };
  });
