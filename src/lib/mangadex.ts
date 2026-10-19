import type { Movie } from "./movies";

// Browser-side MangaDex helpers for the admin panel (free public API, no key needed).
const API = "https://api.mangadex.org";

export type MdHit = { id: string; title: string; year: string; poster?: string | undefined; overview: string };

type MdRel = { type: string; attributes?: { fileName?: string; name?: string } };
type MdManga = {
  id: string;
  attributes: {
    title: Record<string, string>; altTitles?: Record<string, string>[]; description?: Record<string, string>;
    year?: number | null; status?: string; originalLanguage?: string; contentRating?: string;
    tags?: { attributes: { name: Record<string, string>; group: string } }[];
  };
  relationships: MdRel[];
};

const pickTitle = (a: MdManga["attributes"]) =>
  a.title["en"] ?? a.altTitles?.find((t) => t["en"])?.["en"] ?? Object.values(a.title)[0] ?? "Untitled";
const cover = (m: MdManga, size: "256" | "512") => {
  const f = m.relationships.find((r) => r.type === "cover_art")?.attributes?.fileName;
  return f ? `https://uploads.mangadex.org/covers/${m.id}/${f}.${size}.jpg` : undefined;
};

export async function mdSearch(q: string): Promise<MdHit[]> {
  const u = new URL(`${API}/manga`);
  u.searchParams.set("title", q);
  u.searchParams.set("limit", "8");
  u.searchParams.append("includes[]", "cover_art");
  ["safe", "suggestive"].forEach((c) => u.searchParams.append("contentRating[]", c));
  const r = await fetch(u, { headers: { "User-Agent": "movietub4u/1.0" } });
  if (!r.ok) throw new Error(`MangaDex error ${r.status}`);
  const d = (await r.json()) as { data: MdManga[] };
  return d.data.map((m) => ({
    id: m.id, title: pickTitle(m.attributes), year: m.attributes.year ? String(m.attributes.year) : "",
    poster: cover(m, "256"), overview: m.attributes.description?.["en"] ?? "",
  }));
}

const LANG: Record<string, string> = { ja: "Japanese", ko: "Korean", zh: "Chinese", "zh-hk": "Chinese", en: "English" };

export async function mdDetails(id: string): Promise<Partial<Movie>> {
  const r = await fetch(`${API}/manga/${id}?includes[]=cover_art&includes[]=author`, { headers: { "User-Agent": "movietub4u/1.0" } });
  if (!r.ok) throw new Error(`MangaDex error ${r.status}`);
  const m = ((await r.json()) as { data: MdManga }).data;
  const a = m.attributes;
  const genres = (a.tags ?? []).filter((t) => t.attributes.group === "genre").map((t) => t.attributes.name["en"] ?? "").filter(Boolean).slice(0, 3);
  const author = m.relationships.filter((x) => x.type === "author").map((x) => x.attributes?.name).filter(Boolean).slice(0, 2).join(", ");
  const desc = (a.description?.["en"] ?? "").split("\n---")[0]!.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
  const poster = cover(m, "512");
  return {
    t: pickTitle(a), y: a.year ?? new Date().getFullYear(), type: "Anime", genres,
    lang: LANG[a.originalLanguage ?? ""] ?? (a.originalLanguage ?? "").toUpperCase(),
    director: author || "—", desc, ...(poster ? { poster } : {}),
    release: a.year ? String(a.year) : "", ott: "MangaDex",
  };
}
