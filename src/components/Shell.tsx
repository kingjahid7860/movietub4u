```react
import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import logo from "@/assets/m4u-logo.png";
import { useCatalog } from "@/lib/catalog";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { getBrowsePage } from "@/lib/catalog.functions";
import type { Movie } from "@/lib/movies";
import { searchWatchTitles, type WatchTitle } from "@/lib/watch.functions";
import { AdSlot } from "./AdSlot";
import { DiscoverResults } from "./DiscoverResults";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { SeasonBadge } from "./SeasonBadge";
import { VpnNote } from "./VpnNote";
import { PosterCard } from "./Poster";

type NavIconName = "home" | "search" | "stuff" | "user";
const navIcon = (name: NavIconName, on = false) => {
  const p = { viewBox: "0 0 24 24", className: on ? "h-6 w-6 text-primary" : "h-6 w-6 text-muted-foreground", fill: "none", stroke: "currentColor", strokeWidth: on ? 2.4 : 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "home") return <svg {...p} fill={on ? "currentColor" : "none"}><path d="M3 10.2 12 3l9 7.2V20a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20z" /></svg>;
  if (name === "search") return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4-4" /></svg>;
  if (name === "stuff") return <svg {...p} fill={on ? "currentColor" : "none"}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="10" /><circle cx="12" cy="10" r="3" fill={on ? "currentColor" : "none"} /><path d="M6.2 18.8a7 7 0 0 1 11.6 0" /></svg>;
};

function BottomNav({ onSearch, watchEnabled = true }: { onSearch: () => void; watchEnabled?: boolean }) {
  // Auth is handled directly inside /profile page
  const it = "flex flex-1 flex-col items-center justify-center py-1 text-foreground transition active:scale-90";
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-3 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between rounded-full border border-border bg-card/95 px-2 py-1.5 shadow-lg backdrop-blur-xl sm:hidden"
    >
      <Link to="/" search={{ page: undefined }} aria-label="Home" className={it} activeOptions={{ exact: true, includeSearch: false }}>
        {({ isActive }) => (
          <>
            {navIcon("home", isActive)}
            <span className={`text-[10px] font-semibold mt-0.5 tracking-wide ${isActive ? "text-primary" : "text-muted-foreground"}`}>Home</span>
          </>
        )}
      </Link>

      <button type="button" onClick={onSearch} aria-label="Search" className={it}>
        {navIcon("search")}
        <span className="text-[10px] font-semibold text-muted-foreground mt-0.5 tracking-wide">Search</span>
      </button>

      {watchEnabled && (
        <Link
          to="/watch"
          aria-label="M4U Watch"
          className="-mt-5 flex flex-1 flex-col items-center justify-center transition active:scale-95"
        >
          {({ isActive }) => (
            <>
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-full border-2 p-1 transition shadow-md ${
                  isActive
                    ? "border-primary bg-primary text-primary-foreground scale-110"
                    : "border-primary bg-card text-primary"
                }`}
              >
                <span className="font-display text-sm font-black tracking-tighter">▶</span>
              </div>
              <span className={`text-[10px] font-black uppercase mt-0.5 tracking-wider ${isActive ? "text-primary" : "text-muted-foreground"}`}>
                Watch
              </span>
            </>
          )}
        </Link>
      )}

      <Link to="/watchlist" aria-label="Library" className={it}>
        {({ isActive }) => (
          <>
            {navIcon("stuff", isActive)}
            <span className={`text-[10px] font-semibold mt-0.5 tracking-wide ${isActive ? "text-primary" : "text-muted-foreground"}`}>Library</span>
          </>
        )}
      </Link>

      <Link to="/profile" aria-label="Profile" className={it}>
        {({ isActive }) => (
          <>
            {navIcon("user", isActive)}
            <span className={`text-[10px] font-semibold mt-0.5 tracking-wide ${isActive ? "text-primary" : "text-muted-foreground"}`}>
              Profile
            </span>
          </>
        )}
      </Link>
    </nav>
  );
}

