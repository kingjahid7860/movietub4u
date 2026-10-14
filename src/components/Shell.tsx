import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

export function Shell({ children, q = "" }: { children: ReactNode; q?: string | undefined }) {
  const [v, setV] = useState(q);
  const nav = useNavigate();
  const go = () => nav({ to: "/", search: { q: v.trim() || undefined, c: undefined } });
  return (
    <div className="mx-auto min-h-screen max-w-2xl bg-background">
      <header className="bg-primary p-3">
        <Link to="/" search={{}} className="block py-2 text-center font-display text-3xl font-black tracking-wide text-primary-foreground">
          movie<span className="text-highlight">tub4u</span>
        </Link>
        <div className="flex gap-2">
          <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()}
            placeholder="Movie ya series search karein" aria-label="Search"
            className="min-w-0 flex-1 rounded border border-border bg-card p-2 text-foreground" />
          <button onClick={go} className="rounded bg-secondary px-4 text-secondary-foreground">Search</button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="p-5 text-center text-sm text-muted-foreground">
        © 2026 movietub4u — trailers aur official streaming links ke saath movie guide.
      </footer>
    </div>
  );
}
