import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import logo from "@/assets/m4u-logo.png";
import { useCatalog } from "@/lib/catalog";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { AdSlot } from "./AdSlot";
import { DiscoverResults } from "./DiscoverResults";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { SeasonBadge } from "./SeasonBadge";
import { VpnNote } from "./VpnNote";
import { TrendingBar } from "./TrendingBar";

function Account() {
  const { user, isAdmin, ready } = useAuth();
  const [open, setOpen] = useState(false);
  if (!ready) return <span className="w-16" />;
  if (!user) return <Link to="/auth" className="rounded-md border border-border px-3 py-2 text-sm font-semibold hover:border-primary">Login</Link>;
  const name = (user.user_metadata?.["full_name"] as string | undefined) || user.email || "Account";
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Account menu" className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-bold uppercase text-primary-foreground">{name[0]}</button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-border bg-card p-2 text-sm shadow-xl" onMouseLeave={() => setOpen(false)}>
          <p className="truncate px-2 py-1 text-xs text-muted-foreground">{user.email}</p>
          {isAdmin && <Link to="/m4u-admin" className="block rounded px-2 py-2 font-semibold text-accent hover:bg-secondary">Admin Panel</Link>}
          <Link to="/watchlist" className="block rounded px-2 py-2 hover:bg-secondary">My Watchlist</Link>
          <button onClick={async () => { await supabase.auth.signOut(); setOpen(false); }} className="block w-full rounded px-2 py-2 text-left hover:bg-secondary">Logout</button>
        </div>
      )}
    </div>
  );
}

const ico = "h-6 w-6";
const I = {
  home: <svg viewBox="0 0 24 24" className={ico} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" /></svg>,
  search: <svg viewBox="0 0 24 24" className={ico} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  stuff: <svg viewBox="0 0 24 24" className={ico} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M6 3h12v18l-6-4-6 4z" /></svg>,
  updates: <svg viewBox="0 0 24 24" className={ico} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10 21h4" /></svg>,
  user: <svg viewBox="0 0 24 24" className={ico} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>,
};

