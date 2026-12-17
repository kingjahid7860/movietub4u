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
import { TrendingBar } from "./TrendingBar";
import { PosterCard } from "./Poster";

function Account() {
  const { user, isAdmin, ready } = useAuth();
  const [open, setOpen] = useState(false);
  if (!ready) return <span className="w-16" />;
  if (!user) return <Link to="/auth" className="rounded-md border border-border px-3 py-2 text-xs font-semibold text-foreground hover:border-primary">Sign in</Link>;
  const name = (user.user_metadata?.["full_name"] as string | undefined) || user.email || "Account";
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Account menu" className="flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{name.slice(0, 1).toUpperCase()}</span>
        <span className="max-w-[100px] truncate">{name}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-border bg-card p-2 text-xs shadow-xl">
          <p className="truncate px-2 py-1 text-xs text-muted-foreground">{user.email}</p>
          {isAdmin && <Link to="/m4u-admin" className="block rounded px-2 py-2 font-semibold text-primary hover:bg-secondary">★ Admin Panel</Link>}
          <Link to="/watchlist" className="block rounded px-2 py-2 hover:bg-secondary">My Stuff (Saved)</Link>
          <button onClick={async () => { await supabase.auth.signOut(); setOpen(false); }} className="block w-full rounded px-2 py-2 text-left text-destructive hover:bg-secondary">Sign out</button>
        </div>
      )}
    </div>
  );
}

type NavIconName = "home" | "search" | "stuff" | "user";
const navIcon = (name: NavIconName, on = false) => {
  const p = { viewBox: "0 0 24 24", className: on ? "h-6 w-6 text-primary" : "h-6 w-6 text-white/70", fill: "none", stroke: "currentColor", strokeWidth: on ? 2.4 : 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "home") return <svg {...p} fill={on ? "currentColor" : "none"}><path d="M3 10.2 12 3l9 7.2V20a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20z" /></svg>;
  if (name === "search") return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4-4" /></svg>;
  if (name === "stuff") return <svg {...p} fill={on ? "currentColor" : "none"}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="10" /><circle cx="12" cy="10" r="3" fill={on ? "currentColor" : "none"} /><path d="M6.2 18.8a7 7 0 0 1 11.6 0" /></svg>;
};

