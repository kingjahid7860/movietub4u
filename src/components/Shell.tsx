import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import logo from "@/assets/m4u-logo.png";

const NAV = [
  { l: "Home", s: {} },
  { l: "Movies", s: { type: "Movie" } },
  { l: "Web Series", s: { type: "Series" } },
] as const;

export function Shell({ children, q = "" }: { children: ReactNode; q?: string | undefined }) {
  const [v, setV] = useState(q);
  const nav = useNavigate();
  const go = (e: React.FormEvent) => { e.preventDefault(); nav({ to: "/browse", search: { q: v.trim() || undefined } }); };
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-display text-3xl tracking-wider text-foreground">
            <img src={logo} alt="m4u logo" width={36} height={36} className="h-9 w-9 rounded-lg" />
            <span>movie<span className="text-primary">tub</span><span className="text-accent">4u</span></span>
          </Link>
          <nav className="order-3 flex w-full gap-5 text-sm font-semibold sm:order-none sm:w-auto">
            {NAV.map((n) => (
              <Link key={n.l} to={n.l === "Home" ? "/" : "/browse"} search={n.l === "Home" ? undefined : n.s}
                className="text-muted-foreground hover:text-foreground" activeOptions={{ exact: true, includeSearch: true }}
                activeProps={{ className: "text-foreground" }}>{n.l}</Link>
            ))}
            <Link to="/watchlist" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>Watchlist</Link>
          </nav>
          <form onSubmit={go} className="ml-auto flex min-w-0 flex-1 sm:max-w-xs">
            <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Search movies, series…" aria-label="Search"
              className="min-w-0 flex-1 rounded-l-md border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
            <button className="rounded-r-md bg-primary px-4 text-sm font-semibold text-primary-foreground">Search</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <footer className="mt-12 border-t border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
          <div>
            <p className="font-display text-2xl tracking-wider">movie<span className="text-primary">tub</span><span className="text-accent">4u</span></p>
            <p className="mt-2 text-sm text-muted-foreground">Your guide to the latest Bollywood, South and Hollywood movies and web series — reviews, trailers and where to watch them officially.</p>
          </div>
          <div className="text-sm">
            <p className="mb-2 font-semibold text-foreground">Explore</p>
            <ul className="space-y-1 text-muted-foreground">
              <li><Link to="/browse" search={{ type: "Movie" }} className="hover:text-foreground">Movies</Link></li>
              <li><Link to="/browse" search={{ type: "Series" }} className="hover:text-foreground">Web Series</Link></li>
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
