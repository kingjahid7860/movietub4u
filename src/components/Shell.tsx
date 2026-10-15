import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import logo from "@/assets/m4u-logo.png";
import { useCatalog } from "@/lib/catalog";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { AdSlot } from "./AdSlot";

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

export function Shell({ children, q = "" }: { children: ReactNode; q?: string | undefined }) {
  const [v, setV] = useState(q);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const { settings, titles } = useCatalog();
  const qq = v.trim().toLowerCase();
  const hits = !qq ? [] : titles
    .map((m) => { const t = m.t.toLowerCase(); const r = t.startsWith(qq) ? 0 : t.split(/\s+/).some((w) => w.startsWith(qq)) ? 1 : `${t} ${m.cast} ${m.director}`.toLowerCase().includes(qq) ? 2 : -1; return { m, r }; })
    .filter((x) => x.r >= 0).sort((a, b) => a.r - b.r).slice(0, 8).map((x) => x.m);
  const go = (e: React.FormEvent) => { e.preventDefault(); nav({ to: "/browse", search: { q: v.trim() || undefined } }); };
  const soc = Object.entries(settings.socials).filter(([, u]) => u);
  return (
    <div className="min-h-screen bg-background">
      {settings.noticeOn && settings.notice && (
        <div className="bg-primary px-4 py-2 text-center text-xs font-semibold text-primary-foreground sm:text-sm">{settings.notice}</div>
      )}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-display text-3xl tracking-wider text-foreground">
            <img src={logo} alt="m4u logo" width={36} height={36} className="h-9 w-9 rounded-lg" />
            <span>movie<span className="text-primary">tub</span><span className="text-accent">4u</span></span>
          </Link>
          <div className="ml-auto sm:order-last sm:ml-0"><Account /></div>
          <nav className="no-scrollbar order-3 flex w-full gap-5 overflow-x-auto text-sm font-semibold sm:order-none sm:w-auto">
            <Link to="/" className="text-muted-foreground hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>Home</Link>
            <Link to="/browse" search={{ type: "Movie" }} className="text-muted-foreground hover:text-foreground">Movies</Link>
            <Link to="/browse" search={{ type: "Series" }} className="whitespace-nowrap text-muted-foreground hover:text-foreground">Web Series</Link>
            <Link to="/browse" search={{ type: "Anime" }} className="text-muted-foreground hover:text-foreground">Anime</Link>
            <Link to="/request" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>Request</Link>
          </nav>
          <form onSubmit={go} className="relative flex min-w-0 flex-1 sm:max-w-xs">
            <input value={v} onChange={(e) => { setV(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder="Search movies, series…" aria-label="Search"
              className="min-w-0 flex-1 rounded-l-md border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
            <button className="rounded-r-md bg-primary px-4 text-sm font-semibold text-primary-foreground">Search</button>
            {open && hits.length > 0 && (
              <ul className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-md border border-border bg-card shadow-xl">
                {hits.map((m) => (
                  <li key={m.slug}>
                    <Link to="/movie/$slug" params={{ slug: m.slug }} onClick={() => { setOpen(false); setV(""); }} className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-secondary">
                      <span className="truncate font-semibold">{m.t}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{m.type} · {m.y}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4"><AdSlot slot="top" /></div>
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      {settings.telegram && (
        <a href={settings.telegram} target="_blank" rel="noopener" aria-label="Join our Telegram channel" className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-tg px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg hover:opacity-90">
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden><path d="M9.8 15.6 9.4 20c.6 0 .9-.3 1.2-.6l2.9-2.8 6 4.4c1.1.6 1.9.3 2.2-1L24 3.6c.4-1.6-.6-2.3-1.7-1.9L1.2 9.9c-1.5.6-1.5 1.5-.3 1.9l5.4 1.7L18.9 5.6c.6-.4 1.1-.2.7.2"/></svg>
          Join Telegram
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
