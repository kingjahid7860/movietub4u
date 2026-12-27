// Sample catalog. "dl" is only for an official/legal download link (e.g. the official app).
export type Movie = {
  slug: string; t: string; y: number; type: "Movie" | "Series" | "Anime"; genres: string[]; lang: string;
  dur: string; cast: string; director: string; rating: number; ott: string; release: string;
  desc: string; c: [string, string]; watch: [string, string][]; dl?: string; trending?: boolean; featured?: boolean;
  audio?: "Hindi Dubbed" | "Dual Audio" | "Subbed"; quality?: string; seasons?: string; upcoming?: boolean;
  poster?: string; backdrop?: string; trailer?: string; tmdb?: number; imdb?: string; season?: number;
  links?: DlLink[]; episodes?: Episode[]; shots?: string[]; industry?: Industry;
};
export const INDUSTRIES = ["Bollywood", "Hollywood", "South", "K-Drama"] as const;
export type Industry = (typeof INDUSTRIES)[number];
// Saved industry wins; otherwise guess from language.
export function industryOf(m: Pick<Movie, "industry" | "lang" | "type">): Industry | undefined {
  if (m.industry) return m.industry;
  if (m.type === "Anime") return undefined;
  const l = m.lang.toLowerCase();
  if (l.includes("korean")) return "K-Drama";
  if (/tamil|telugu|malayalam|kannada/.test(l)) return "South";
  if (l.startsWith("english")) return "Hollywood";
  if (l.startsWith("hindi")) return "Bollywood";
  return undefined;
}
// Official/legal links only (own app, OTT pages). Empty URLs are never shown.
export type DlLink = { label: string; url: string; watchUrl?: string; quality?: string };
export type Episode = { s: number; e: number; title: string; url?: string; watchUrl?: string; audio?: string; img?: string; date?: string; dur?: string };
export const isHttpLink = (url?: string): url is string =>
  typeof url === "string" && /^https?:\/\/\S+$/i.test(url.trim());
export const visibleLinks = (m: Pick<Movie, "dl" | "links">): DlLink[] => [
  ...(isHttpLink(m.dl) ? [{ label: "Download Now", url: m.dl.trim() }] : []),
  ...(m.links ?? [])
    .filter((l) => isHttpLink(l.url) || isHttpLink(l.watchUrl))
    .map((l) => ({ ...l, url: l.url.trim(), ...(l.watchUrl ? { watchUrl: l.watchUrl.trim() } : {}) })),
];