function BottomNav({ onSearch }: { onSearch: () => void }) {
  const { user, isAdmin } = useAuth();
  const it = "flex flex-1 flex-col items-center justify-center py-1 text-foreground transition active:scale-90";
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-3 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between rounded-full border-2 border-red-500/80 bg-black/95 px-2 py-1.5 shadow-[0_0_25px_rgba(239,68,68,0.7),inset_0_0_8px_rgba(239,68,68,0.25)] backdrop-blur-xl sm:hidden"
    >
      {/* 1. Home (Download Mode) */}
      <Link to="/" search={{ page: undefined }} aria-label="Home" className={it} activeOptions={{ exact: true, includeSearch: false }}>
        {({ isActive }) => (
          <>
            {navIcon("home", isActive)}
            <span className={`text-[10px] font-semibold mt-0.5 tracking-wide ${isActive ? "text-primary" : "text-white/70"}`}>Home</span>
          </>
        )}
      </Link>

      {/* 2. Search */}
      <button type="button" onClick={onSearch} aria-label="Search" className={it}>
        {navIcon("search")}
        <span className="text-[10px] font-semibold text-white/70 mt-0.5 tracking-wide">Search</span>
      </button>

      {/* 3. Center Elevated M4U Watch Button */}
      <Link
        to="/watch"
        aria-label="M4U Watch"
        className="-mt-5 flex flex-1 flex-col items-center justify-center transition active:scale-95"
      >
        {({ isActive }) => (
          <>
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-full border-2 p-1 transition ${
                isActive
                  ? "border-amber-400 bg-gradient-to-b from-red-600 to-red-950 shadow-[0_0_22px_rgba(239,68,68,0.95)]"
                  : "border-red-500/80 bg-gradient-to-b from-red-700 to-black shadow-[0_0_16px_rgba(239,68,68,0.7)] hover:shadow-[0_0_22px_rgba(239,68,68,0.9)]"
              }`}
            >
              <img src={logo} alt="M4U" className="h-8 w-8 rounded-full object-cover" />
            </div>
            <span className={`text-[10px] font-bold tracking-wider mt-0.5 ${isActive ? "text-primary" : "text-white/80"}`}>
              Watch
            </span>
          </>
        )}
      </Link>

      {/* 4. Library */}
      <Link to="/watchlist" aria-label="Library" className={it}>
        {({ isActive }) => (
          <>
            {navIcon("stuff", isActive)}
            <span className={`text-[10px] font-semibold mt-0.5 tracking-wide ${isActive ? "text-primary" : "text-white/70"}`}>Library</span>
          </>
        )}
      </Link>

      {/* 5. Profile */}
      {!user ? (
        <Link to="/auth" aria-label="Sign in" className={it}>
          {navIcon("user")}
          <span className="text-[10px] font-semibold text-white/70 mt-0.5 tracking-wide">Sign in</span>
        </Link>
      ) : isAdmin ? (
        <Link to="/m4u-admin" aria-label="Admin" className={it}>
          {({ isActive }) => (
            <>
              {navIcon("user", isActive)}
              <span className={`text-[10px] font-semibold mt-0.5 tracking-wide ${isActive ? "text-primary" : "text-white/70"}`}>Admin</span>
            </>
          )}
        </Link>
      ) : (
        <button type="button" aria-label="Sign out" onClick={() => { if (confirm("Logout karein?")) void supabase.auth.signOut(); }} className={it}>
          {navIcon("user")}
          <span className="text-[10px] font-semibold text-white/70 mt-0.5 tracking-wide">Profile</span>
        </button>
      )}
    </nav>
  );
}

function Hl({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="rounded-sm bg-accent px-0.5 text-accent-foreground">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

export function Shell({ children, q = "" }: { children: ReactNode; q?: string | undefined }) {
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
    { label: "Web Series", to: "/browse" as const, search: { type: "Series" }, active: pathname === "/browse" && search.type === "Series", img: "/series.png.png" },
    { label: "Anime", to: "/browse" as const, search: { type: "Anime" }, active: pathname === "/browse" && search.type === "Anime", img: "/anime.png.png" },
    { label: "Bollywood", to: "/browse" as const, search: { ind: "Bollywood" }, active: pathname === "/browse" && search.ind === "Bollywood", img: "/bollywood.jpg.jpg" },
    { label: "Hollywood", to: "/browse" as const, search: { ind: "Hollywood" }, active: pathname === "/browse" && search.ind === "Hollywood", img: "/hollywood.jpg.jpg" },
    { label: "K-Drama", to: "/browse" as const, search: { ind: "K-Drama" }, active: pathname === "/browse" && search.ind === "K-Drama", img: "/kdrama.jpg.jpg" },
    { label: "Request", to: "/request" as const, search: undefined, active: pathname === "/request", img: "/request.jpg.jpg" },
  ];
  const { settings, titles } = useCatalog();
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window === "undefined") return "dark";
    return (localStorage.getItem("m4u_theme") as "dark" | "light") || "dark";
  });

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("light-theme", theme === "light");
    }
  }, [theme]);

  const selectTheme = (mode: "dark" | "light") => {
    setTheme(mode);
    if (typeof window !== "undefined") {
      localStorage.setItem("m4u_theme", mode);
      document.documentElement.classList.toggle("light-theme", mode === "light");
    }
  };

  const [recentSlugs, setRecentSlugs] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("m4u_recent_movies");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const saveRecent = (slug: string) => {
    try {
      const updated = [slug, ...recentSlugs.filter((s) => s !== slug)].slice(0, 4);
      setRecentSlugs(updated);
      localStorage.setItem("m4u_recent_movies", JSON.stringify(updated));
    } catch {}
  };

  const clearRecent = () => {
    try {
      localStorage.removeItem("m4u_recent_movies");
      setRecentSlugs([]);
    } catch {}
  };

  const recentMovies = recentSlugs
    .map((slug) => titles.find((t) => t.slug === slug))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const displayMovies = [
    ...recentMovies,
    ...titles.filter((t) => !recentMovies.some((rm) => rm.slug === t.slug)),
  ].slice(0, 4);

  // ---- Live search: Download Mode vs Watch Player Mode Isolated ----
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
    }, 450);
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
  function searchTitles(query: string) {
    if (typeof query !== "string") throw new Error("Search must be text.");
    setV(query); setOpen(true);
  }
  useWebMCP({
    name: "search_titles", description: "Open M4U search and show live results for the supplied title.",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "Movie, series or anime name to search." } }, required: ["query"] },
    execute: ({ query }: { query: string }) => runWebMCPTool("search_titles", () => { searchTitles(query); return "Search opened."; }),
  });
  useWebMCP({
    name: "read_search_results", description: "Read the published title matches currently visible in M4U search.",
    enabled: open, annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("read_search_results", () => !qq ? "No query entered." : hits.length ? hits.map((m) => `${m.slug}: ${m.t} (${m.y})`).join("\n") : "No published titles match. External discovery results are separate."),
  });
  useWebMCP({
    name: "close_search", description: "Close the open M4U search screen.", enabled: open,
    execute: () => runWebMCPTool("close_search", () => { setOpen(false); return "Search closed."; }),
  });

  return (
    <div className="min-h-screen bg-background pb-16 sm:pb-0">
      {settings.noticeOn && settings.notice && (
        <div className="bg-primary px-4 py-2 text-center text-xs font-semibold text-primary-foreground sm:text-sm">{settings.notice}</div>
      )}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to={isWatch ? "/watch" : "/"} search={{ page: undefined }} className="flex items-center gap-2 font-display text-3xl tracking-wider text-foreground">
            <img src={logo} alt="m4u logo" width={36} height={36} className="h-9 w-9 rounded-lg" />
            {isWatch ? (
              <span>MOVIETUB<span className="text-primary">4U</span> <span className="text-accent text-xl">PLAYER</span></span>
            ) : (
              <span>movie<span className="text-primary">tub</span><span className="text-accent">4u</span></span>
            )}
          </Link>
          <div className="flex flex-1 items-center justify-end gap-3 sm:order-last">
            {!isWatch && (
              <div className="flex items-center rounded-lg border border-border bg-card p-0.5">
                <button
                  type="button"
                  onClick={() => selectTheme("dark")}
                  aria-label="Dark mode"
                  className={`flex h-8 w-8 items-center justify-center rounded-md text-sm transition ${
                    theme === "dark" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  🌙
                </button>
                <button
                  type="button"
                  onClick={() => selectTheme("light")}
                  aria-label="Light mode"
                  className={`flex h-8 w-8 items-center justify-center rounded-md text-sm transition ${
                    theme === "light" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  ☀️
                </button>
              </div>
            )}
            <Account />
          </div>
          <nav className="flex w-full items-center gap-2 overflow-x-auto py-1 sm:w-auto" aria-label="Quick links">
            {navCategories.map((c) => (
              <Link
                key={c.label}
                to={c.to}
                search={c.search}
                className={`group relative flex h-10 shrink-0 items-center justify-center overflow-hidden rounded-md border text-xs font-bold transition sm:h-9 ${
                  c.active
                    ? "border-primary shadow-[0_0_12px_rgba(239,68,68,0.5)]"
                    : "border-border/60 hover:border-primary/80"
                }`}
              >
                <img
                  src={c.img}
                  alt=""
                  aria-hidden
                  className="absolute inset-0 h-full w-full object-cover object-center transition duration-300 group-hover:scale-110"
                />
                <span
                  className={`absolute inset-0 transition duration-300 ${
                    c.active
                      ? "bg-gradient-to-t from-black/85 via-black/60 to-black/30"
                      : "bg-gradient-to-t from-black/80 via-black/55 to-black/25 group-hover:from-black/70 group-hover:via-black/45"
                  }`}
                />
                <span className="relative z-10 px-2 font-display text-base tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                  {c.label}
                </span>
                {c.active && (
                  <span className="absolute top-1.5 right-1.5 z-10 h-2 w-2 rounded-full bg-primary shadow-[0_0_8px_rgba(239,68,68,1)]" />
                )}
              </Link>
            ))}
          </nav>
          <button type="button" onClick={() => setOpen(true)} aria-label="Open search" className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-input bg-card py-2.5 pl-3 pr-2 text-left text-sm text-muted-foreground hover:border-primary sm:max-w-sm">
            <span className="truncate">{v || (isWatch ? "Search in Player..." : "Search here...")}</span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-foreground" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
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
                  onClick={() => setOpen(false)}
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
                  <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={isWatch ? "Search in Player (Movies, Series, Anime)..." : "Type here to search..."} aria-label="Search"
                    className="min-w-0 flex-1 rounded-md border border-primary bg-card py-3.5 pl-4 pr-10 text-base text-foreground outline-none" />
                  {v && <button type="button" aria-label="Clear search" onClick={() => setV("")} className="absolute right-3 px-1 text-lg font-bold text-primary">✕</button>}
                </div>
                <button aria-label="Search" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-foreground hover:text-primary">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                </button>
              </form>
              <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto">
                {!isWatch && (
                  <div className="px-3">
                    <TrendingBar onSelect={(term) => setV(term)} />
                  </div>
                )}

                {isWatch ? (
                  // ================= WATCH / PLAYER SEARCH =================
                  !qq ? (
                    <div className="mx-3 my-8 rounded-2xl border border-primary/20 bg-card/60 p-6 text-center">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/20 text-2xl text-primary">
                        ▶
                      </div>
                      <p className="font-display text-xl tracking-wide text-foreground">MOVIETUB4U PLAYER SEARCH</p>
                      <p className="mt-1 text-xs text-muted-foreground">Type any Movie, Web Series or Anime name above to start streaming instantly.</p>
                    </div>
                  ) : searching && watchHits.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">Player me dhundh rahe hain...</p>
                  ) : watchHits.length === 0 ? (
                    <div className="mx-3 my-4 rounded-xl border border-primary/20 bg-card p-4 text-center shadow-lg">
                      <p className="font-display text-lg tracking-wide text-foreground">Player me kuch nahi mila "{v.trim()}"</p>
                      <p className="mt-1 text-xs text-muted-foreground">Yeh title abhi Player catalog me available nahi hai.</p>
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
                    <ul className="divide-y divide-border/40">
                      {watchHits.map((m) => (
                        <li key={m.slug}>
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              setV("");
                              if (m.category === "Movie") {
                                if (m.streamUrl) {
                                  window.open(m.streamUrl, "_blank", "noopener,noreferrer");
                                } else {
                                  alert(`"${m.title}" ka watch link jaldi hi add hoga!`);
                                }
                              } else {
                                void nav({ to: "/watch", search: { play: m.slug } });
                              }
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
                              ▶ Watch
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  // ================= DOWNLOAD MODE SEARCH =================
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
      <div className="mx-auto max-w-6xl px-4"><AdSlot slot="top" /></div>
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <VpnNote floating settings={settings.vpnNote} />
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

      <footer className="mt-12 border-t border-border bg-card">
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
