import { useState, useEffect, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { useCatalog } from "@/lib/catalog";
import { Hl } from "@/components/admin/ui";
import { PosterCard } from "@/components/Poster";
import { SeasonBadge } from "@/components/SeasonBadge";
import { DiscoverResults } from "@/components/DiscoverResults";
import { AdSlot } from "@/components/AdSlot";
import { VpnNote } from "@/components/VpnNote";
import { getBrowsePage } from "@/lib/catalog.functions";
import { searchWatchTitles, type WatchItem } from "@/lib/watch.functions";
import { useWebMCP, runWebMCPTool } from "@/lib/webmcp-telemetry";
import { supabase } from "@/integrations/supabase/client";
import type { Movie } from "@/lib/movies";
import logo from "@/assets/m4u-logo.png";

export function Shell({
  children,
  titles: propTitles,
  settings: propSettings,
}: {
  children: ReactNode;
  titles?: Movie[];
  settings?: ReturnType<typeof useCatalog>["settings"];
}) {
  const catalog = useCatalog();
  const movies = propTitles ?? catalog.titles ?? [];
  const settings = propSettings ?? catalog.settings;

  const nav = useNavigate();
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;
  const search = routerState.location.search as { ind?: string; type?: string };
  const isWatch = pathname.startsWith("/watch");

  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const [hits, setHits] = useState<Movie[]>([]);
  const [watchHits, setWatchHits] = useState<WatchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("m4u-recent-searches");
      if (raw) setRecentSlugs(JSON.parse(raw).slice(0, 6));
    } catch {
      // ignore
    }
  }, []);

  const saveRecent = (slug: string) => {
    try {
      const next = [slug, ...recentSlugs.filter((s) => s !== slug)].slice(0, 6);
      setRecentSlugs(next);
      localStorage.setItem("m4u-recent-searches", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const clearRecent = () => {
    setRecentSlugs([]);
    localStorage.removeItem("m4u-recent-searches");
  };

  const qq = v.trim();

  useEffect(() => {
    if (!open) return;
    if (!qq) {
      setHits([]);
      setWatchHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(() => {
      if (isWatch) {
        searchWatchTitles({ data: { q: qq } })
          .then((res) => {
            setWatchHits(res);
            setSearching(false);
          })
          .catch(() => setSearching(false));
      } else {
        getBrowsePage({ data: { q: qq, pageSize: 25 } })
          .then((res) => {
            setHits(res.items);
            setSearching(false);
          })
          .catch(() => setSearching(false));
      }
    }, 200);
    return () => clearTimeout(t);
  }, [qq, open, isWatch]);

  const go = () => {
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

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    const saved = localStorage.getItem("m4u-theme") as "dark" | "light" | null;
    const initial = saved || "dark";
    setTheme(initial);
    document.documentElement.classList.toggle("light", initial === "light");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("m4u-theme", next);
    document.documentElement.classList.toggle("light", next === "light");
  };

  const navCategories = [
    { label: "Home", to: "/" as const, search: { page: undefined }, active: pathname === "/" && !search.ind && !search.type, img: "/bollywood.jpg.jpg" },
    { label: "Movies", to: "/browse" as const, search: { type: "Movie" }, active: pathname === "/browse" && search.type === "Movie", img: "/movies.jpg.jpg" },
    { label: "Series", to: "/browse" as const, search: { type: "Web Series" }, active: pathname === "/browse" && search.type === "Web Series", img: "/series.jpg.jpg" },
    { label: "Anime", to: "/browse" as const, search: { type: "Anime" }, active: pathname === "/browse" && search.type === "Anime", img: "/anime.jpg.jpg" },
    { label: "Bollywood", to: "/browse" as const, search: { ind: "Bollywood" }, active: pathname === "/browse" && search.ind === "Bollywood", img: "/bollywood.jpg.jpg" },
    { label: "Hollywood", to: "/browse" as const, search: { ind: "Hollywood" }, active: pathname === "/browse" && search.ind === "Hollywood", img: "/hollywood.jpg.jpg" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between w-full overflow-x-hidden">
      {/* COMPACT & ORDERED HEADER */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur w-full">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3.5 py-2.5 sm:px-4">
          
          {/* Row 1: Logo & Name on Left + Theme Toggle on Right */}
          <div className="flex items-center justify-between gap-2">
            <Link
              to={isWatch ? "/watch" : "/"}
              search={{ page: undefined }}
              className="flex items-center gap-2 font-display text-2xl tracking-wider text-foreground hover:opacity-90 min-w-0"
            >
              <img src={logo} alt="m4u logo" width={28} height={28} className="h-7 w-7 rounded-md shrink-0 object-contain" />
              {isWatch ? (
                <span className="truncate">
                  MOVIETUB<span className="text-primary">4U</span>{" "}
                  <span className="text-accent text-lg">PLAYER</span>
                </span>
              ) : (
                <span className="truncate">
                  movie<span className="text-primary">tub</span>
                  <span className="text-accent">4u</span>
                </span>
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
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {navCategories.map((c) => (
                <Link
                  key={c.label}
                  to={c.to}
                  search={c.search}
                  className={`group relative flex h-7 shrink-0 items-center overflow-hidden rounded px-2 text-xs font-bold transition ${
                    c.active
                      ? "text-white ring-1 ring-primary shadow-sm"
                      : "text-white/80 hover:text-white"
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
                {isWatch && (
                  <p className="text-xs font-semibold text-accent">
                    Watch Online Search • Ads-Shield Protected
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 border-y border-border bg-card px-3 py-2">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                <input
                  autoFocus
                  placeholder={isWatch ? "Search movies & series in Player..." : "Search movies, series, anime, actors..."}
                  value={v}
                  onChange={(e) => setV(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !isWatch && go()}
                  className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
                {v && <button type="button" onClick={() => setV("")} className="text-xs text-muted-foreground hover:text-foreground">✕</button>}
                <button type="button" onClick={() => setOpen(false)} className="rounded-md bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground">Done</button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {isWatch ? (
                  searching ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">Player me dhundh rahe hain...</p>
                  ) : qq && watchHits.length === 0 ? (
                    <div className="mx-3 my-4 rounded-xl border border-primary/20 bg-card p-4 text-center shadow-lg">
                      <p className="font-display text-lg tracking-wide text-foreground">Player me kuch nahi mila "{v.trim()}"</p>
                      <p className="mt-1 text-xs text-muted-foreground">Aap is title ko add karne ke liye request kar sakte hain.</p>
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
                    <ul className="divide-y divide-border/60">
                      {watchHits.map((m) => (
                        <li key={m.slug}>
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              setV("");
                              nav({ to: "/watch", search: { play: m.slug } });
                            }}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-secondary/70"
                          >
                            <div className="flex items-center gap-3 overflow-hidden">
                              <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md border border-border/40 bg-secondary">
                                {m.poster && <img src={m.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}
                                <span className="absolute bottom-1 right-1 rounded bg-primary px-1 text-[8px] font-extrabold text-white">
                                  {m.badge || "HD"}
                                </span>
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-1 text-sm font-bold leading-snug text-foreground">
                                  <Hl text={m.title} q={v.trim()} />
                                </p>
                                <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-medium text-white/80">
                                    {m.category}
                                  </span>
                                  {m.category !== "Movie" && m.episodes && m.episodes.length > 0 && (
                                    <span>• {m.episodes.length} Episodes</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                              Open ▶
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  !qq ? (
                    <div className="px-3 pt-3">
                      <div className="mb-2.5 flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 font-display text-lg tracking-wide text-foreground">
                          <span className="h-4 w-1 rounded bg-primary" />
                          {recentMovies.length > 0 ? "Recently Viewed 🕒" : "Popular Right Now 🔥"}
                        </h3>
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

      <div className="mx-auto max-w-6xl w-full px-4"><AdSlot slot="top" /></div>
      <main className="mx-auto max-w-6xl w-full px-4 min-w-0 flex-1">{children}</main>
      
      {/* VPN Note only in Download Mode, hidden in Player */}
      {!isWatch && <VpnNote floating settings={settings.vpnNote} />}
      <BottomNav onSearch={() => setOpen(true)} />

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
            <p className="font-display text-lg tracking-wide">Quick Links</p>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              <li><Link to="/about" className="hover:text-foreground">About</Link></li>
              <li><Link to="/contact" className="hover:text-foreground">Contact</Link></li>
              <li><Link to="/dmca" className="hover:text-foreground">DMCA</Link></li>
              <li><Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="font-display text-lg tracking-wide">Legal</p>
            <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
              Movietub4u does not host files on its servers. All content is linked from third-party services.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function BottomNav({ onSearch }: { onSearch: () => void }) {
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;
  const isWatch = pathname.startsWith("/watch");

  return (
    <nav
      aria-label="Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-white/10 bg-[#0A0A0A]/95 px-2 py-2 backdrop-blur-lg sm:hidden"
    >
      <Link
        to="/"
        search={{ page: undefined }}
        className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
          pathname === "/" ? "text-primary font-bold" : "text-zinc-400 hover:text-white"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
        <span>Home</span>
      </Link>

      <button
        type="button"
        onClick={onSearch}
        className="flex flex-col items-center gap-1 text-[10px] font-semibold text-zinc-400 transition hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span>Search</span>
      </button>

      {/* Elevated Center M4U Watch Button */}
      <Link
        to="/watch"
        className="-mt-5 flex flex-col items-center transition hover:scale-105 active:scale-95"
        aria-label="MOVIETUB4U PLAYER"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 via-red-500 to-amber-500 shadow-[0_0_20px_rgba(239,68,68,0.8)] border-2 border-black">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-white fill-white ml-0.5" stroke="currentColor" strokeWidth="1">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        </div>
        <span className={`mt-0.5 text-[10px] font-black uppercase tracking-wider ${isWatch ? "text-amber-400" : "text-zinc-300"}`}>
          WATCH
        </span>
      </Link>

      <Link
        to="/watchlist"
        className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
          pathname === "/watchlist" ? "text-primary font-bold" : "text-zinc-400 hover:text-white"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
        </svg>
        <span>Library</span>
      </Link>

      <Link
        to="/auth"
        className={`flex flex-col items-center gap-1 text-[10px] font-semibold transition ${
          pathname.startsWith("/auth") || pathname.startsWith("/m4u-ad") ? "text-primary font-bold" : "text-zinc-400 hover:text-white"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M20 21a8 8 0 1 0-16 0" />
        </svg>
        <span>Login</span>
      </Link>
    </nav>
  );
}