function BottomNav({ onSearch }: { onSearch: () => void }) {
  const { user, isAdmin } = useAuth();
  const it = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-muted-foreground";
  const act = { className: "text-primary" };
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
      <Link to="/" search={{ page: undefined }} className={it} activeOptions={{ exact: true, includeSearch: false }} activeProps={act}>{I.home}Home</Link>
      <button type="button" onClick={onSearch} className={it}>{I.search}Search</button>
      <Link to="/watchlist" className={it} activeProps={act}>{I.stuff}My Stuff</Link>
      <Link to="/browse" search={{ sort: "latest" }} className={it} activeProps={act}>{I.updates}Updates</Link>
      {!user ? <Link to="/auth" className={it} activeProps={act}>{I.user}Profile</Link>
        : isAdmin ? <Link to="/m4u-admin" className={it}>{I.user}Admin</Link>
        : <button type="button" onClick={() => { if (confirm("Logout karein?")) void supabase.auth.signOut(); }} className={it}>{I.user}Profile</button>}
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
  const { settings, titles } = useCatalog();
  const qq = v.trim().toLowerCase();
  const hits = !qq ? [] : titles
    .map((m) => { const t = m.t.toLowerCase(); const r = t.startsWith(qq) ? 0 : t.split(/\s+/).some((w) => w.startsWith(qq)) ? 1 : `${t} ${m.cast} ${m.director}`.toLowerCase().includes(qq) ? 2 : -1; return { m, r }; })
    .filter((x) => x.r >= 0).sort((a, b) => a.r - b.r).slice(0, 8).map((x) => x.m);
  const go = (e: React.SyntheticEvent) => { e.preventDefault(); setOpen(false); nav({ to: "/browse", search: { q: v.trim() || undefined } }); };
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
          <Link to="/" search={{ page: undefined }} className="flex items-center gap-2 font-display text-3xl tracking-wider text-foreground">
            <img src={logo} alt="m4u logo" width={36} height={36} className="h-9 w-9 rounded-lg" />
            <span>movie<span className="text-primary">tub</span><span className="text-accent">4u</span></span>
          </Link>
          <div className="ml-auto hidden sm:order-last sm:ml-0 sm:block"><Account /></div>
          <nav className="no-scrollbar order-3 flex w-full gap-5 overflow-x-auto text-sm font-semibold sm:order-none sm:w-auto">
            <Link to="/" search={{ page: undefined }} className="text-muted-foreground hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>Home</Link>
            <Link to="/browse" search={{ type: "Movie" }} className="text-muted-foreground hover:text-foreground">Movies</Link>
            <Link to="/browse" search={{ type: "Series" }} className="whitespace-nowrap text-muted-foreground hover:text-foreground">Web Series</Link>
            <Link to="/browse" search={{ type: "Anime" }} className="text-muted-foreground hover:text-foreground">Anime</Link>
            <Link to="/browse" search={{ ind: "Bollywood" }} className="whitespace-nowrap text-muted-foreground hover:text-foreground">Bollywood</Link>
            <Link to="/browse" search={{ ind: "Hollywood" }} className="whitespace-nowrap text-muted-foreground hover:text-foreground">Hollywood</Link>
            <Link to="/browse" search={{ ind: "K-Drama" }} className="whitespace-nowrap text-muted-foreground hover:text-foreground">K-Drama</Link>
            <Link to="/request" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>Request</Link>
          </nav>
          <button type="button" onClick={() => searchTitles(v)} aria-label="Open search" className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-input bg-card py-2.5 pl-3 pr-2 text-left text-sm text-muted-foreground hover:border-primary sm:max-w-sm">
            <span className="truncate">{v || "Search here..."}</span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-foreground" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
          {open && typeof document !== "undefined" && createPortal(
            <div className="fixed inset-0 z-[9999] flex h-[100dvh] flex-col bg-background">
              <form onSubmit={go} className="flex items-center gap-2 border-b border-border px-3 py-3">
                <button type="button" aria-label="Close search" onClick={() => setOpen(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-foreground hover:text-primary">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>
                </button>
                <div className="relative flex min-w-0 flex-1 items-center">
                  <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="Type here to search..." aria-label="Search"
                    className="min-w-0 flex-1 rounded-md border border-primary bg-card py-3.5 pl-4 pr-10 text-base text-foreground outline-none" />
                  {v && <button type="button" aria-label="Clear search" onClick={() => setV("")} className="absolute right-3 px-1 text-lg font-bold text-primary">✕</button>}
                </div>
                <button aria-label="Search" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-foreground hover:text-primary">
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                </button>
              </form>
              <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto">
                               <div className="px-3">
                  <TrendingBar onSelect={(term) => setV(term)} />
                </div>
                
                {!qq ? <p className="px-4 py-6 text-center text-sm text-muted-foreground">Movie, web series ya anime ka naam likhiye...</p>
                  : hits.length === 0 ? <p className="px-4 py-6 text-sm text-muted-foreground">Kuch nahi mila "{v.trim()}"</p> : (
                  <ul>
                    {hits.map((m) => (
                      <li key={m.slug} className="border-b border-border">
                        <Link to="/movie/$slug" params={{ slug: m.slug }} onClick={() => { setOpen(false); setV(""); }} className="flex items-center gap-3 px-4 py-3 hover:bg-secondary">
                          <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md bg-secondary">
                            {m.poster && <img src={m.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}
                            <SeasonBadge movie={m} compact />
                          </span>
                          <span className="line-clamp-2 text-sm font-semibold leading-snug"><Hl text={`${m.t} (${m.y})${m.audio ? ` ${m.audio}` : ""}`} q={v.trim()} /></span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {qq && <button type="button" onClick={go} className="block w-full bg-secondary px-4 py-3 text-center text-sm font-bold text-accent hover:text-primary">View all results for "{v.trim()}"</button>}
                {qq && <DiscoverResults q={v} have={titles.map((m) => m.t)} />}
              </div>
            </div>,
            document.body
          )}
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4"><AdSlot slot="top" /></div>
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <VpnNote floating settings={settings.vpnNote} />
      <BottomNav onSearch={() => searchTitles(v)} />

      {settings.telegram && settings.floatingButtons.telegram.enabled && (
        <a href={settings.telegram} target="_blank" rel="noopener noreferrer" aria-label={settings.floatingButtons.telegram.label || "Join our Telegram channel"} style={{ "--float-mobile-bottom": `${settings.floatingButtons.telegram.bottom}px`, "--float-desktop-bottom": `${settings.floatingButtons.telegram.desktopBottom}px`, height: `${settings.floatingButtons.telegram.size}px`, fontSize: `${Math.max(12, Math.round(settings.floatingButtons.telegram.size * 0.24))}px`, paddingInline: `${Math.round(settings.floatingButtons.telegram.size * 0.32)}px` } as CSSProperties} className="fixed bottom-[calc(var(--float-mobile-bottom)+env(safe-area-inset-bottom))] right-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-tg font-bold text-primary-foreground shadow-lg hover:opacity-90 sm:bottom-[var(--float-desktop-bottom)]">
          <svg viewBox="0 0 24 24" style={{ width: `${Math.round(settings.floatingButtons.telegram.size * 0.42)}px`, height: `${Math.round(settings.floatingButtons.telegram.size * 0.42)}px` }} className="shrink-0 fill-current" aria-hidden><path d="M9.8 15.6 9.4 20c.6 0 .9-.3 1.2-.6l2.9-2.8 6 4.4c1.1.6 1.9.3 2.2-1L24 3.6c.4-1.6-.6-2.3-1.7-1.9L1.2 9.9c-1.5.6-1.5 1.5-.3 1.9l5.4 1.7L18.9 5.6c.6-.4 1.1-.2.7.2"/></svg>
          <span className="break-words">{settings.floatingButtons.telegram.label}</span>
        </a>
      )}
      <footer className="mt-12 border-t border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <p className="font-display text-2xl tracking-wider">movie<span className="text-primary">tub</span><span className="text-accent">4u</span></p>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Your guide to the latest Bollywood, South, Hollywood movies, web series and anime — reviews, trailers and where to watch them officially.</p>
            {soc.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {soc.map(([k, u]) => <a key={k} href={u} target="_blank" rel="noopener" className="rounded-full border border-border px-3 py-1 text-xs font-semibold capitalize hover:border-primary">{k}</a>)}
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
              <li><Link to="/request" className="hover:text-foreground">Request a Movie</Link></li>
              <li><Link to="/watchlist" className="hover:text-foreground">My Watchlist</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="mb-2 font-semibold text-foreground">Company</p>
            <ul className="space-y-1 text-muted-foreground">
              <li><Link to="/about" className="hover:text-foreground">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-foreground">Contact</Link></li>
              <li><Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
              <li><Link to="/dmca" className="hover:text-foreground">DMCA & Disclaimer</Link></li>
            </ul>
          </div>
        </div>
        <p className="border-t border-border py-4 text-center text-xs text-muted-foreground">© 2026 movietub4u. All rights reserved. We do not host any files — we only link to official sources.</p>
      </footer>
    </div>
  );
}