const yt = "https://www.youtube.com";
export const MOVIES: Movie[] = [
  { slug: "midnight-harbor-2026", t: "Midnight Harbor", y: 2026, type: "Movie", genres: ["Action", "Crime"], lang: "Hindi", dur: "2h 38m", cast: "Arjun Mehra, Kavya Rao, Vikram Sethi", director: "Rohan Kapoor", rating: 8.1, ott: "Netflix", release: "14 Feb 2026", desc: "A smuggler who inherits his father's port empire is pulled into a war of revenge, loyalty and power along the Mumbai docks.", c: ["#8a1020", "#16090c"], watch: [["Official Trailer", yt]], featured: true, trending: true },
  { slug: "paper-kingdoms-s01", t: "Paper Kingdoms", y: 2026, type: "Series", genres: ["Drama"], lang: "Hindi", dur: "8 Episodes", cast: "Neha Iyer, Samar Khanna", director: "Ishita Bose", rating: 7.8, ott: "Prime Video", release: "2 Jan 2026", desc: "Two rival families fight for control of a dying newspaper empire while a young reporter digs up their secrets.", c: ["#0f4c7a", "#0a1622"], watch: [["Official Trailer", yt]], featured: true, trending: true },
  { slug: "bhairavi-devi-2026", t: "Bhairavi Devi", y: 2026, type: "Movie", genres: ["Horror", "Mystery"], lang: "Telugu", dur: "2h 05m", cast: "Lakshmi Varma, Karthik Reddy", director: "Sai Prasad", rating: 7.2, ott: "JioHotstar", release: "28 Mar 2026", desc: "An ancient temple in a remote village awakens something that was never meant to be disturbed.", c: ["#5b1a7a", "#12081a"], watch: [["Official Trailer", yt]], trending: true },
  { slug: "the-last-station-2025", t: "The Last Station", y: 2025, type: "Movie", genres: ["Sci-Fi", "Drama"], lang: "English", dur: "1h 54m", cast: "Maya Chen, Daniel Okoro", director: "Lena Fischer", rating: 7.6, ott: "Prime Video", release: "19 Nov 2025", desc: "The final crew on a failing space outpost has one shuttle left and must decide who goes home.", c: ["#1c6b5a", "#071a16"], watch: [["Official Trailer", yt]], featured: true },
  { slug: "eyes-s01", t: "Eyes", y: 2026, type: "Series", genres: ["Thriller", "Crime"], lang: "Hindi", dur: "6 Episodes", cast: "Rahul Bhatia, Sana Mirza", director: "Kunal Sen", rating: 8.4, ott: "Netflix", release: "6 Mar 2026", desc: "A city-wide camera network records a murder nobody reported, and one analyst refuses to look away.", c: ["#8a5a00", "#1d1303"], watch: [["Official Trailer", yt]], trending: true },
  { slug: "meri-girlfriend-da-viyaah-2026", t: "Meri Girlfriend Da Viyaah", y: 2026, type: "Movie", genres: ["Comedy", "Romance"], lang: "Punjabi", dur: "2h 10m", cast: "Gurpreet Sandhu, Simran Kaur", director: "Jassi Gill", rating: 6.9, ott: "Chaupal", release: "11 Apr 2026", desc: "A wedding planner has three days to organise the wedding of the one person she never got over.", c: ["#b5451b", "#250e06"], watch: [["Official Trailer", yt]] },
  { slug: "kaal-chakra-2025", t: "Kaal Chakra", y: 2025, type: "Movie", genres: ["Action", "Thriller"], lang: "Tamil", dur: "2h 44m", cast: "Surya Prakash, Anjali Menon", director: "Vetri Maaran", rating: 8.3, ott: "Sun NXT", release: "31 Oct 2025", desc: "A retired cop is dragged back for one last case that loops him through the worst night of his life.", c: ["#6b2a0f", "#170a05"], watch: [["Official Trailer", yt]], trending: true },
  { slug: "monsoon-letters-2025", t: "Monsoon Letters", y: 2025, type: "Movie", genres: ["Romance", "Drama"], lang: "Malayalam", dur: "2h 12m", cast: "Nivin Thomas, Aditi Nair", director: "Anjali Das", rating: 7.9, ott: "JioHotstar", release: "8 Aug 2025", desc: "Letters found in a flooded Kerala post office reunite two strangers across thirty years.", c: ["#21507a", "#0a1520"], watch: [["Official Trailer", yt]] },
  { slug: "ghost-protocol-unit-s02", t: "Unit Zero", y: 2026, type: "Series", genres: ["Action", "Thriller"], lang: "Hindi", dur: "10 Episodes", cast: "Aditya Roy, Mira Kapoor", director: "Neeraj Pande", rating: 7.5, ott: "SonyLIV", release: "20 Feb 2026", desc: "An off-books intelligence unit races to stop a cyber attack that could black out every Indian metro.", c: ["#29323d", "#0b0d10"], watch: [["Official Trailer", yt]], trending: true },
  { slug: "lallu-ki-dukaan-2026", t: "Lallu Ki Dukaan", y: 2026, type: "Movie", genres: ["Comedy", "Family"], lang: "Hindi", dur: "2h 01m", cast: "Pankaj Mishra, Ritu Sharma", director: "Amar Kaushik", rating: 7.1, ott: "ZEE5", release: "17 Jan 2026", desc: "A small-town shopkeeper accidentally becomes a viral star and has to keep the act going.", c: ["#7a6a12", "#1a1604"], watch: [["Official Trailer", yt]] },
  { slug: "red-sand-2025", t: "Red Sand", y: 2025, type: "Movie", genres: ["Action", "Drama"], lang: "Kannada", dur: "2h 36m", cast: "Yash Gowda, Rachana Shetty", director: "Prashanth Raj", rating: 7.7, ott: "Prime Video", release: "5 Dec 2025", desc: "A mine worker rises against the syndicate that buried his village under red dust.", c: ["#9a2f12", "#200a04"], watch: [["Official Trailer", yt]] },
  { slug: "quiet-house-s01", t: "The Quiet House", y: 2025, type: "Series", genres: ["Horror", "Mystery"], lang: "English", dur: "7 Episodes", cast: "Emma Hart, Lucas Reid", director: "Mara Quinn", rating: 7.4, ott: "Netflix", release: "24 Oct 2025", desc: "A family moves into a silent countryside home where every sound has a price.", c: ["#3a2a4a", "#0d0911"], watch: [["Official Trailer", yt]] },
  { slug: "solo-leveling", t: "Solo Leveling", y: 2024, type: "Anime", genres: ["Action", "Fantasy"], lang: "Japanese", dur: "25 Episodes", seasons: "2 Seasons", cast: "Taito Ban, Genta Nakamura", director: "Shunsuke Nakashige", rating: 8.3, ott: "Crunchyroll", release: "7 Jan 2024", desc: "The world's weakest hunter gains a mysterious power that lets him level up without limit.", c: ["#1d3a8a", "#070b1c"], watch: [["Official Trailer", yt]], audio: "Hindi Dubbed", quality: "1080p", trending: true, featured: true },
  { slug: "demon-slayer", t: "Demon Slayer", y: 2019, type: "Anime", genres: ["Action", "Fantasy"], lang: "Japanese", dur: "63 Episodes", seasons: "4 Seasons", cast: "Natsuki Hanae, Akari Kito", director: "Haruo Sotozaki", rating: 8.6, ott: "Crunchyroll", release: "6 Apr 2019", desc: "Tanjiro becomes a demon slayer to avenge his family and cure his sister Nezuko.", c: ["#7a1030", "#14060a"], watch: [["Official Trailer", yt]], audio: "Hindi Dubbed", quality: "1080p", trending: true },
  { slug: "jujutsu-kaisen", t: "Jujutsu Kaisen", y: 2020, type: "Anime", genres: ["Action", "Horror"], lang: "Japanese", dur: "47 Episodes", seasons: "2 Seasons", cast: "Junya Enoki, Yuichi Nakamura", director: "Sunghoo Park", rating: 8.5, ott: "Crunchyroll", release: "3 Oct 2020", desc: "A student swallows a cursed finger and joins a secret school of sorcerers.", c: ["#3a1a6b", "#0c0718"], watch: [["Official Trailer", yt]], audio: "Dual Audio", quality: "1080p", trending: true },
  { slug: "attack-on-titan", t: "Attack on Titan", y: 2013, type: "Anime", genres: ["Action", "Drama"], lang: "Japanese", dur: "94 Episodes", seasons: "4 Seasons", cast: "Yuki Kaji, Yui Ishikawa", director: "Tetsuro Araki", rating: 9.1, ott: "Netflix", release: "7 Apr 2013", desc: "Humanity lives behind walls to survive giant Titans, until the walls fall.", c: ["#5a3a1a", "#140c05"], watch: [["Official Trailer", yt]], audio: "Subbed", quality: "1080p" },
  { slug: "one-piece", t: "One Piece", y: 1999, type: "Anime", genres: ["Action", "Comedy"], lang: "Japanese", dur: "1100+ Episodes", seasons: "20+ Arcs", cast: "Mayumi Tanaka, Kazuya Nakai", director: "Eiichiro Oda", rating: 9.0, ott: "Netflix", release: "20 Oct 1999", desc: "Monkey D. Luffy sails the seas with his crew to find the legendary One Piece treasure.", c: ["#b5451b", "#200a04"], watch: [["Official Trailer", yt]], audio: "Hindi Dubbed", quality: "1080p" },
  { slug: "doraemon-movie-2026", t: "Doraemon: Nobita's Art World", y: 2026, type: "Anime", genres: ["Family", "Comedy"], lang: "Japanese", dur: "1h 50m", cast: "Wasabi Mizuta, Megumi Ohara", director: "Yukiyo Teramoto", rating: 7.3, ott: "JioHotstar", release: "Coming Soon", desc: "Nobita and Doraemon step inside a painting and discover a hidden kingdom.", c: ["#1a6b9a", "#06121c"], watch: [["Official Trailer", yt]], audio: "Hindi Dubbed", upcoming: true },
  { slug: "raakh-2026", t: "Raakh", y: 2026, type: "Movie", genres: ["Action", "Thriller"], lang: "Hindi", dur: "2h 30m", cast: "Ranveer Malhotra, Tara Joshi", director: "Kabir Anand", rating: 0, ott: "Theatres", release: "Coming Soon", desc: "A fire-fighter uncovers the arson ring that burned his city.", c: ["#8a3010", "#180804"], watch: [["Official Teaser", yt]], upcoming: true },
];

