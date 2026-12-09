import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { grad, type Movie } from "@/lib/movies";
import { SeasonBadge } from "./SeasonBadge";

export function PosterArt({ m, big = false }: { m: Movie; big?: boolean }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg ring-1 ring-border" style={{ background: grad(m) }}>
      {/* Netflix-style glowing shimmer pulse jab tak image load ho rahi ho */}
      {m.poster && !loaded && (
        <div className="absolute inset-0 z-0 animate-pulse bg-secondary/80">
          <div className="absolute inset-0 bg-gradient-to-t from-background/40 to-transparent" />
        </div>
      )}

      {m.poster ? (
        <img
          src={m.poster}
          alt={`${m.t} poster`}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,oklch(1_0_0/0.18),transparent_55%)]" />
      )}

      <span className="absolute left-2 top-2 rounded bg-background/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-foreground">{m.ott}</span>
      {m.upcoming ? <span className="absolute right-2 top-2 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">SOON</span> : <span className="absolute right-2 top-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">★ {m.rating.toFixed(1)}</span>}
      {m.audio && <span className="absolute left-2 top-8 rounded bg-primary/90 px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">{m.audio}</span>}
      <SeasonBadge movie={m} />
      {m.quality && <span className="absolute bottom-12 right-2 rounded bg-secondary/90 px-1.5 py-0.5 text-[10px] font-bold text-secondary-foreground">{m.quality}</span>}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent p-3 pt-10">
        <p className={`${m.poster ? "sr-only" : ""} font-display leading-none tracking-wide text-foreground ${big ? "text-4xl" : "text-xl"}`}>{m.t}</p>
        <p className="mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">{m.type} · {m.y}</p>
      </div>
    </div>
  );
}

export function PosterCard({ m }: { m: Movie }) {
  return (
    <Link to="/movie/$slug" params={{ slug: m.slug }} className="group block">
      <div className="transition-transform duration-300 group-hover:-translate-y-1"><PosterArt m={m} /></div>
      <p className="mt-2 truncate text-sm font-semibold text-foreground group-hover:text-primary">{m.t}</p>
      <p className="text-xs text-muted-foreground">{m.lang} · {Array.isArray(m.genres) ? m.genres[0] ?? "" : ""}</p>
    </Link>
  );
}

export function Row({ title, items, grid = false }: { title: string; items: Movie[]; grid?: boolean }) {
  if (!items.length) return null;
  return (
    <section className="py-6">
      <h2 className="mb-3 flex items-center gap-2 font-display text-2xl tracking-wide text-foreground">
        <span className="h-5 w-1 rounded bg-primary" />{title}
      </h2>
      {grid ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((m) => <PosterCard key={m.slug} m={m} />)}
        </div>
      ) : (
        <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4">
          {items.map((m) => <div key={m.slug} className="w-36 flex-none sm:w-44"><PosterCard m={m} /></div>)}
        </div>
      )}
    </section>
  );
}