function Hl({ text, q }: { text: string; q: string }) {
  if (!q.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="bg-primary/20 text-primary font-bold">
            {p}
          </mark>
        ) : (
          p
        )
      )}
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { titles: movies = [], settings } = useCatalog();
  const q = "";
  const [v, setV] = useState(q);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;
  const isWatch = pathname.startsWith("/watch");
  const search = (location.search || {}) as Record<string, string | undefined>;

  const navCategories = [
    { label: "Home", to: "/" as const, search: { page: undefined }, active: pathname === "/" && !search.type && !search.ind, img: "/home.jpg.jpg" },
    { label: "Movies", to: "/browse" as const, search: { type: "Movie" }, active: pathname === "/browse" && search.type === "Movie", img: "/movies.jpg.jpg" },
    { label: "Series", to: "/browse" as const, search: { type: "Series" }, active: pathname === "/browse" && search.type === "Series", img: "/series.png.png" },
    { label: "Anime", to: "/browse" as const, search: { type: "Anime" }, active: pathname === "/browse" && search.type === "Anime", img: "/anime.png.png" },
    { label: "Bollywood", to: "/browse" as const, search: { ind: "Bollywood" }, active: pathname === "/browse" && search.ind === "Bollywood", img: "/bollywood.jpg.jpg" },
    { label: "Hollywood", to: "/browse" as const, search: { ind: "Hollywood" }, active: pathname === "/browse" && search.ind === "Hollywood", img: "/hollywood.jpg.jpg" },
  ];

  const [theme, setTheme] = useState<"dark" | "light">("light");
  useEffect(() => {
    const saved = localStorage.getItem("m4u-theme") as "dark" | "light" | null;
    const initial = saved === "dark" ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
    document.documentElement.classList.remove("light", "light-theme");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("m4u-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.remove("light", "light-theme");
  };

  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("m4u_recent");
      if (raw) setRecentSlugs(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, [open]);

  const saveRecent = (slug: string) => {
    try {
      const next = [slug, ...recentSlugs.filter((s) => s !== slug)].slice(0, 8);
      setRecentSlugs(next);
      localStorage.setItem("m4u_recent", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const clearRecent = () => {
    setRecentSlugs([]);
    try {
      localStorage.removeItem("m4u_recent");
    } catch {
      // ignore
    }
  };

  const qq = v.trim().toLowerCase();
  const [hits, setHits] = useState<Movie[]>([]);
  const [watchHits, setWatchHits] = useState<WatchTitle[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open || !qq) {
      setHits([]);
      setWatchHits([]);
      setSearching(false);
      return;
    }
    let dead = false;
    setSearching(true);
    const id = setTimeout(async () => {
      try {
        if (isWatch) {
          const r = await searchWatchTitles({ data: { q: v.trim() } });
          if (!dead) setWatchHits(r as WatchTitle[]);
        } else {
          const r = await getBrowsePage({ data: { q: v.trim(), page: 1, pageSize: 8 } });
          if (!dead) setHits(r.items);
        }
      } catch {
        if (!dead) {
          if (isWatch) setWatchHits([]);
          else setHits([]);
        }
      } finally {
        if (!dead) setSearching(false);
      }
    }, 400);
    return () => {
      dead = true;
      clearTimeout(id);
    };
  }, [qq, open, isWatch]);

  const go = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (isWatch) return;
    setOpen(false);
    nav({ to: "/browse", search: { q: v.trim() || undefined } });
  };

  const soc = Object.entries(settings.socials).filter(([, u]) => u);

  const recentMovies = recentSlugs
    .map((s) => movies.find((m) => m.slug === s))
    .filter((m): m is Movie => Boolean(m));

  const popularFallbacks = movies.slice(0, 6);
  const displayMovies = recentMovies.length > 0 ? recentMovies : popularFallbacks;

  useWebMCP({
    name: "search-site",
    description: "Search movies by title/genre/year",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    handler: async (args: Record<string, unknown>) => {
      const q = String(args["query"] || "");
      const res = await runWebMCPTool(supabase, "search-site", { query: q }, async () => {
        const found = movies.filter((m) => m.t.toLowerCase().includes(q.toLowerCase()));
        return { count: found.length, titles: found.slice(0, 5).map((m) => m.t) };
      });
      return res;
    },
  });

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between w-full min-w-0 overflow-x-hidden">
      {/* COMPACT & ORDERED HEADER */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur w-full">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3 py-2.5 w-full">
          {/* Row 1: Logo + Brand on Left | Compact Theme Switch on Right */}
          <div className="flex items-center justify-between gap-2">
            <Link to={isWatch ? "/watch" : "/"} search={{ page: undefined }} className="flex items-center gap-2 font-display text-2xl tracking-wider text-foreground sm:text-3xl">
              <img src={logo} alt="m4u logo" width={32} height={32} className="h-8 w-8 rounded-lg" />
              {isWatch ? (
                <span>MOVIETUB<span className="text-primary">4U</span> <span className="text-accent text-lg sm:text-xl">PLAYER</span></span>
              ) : (
                <span>movie<span className="text-primary">tub</span><span className="text-accent">4u</span></span>
              )}
            </Link>

            {/* Compact Light / Dark Toggle Button (Always visible) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground transition hover:border-primary active:scale-95 shrink-0"
            >
              {theme === "dark" ? (
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-primary" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
          </div>

          {/* Row 2: Categories (Only in Download Mode) */}
          {!isWatch && (
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-2">
              {navCategories.map((c) => (
                <Link
                  key={c.label}
                  to={c.to}
                  search={c.search}
                  className={`group relative flex h-14 min-w-[104px] shrink-0 items-end justify-start overflow-hidden rounded-xl px-3 pb-2 text-xs font-extrabold tracking-wide shadow-md transition active:scale-95 ${
                    c.active
                      ? "text-white ring-2 ring-[#E5A00D] shadow-lg"
                      : "text-white ring-1 ring-black/10 hover:ring-[#E5A00D]/60"
                  }`}
                >
                  <img
                    src={c.img}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                  <div className={`absolute inset-0 ${c.active ? "bg-black/40 ring-1 ring-inset ring-primary" : "bg-black/60 group-hover:bg-black/40"}`} />
                  <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {c.label}
                  </span>
                </Link>
              ))}
            </div>
          )}

          {/* Row 3: Compact Search Bar Trigger */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open search"
            className="flex w-full items-center justify-between gap-2 rounded-md border border-input bg-card py-2 pl-3 pr-2.5 text-left text-xs text-muted-foreground hover:border-primary"
          >
            <span className="truncate">{v || (isWatch ? "Search in Player..." : "Search here...")}</span>
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-foreground" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>

          {/* Search Portal Overlay */}
          {open && typeof document !== "undefined" && createPortal(
            <div className="fixed inset-0 z-[9999] flex h-[100dvh] flex-col bg-background">
              <div className="flex flex-col items-center justify-center gap-2 px-3 pt-4 pb-2">
                <Link to={isWatch ? "/watch" : "/"} search={{ page: undefined }} onClick={() => setOpen(false)} className="flex items-center gap-2 font-display text-3xl tracking-wider text-foreground">
                  <img src={logo} alt="m4u logo" width={36} height={36} className="h-9 w-9 rounded-lg" />
                  {isWatch ? (
                    <span>MOVIETUB<span className="text-primary">4U</span> <span className="text-accent text-xl">PLAYER</span></span>
                  ) : (
                    <span>movie<span className="text-primary">tub</span><span className="text-accent">4u</span></span>
                  )}
                </Link>
                <Link
                  to={isWatch ? "/watch" : "/"}
                  search={{ page: undefined }}
                  onClick={() => {
                    setOpen(false);
                    setV("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-4 py-1.5 text-xs font-bold text-foreground shadow-sm transition hover:border-primary active:scale-95"
                >
                  {isWatch ? "Go to Player Home ▶" : "Go to HomePage 🏠"}
                </Link>
              </div>
              <form onSubmit={go} className="flex items-center gap-2 border-b border-border px-3 py-3">
                <button type="button" aria-label="Close search" onClick={() => setOpen(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-foreground hover:text-primary">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
                </button>
                <div className="relative flex min-w-0 flex-1 items-center">
                  <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={isWatch ? "Search in Player (Movies, Series, Anime)..." : "Type here to search..."} aria-label="Search" className="h-11 w-full rounded-md bg-secondary pl-3 pr-8 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary" />
                  {v && (
                    <button type="button" onClick={() => setV("")} aria-label="Clear search query" className="absolute right-2 text-muted-foreground hover:text-foreground">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  )}
                </div>
                {!isWatch && (
                  <button type="submit" disabled={!v.trim()} className="rounded-md bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground disabled:opacity-40">
                    Search
                  </button>
                )}
              </form>

              <div className="flex-1 overflow-y-auto">
                {isWatch ? (
                  !qq ? (
                    <div className="p-4 text-center">
                      <p className="text-xs text-muted-foreground">Type title name to search in Player...</p>
                    </div>
                  ) : searching && watchHits.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">Player me dhundh rahe hain...</p>
                  ) : watchHits.length === 0 ? (
                    <div className="mx-3 my-4 rounded-xl border border-primary/20 bg-card p-4 text-center shadow-lg">
                      <p className="font-display text-lg tracking-wide text-foreground">Player me nahi mila "{v.trim()}"</p>
                      <p className="mt-1 text-xs text-muted-foreground">Fikar mat karein! Aap is title ko request kar sakte hain.</p>
                      <Link
                        to="/request"
                        search={{ title: v.trim() }}
                        onClick={() => setOpen(false)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-md transition hover:opacity-90 active:scale-95"
                      >
                        ✉ "{v.trim()}" Request Karein
                      </Link>
                    </div>
                  ) : (
                    <ul>
                      {watchHits.map((m) => (
                        <li key={m.slug} className="border-b border-border">
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              setV("");
                              void nav({ to: "/watch", search: { play: m.slug } });
                            }}
                            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-secondary transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md bg-zinc-900 border border-border">
                                {m.poster && <img src={m.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}
                                <span className="absolute top-0.5 right-0.5 rounded bg-primary px-1 text-[8px] font-black text-white">
                                  {m.category === "Movie" ? "MOVIE" : "SERIES"}
                                </span>
                              </span>
                              <div className="min-w-0">
                                <span className="line-clamp-1 text-sm font-semibold text-foreground">
                                  <Hl text={`${m.title}${m.year ? ` (${m.year})` : ""}`} q={v.trim()} />
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {m.category} {m.language ? `• ${m.language}` : ""}
                                </span>
                              </div>
                            </div>
                            <span className="flex items-center gap-1 text-xs font-bold text-primary shrink-0">
                              <span>Open</span>
                              <span className="text-base">▶</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  !qq ? (
                    <div className="p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          {recentMovies.length > 0 ? "Recent Searches" : "Popular on M4U"}
                        </span>
                        {recentMovies.length > 0 && (
                          <button type="button" onClick={clearRecent} className="text-xs font-semibold text-muted-foreground hover:text-primary">
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 pb-6">
                        {displayMovies.map((m) => (
                          <div
                            key={m.slug}
                            onClick={() => {
                              saveRecent(m.slug);
                              setOpen(false);
                              setV("");
                            }}
                          >
                            <PosterCard m={m} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : searching && hits.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">Dhundh rahe hain...</p>
                  ) : hits.length === 0 ? (
                    <div className="mx-3 my-4 rounded-xl border border-primary/20 bg-card p-4 text-center shadow-lg">
                      <p className="font-display text-lg tracking-wide text-foreground">Kuch nahi mila "{v.trim()}"</p>
                      <p className="mt-1 text-xs text-muted-foreground">Fikar mat karein! Aap is movie/series ka naam humein request kar sakte hain.</p>
                      <Link
                        to="/request"
                        search={{ title: v.trim() }}
                        onClick={() => setOpen(false)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-md transition hover:opacity-90 active:scale-95"
                      >
                        ✉ "{v.trim()}" Request Karein
                      </Link>
                    </div>
                  ) : (
                    <ul>
                      {hits.map((m) => (
                        <li key={m.slug} className="border-b border-border">
                          <Link
                            to="/movie/$slug"
                            params={{ slug: m.slug }}
                            onClick={() => {
                              saveRecent(m.slug);
                              setOpen(false);
                              setV("");
                            }}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-secondary"
                          >
                            <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md bg-secondary">
                              {m.poster && <img src={m.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}
                              <SeasonBadge movie={m} compact />
                            </span>
                            <span className="line-clamp-2 text-sm font-semibold leading-snug">
                              <Hl text={`${m.t} (${m.y})${m.audio ? ` ${m.audio}` : ""}`} q={v.trim()} />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )
                )}

                {!isWatch && qq && <button type="button" onClick={go} className="block w-full bg-secondary px-4 py-3 text-center text-sm font-bold text-accent hover:text-primary">View all results for "{v.trim()}"</button>}
                {!isWatch && qq && <DiscoverResults q={v} have={hits.map((m) => m.t)} />}
              </div>
            </div>,
            document.body
          )}
        </div>
      </header>

      <div className="mx-auto max-w-6xl w-full min-w-0 px-4"><AdSlot slot="top" /></div>
      <main className="mx-auto max-w-6xl w-full min-w-0 flex-1 px-4">{children}</main>
      
      {/* VPN Note only in Download Mode, hidden in Player */}
      {!isWatch && <VpnNote floating settings={settings.vpnNote} />}
      <BottomNav onSearch={() => setOpen(true)} watchEnabled={settings.watchEnabled !== false} />
      {settings.telegram && (
        <a
          href={settings.telegram}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Join our Telegram channel"
          className="fixed bottom-[5.4rem] left-4 z-40 flex items-center gap-2 rounded-full bg-[#229ED9] px-3.5 py-2 text-xs font-bold text-white shadow-xl hover:opacity-95 active:scale-95 sm:bottom-6 sm:left-6"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden>
            <path d="M9.8 15.6 9.4 20c.6 0 .9-.3 1.2-.6l2.9-2.8 6 4.4c1.1.6 1.9.3 2.2-1L24 3.6c.4-1.6-.6-2.3-1.7-1.9L1.2 9.9c-1.5.6-1.5 1.5-.3 1.9l5.4 1.7L18.9 5.6c.6-.4 1.1-.2.7.2"/>
          </svg>
          <span>Join Telegram</span>
        </a>
      )}

      <footer className="mt-12 border-t border-border bg-card w-full">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <p className="font-display text-2xl tracking-wider">movie<span className="text-primary">tub</span><span className="text-accent">4u</span></p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Your guide to the latest Bollywood, South, Hollywood movies, and Hindi-dubbed anime.</p>
            {soc.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {soc.map(([k, u]) => <a key={k} href={u} target="_blank" rel="noopener noreferrer" className="rounded-full border border-border px-3 py-1 text-xs font-semibold capitalize hover:border-primary hover:text-primary">{k}</a>)}
              </div>
            )}
          </div>
          <div className="text-sm">
            <p className="mb-2 font-semibold text-foreground">Explore</p>
            <ul className="space-y-1 text-muted-foreground">
              <li><Link to="/browse" search={{ type: "Movie" }} className="hover:text-foreground">Movies</Link></li>
              <li><Link to="/browse" search={{ type: "Series" }} className="hover:text-foreground">Web Series</Link></li>
              <li><Link to="/browse" search={{ type: "Anime" }} className="hover:text-foreground">Anime</Link></li>
              <li><Link to="/browse" search={{ ind: "Bollywood" }} className="hover:text-foreground">Bollywood</Link></li>
              <li><Link to="/browse" search={{ ind: "Hollywood" }} className="hover:text-foreground">Hollywood</Link></li>
              <li><Link to="/browse" search={{ ind: "K-Drama" }} className="hover:text-foreground">K-Drama</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="mb-2 font-semibold text-foreground">Legal & Info</p>
            <ul className="space-y-1 text-muted-foreground">
              <li><Link to="/about" className="hover:text-foreground">About Us</Link></li>
              <li><Link to="/dmca" className="hover:text-foreground">DMCA Disclaimer</Link></li>
              <li><Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
              <li><Link to="/contact" className="hover:text-foreground">Contact Us</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} movietub4u. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
```