export const GENRES = ["Action", "Comedy", "Drama", "Thriller", "Horror", "Romance", "Sci-Fi", "Crime", "Mystery", "Family", "Fantasy"];
export const langsOf = (l: Movie[]) => [...new Set(l.map((m) => m.lang))];
export const yearsOf = (l: Movie[]) => [...new Set(l.map((m) => m.y))].sort((a, b) => b - a);
export const grad = (m: Movie) => `linear-gradient(160deg,${m.c?.[0] ?? "#1a1a24"} 0%,${m.c?.[1] ?? "#0d0d12"} 85%)`;
export const hasGenre = (m: Pick<Movie, "genres">, genre: string): boolean =>
  Array.isArray(m.genres) && m.genres.includes(genre);
export const similar = (m: Movie, list: Movie[], n = 6) =>
  list.filter((x) => x.slug !== m.slug)
    .map((x) => ({ x, s: (x.genres ?? []).filter((g) => (m.genres ?? []).includes(g)).length + (x.lang === m.lang ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, n).map((r) => r.x);
export const AUDIOS = ["Hindi Dubbed", "Dual Audio", "Subbed"] as const;
export const TELEGRAM_URL = "https://t.me/movietub4u";
export const trailerUrl = (m: Movie) => m.trailer || `https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.t} ${m.y} official trailer`)}`;

export type AdSlotCfg = { on: boolean; code: string };
export type CustomCode = { id: string; name: string; code: string; on: boolean };
export type FloatingButtonSettings = { label: string; enabled: boolean; bottom: number; desktopBottom: number; size: number };
export type VpnNoteSettings = { title: string; message: string; enabled: boolean };
export type DomainSwitcherSettings = { oldDomain: string; newDomain: string; enabled: boolean };

// Old single headCode is shown as the first entry so nothing is lost.
export const getCustomCodes = (seo: Settings["seo"]): CustomCode[] =>
  seo.customCodes ?? (seo.headCode?.trim() ? [{ id: "legacy", name: "Custom code 1", code: seo.headCode, on: true }] : []);

export type Settings = {
    watchEnabled?: boolean;
  telegram: string; notice: string; noticeOn: boolean;
  vpnNote: VpnNoteSettings;
  floatingButtons: { askAi: FloatingButtonSettings; telegram: FloatingButtonSettings };
  domainSwitcher?: DomainSwitcherSettings;
  socials: { youtube?: string; instagram?: string; whatsapp?: string; facebook?: string; x?: string };
  ads: { adsense: string; slots: { top: AdSlotCfg; middle: AdSlotCfg; download: AdSlotCfg } };
  seo: { google?: string; bing?: string; ga?: string; headCode?: string; customCodes?: CustomCode[] };
};

export const DEFAULT_SETTINGS: Settings = {
    watchEnabled: true,
  telegram: TELEGRAM_URL, notice: "", noticeOn: false, socials: {},
  vpnNote: {
    title: "VPN Note",
    message: "If an official download link does not open on your network, try a VPN.\nअगर आधिकारिक डाउनलोड लिंक आपके नेटवर्क पर न खुले, तो VPN आज़माएँ।",
    enabled: true,
  },
  floatingButtons: {
    askAi: { label: "Ask AI", enabled: true, bottom: 160, desktopBottom: 16, size: 48 },
    telegram: { label: "Join Telegram", enabled: true, bottom: 160, desktopBottom: 80, size: 48 },
  },
  domainSwitcher: { oldDomain: "hubcloud.pw", newDomain: "hubcloud.mov", enabled: true },
  ads: { adsense: "", slots: { top: { on: false, code: "" }, middle: { on: false, code: "" }, download: { on: false, code: "" } } },
  seo: {},
};

const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
const numberInRange = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
const mergeFloatingButton = (value: unknown, fallback: FloatingButtonSettings): FloatingButtonSettings => {
  const raw = recordOf(value);
  return {
    label: typeof raw["label"] === "string" ? raw["label"].slice(0, 40) : fallback.label,
    enabled: typeof raw["enabled"] === "boolean" ? raw["enabled"] : fallback.enabled,
    bottom: numberInRange(raw["bottom"], fallback.bottom, 80, 260),
    desktopBottom: numberInRange(raw["desktopBottom"], fallback.desktopBottom, 16, 300),
    size: numberInRange(raw["size"], fallback.size, 36, 68),
  };
};
const mergeVpnNote = (value: unknown): VpnNoteSettings => {
  const raw = recordOf(value);
  return {
    title: typeof raw["title"] === "string" ? raw["title"].slice(0, 60) : DEFAULT_SETTINGS.vpnNote.title,
    message: typeof raw["message"] === "string" ? raw["message"].slice(0, 1000) : DEFAULT_SETTINGS.vpnNote.message,
    enabled: typeof raw["enabled"] === "boolean" ? raw["enabled"] : DEFAULT_SETTINGS.vpnNote.enabled,
  };
};

export const mergeSettings = (d: unknown): Settings => {
  const x = (d ?? {}) as Partial<Settings>;
  const slots = { ...DEFAULT_SETTINGS.ads.slots, ...(x.ads?.slots ?? {}) };
  const floating = recordOf(x.floatingButtons);
  watchEnabled: typeof x.watchEnabled === "boolean" ? x.watchEnabled : true,
  return {
    ...DEFAULT_SETTINGS,
    ...x,
    vpnNote: mergeVpnNote(x.vpnNote),
    floatingButtons: {
      askAi: mergeFloatingButton(floating["askAi"], DEFAULT_SETTINGS.floatingButtons.askAi),
      telegram: mergeFloatingButton(floating["telegram"], DEFAULT_SETTINGS.floatingButtons.telegram),
    },
    domainSwitcher: (x.domainSwitcher ?? DEFAULT_SETTINGS.domainSwitcher) as DomainSwitcherSettings,
    socials: { ...(x.socials ?? {}) },
    seo: { ...(x.seo ?? {}) },
    ads: { adsense: x.ads?.adsense ?? "", slots },
  };
};

// Helper: Blocked domain ko live active mirror domain se replace karega
export function resolveDownloadUrl(url: string | undefined, domainSwitcher?: DomainSwitcherSettings): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!domainSwitcher?.enabled || !domainSwitcher.oldDomain || !domainSwitcher.newDomain) {
    return trimmed;
  }
  const oldD = domainSwitcher.oldDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
  const newD = domainSwitcher.newDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
  if (!oldD || !newD) return trimmed;
  return trimmed.split(oldD).join(newD);
}

export const slugify = (t: string, y?: number) =>
  `${t}${y ? ` ${y}` : ""}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

// Season grouping: "Solo Leveling S01" + "Solo Leveling Season 2" are treated as one show.
const SEASON_RE = /\s*[-:(|]?\s*(?:s|season\s*)(\d{1,2})\)?\s*$/i;
export const titleBase = (t: string) => t.replace(SEASON_RE, "").trim();
export const seasonBase = (t: string) => titleBase(t).toLowerCase();
export const seasonNum = (t: string): number | null => { const r = SEASON_RE.exec(t); return r ? Number(r[1]) : null; };
export type SeasonTab = { s: number; slug: string; eps: Episode[]; poster?: string; audio?: string };
const audioTag = (a?: string) => !a ? undefined : a === "Dual Audio" ? "Hindi • Eng" : a === "Hindi Dubbed" ? "Hindi" : a === "Subbed" ? "Sub" : a.replace(/english/i, "Eng").replace(/\s*[+&,/]\s*/g, " • ");
export function seasonTabs(m: Movie, list: Movie[]): SeasonTab[] {
  if (m.type === "Movie") return [];
  const base = seasonBase(m.t);
  const group = [m, ...list.filter((x) => x.slug !== m.slug && x.type !== "Movie" && seasonBase(x.t) === base)];
  const out = new Map<number, SeasonTab>();
  for (const x of group) {
    const eps = x.episodes ?? [];
    const own = x.season ?? seasonNum(x.t);
    const nums = own ? [own] : eps.length ? [...new Set(eps.map((e) => e.s))] : [1];
    for (const s of nums) {
      if (out.has(s)) continue;
      out.set(s, { s, slug: x.slug, poster: x.poster, audio: audioTag(x.audio ?? eps.find((e) => e.audio)?.audio), eps: eps.filter((e) => own ? true : e.s === s).map((e) => ({ ...e, s })) });
    }
  }
  return [...out.values()].sort((a, b) => a.s - b.s);
    }
// Bot ya incomplete data ko safe banata hai; database ke original records ko nahi badalta.
export function normalizeMovie(raw: unknown, slug: string): Movie {
  const data = recordOf(raw);
  const text = (value: unknown, fallback = ""): string =>
    typeof value === "string" && value.trim() ? value : fallback;
  const numeric = (value: unknown, fallback: number): number => {
    const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const stringList = (value: unknown): string[] => {
    const values = Array.isArray(value)
      ? value
      : typeof value === "string"
        ? value.split(",")
        : [];
    return values.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  };

  const genres = stringList(data["genres"]).length
    ? stringList(data["genres"])
    : stringList(data["genre"]).length
      ? stringList(data["genre"])
      : ["Drama"];
  const rawColors = data["c"];
  const c: [string, string] = Array.isArray(rawColors)
    && typeof rawColors[0] === "string"
    && typeof rawColors[1] === "string"
    ? [rawColors[0], rawColors[1]]
    : ["#1a1a24", "#0d0d12"];
  const y = numeric(data["y"], 2026);
  const type = data["type"] === "Series" || data["type"] === "Anime" ? data["type"] : "Movie";
  const rawEpisodes = Array.isArray(data["episodes"]) ? data["episodes"] : [];
  const episodes = rawEpisodes.map((value, index): Episode => {
    const episode = recordOf(value);
    return {
      ...episode,
      s: numeric(episode["s"], 1),
      e: numeric(episode["e"], index + 1),
      title: text(episode["title"], `Episode ${index + 1}`),
      ...(typeof episode["url"] === "string" ? { url: episode["url"] } : {}),
      ...(typeof episode["watchUrl"] === "string" ? { watchUrl: episode["watchUrl"] } : {}),
      ...(typeof episode["audio"] === "string" ? { audio: episode["audio"] } : {}),
      ...(typeof episode["img"] === "string" ? { img: episode["img"] } : {}),
      ...(typeof episode["date"] === "string" ? { date: episode["date"] } : {}),
      ...(typeof episode["dur"] === "string" ? { dur: episode["dur"] } : {}),
    };
  });
  const castValue = data["cast"];
  const cast = typeof castValue === "string"
    ? castValue
    : Array.isArray(castValue)
      ? castValue.filter((person): person is string => typeof person === "string").join(", ")
      : "";

  return {
    ...data,
    slug: text(data["slug"], slug),
    t: text(data["t"], text(data["title"], slug)),
    y,
    type,
    genres,
    lang: text(data["lang"], "Hindi"),
    dur: text(data["dur"], episodes.length ? `${episodes.length} Episodes` : ""),
    cast,
    director: text(data["director"]),
    rating: numeric(data["rating"], 7),
    ott: text(data["ott"]),
    release: text(data["release"], String(y)),
    desc: text(data["desc"]),
    c,
    watch: Array.isArray(data["watch"]) ? data["watch"] : [],
    links: Array.isArray(data["links"]) ? data["links"] : [],
    episodes,
  } as Movie;
}
