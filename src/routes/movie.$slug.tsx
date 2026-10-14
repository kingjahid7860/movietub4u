import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Shell } from "@/components/Shell";
import { PosterArt, Row } from "@/components/Poster";
import { MOVIES, TELEGRAM_URL, grad, similar, trailerUrl } from "@/lib/movies";
import { useWatchlist } from "@/lib/watchlist";

export const Route = createFileRoute("/movie/$slug")({
  loader: ({ params }) => {
    const m = MOVIES.find((x) => x.slug === params.slug);
    if (!m) throw notFound();
    return m;
  },
  head: ({ loaderData: m, params }) => {
    if (!m) return { meta: [{ title: "Title not found – movietub4u" }, { name: "robots", content: "noindex" }] };
    const title = `${m.t} (${m.y}) ${m.lang} ${m.type} – Cast, Rating, Trailer & Where to Watch | movietub4u`;
    return {
      meta: [
        { title },
        { name: "description", content: `${m.t} (${m.y}) ${m.genres.join("/")} ${m.type}, ★${m.rating}. ${m.desc} Streaming on ${m.ott}. Cast, trailer aur official links movietub4u par.` },
        { property: "og:title", content: title },
        { property: "og:description", content: m.desc },
        { property: "og:type", content: "video.movie" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: `/movie/${params.slug}` }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify({
        "@context": "https://schema.org", "@type": m.type === "Series" ? "TVSeries" : "Movie", name: m.t, dateCreated: String(m.y), genre: m.genres, description: m.desc, inLanguage: m.lang,
        director: { "@type": "Person", name: m.director }, actor: m.cast.split(", ").map((n) => ({ "@type": "Person", name: n })),
        aggregateRating: { "@type": "AggregateRating", ratingValue: m.rating, bestRating: 10, ratingCount: 1 },
      }) }],
    };
  },
  component: Detail,
});

function Detail() {
  const m = Route.useLoaderData();
  const wl = useWatchlist();
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(window.location.href), [m.slug]);
  const text = encodeURIComponent(`${m.t} (${m.y}) – movietub4u par dekhein: ${url}`);
  const rows: [string, string][] = [["Release Date", m.release], ["Language", m.lang], ["Genre", m.genres.join(", ")], ["Duration", m.dur], ...(m.seasons ? [["Seasons", m.seasons] as [string, string]] : []), ...(m.audio ? [["Audio", m.audio] as [string, string]] : []), ["Director", m.director], ["Starcast", m.cast], ["Available On", m.ott]];
  return (
    <Shell>
      <section className="relative -mx-4 overflow-hidden" style={{ background: grad(m) }}>
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/30" />
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[240px_1fr]">
          <div className="mx-auto w-48 sm:w-full"><PosterArt m={m} big /></div>
          <div>
            <nav className="text-xs text-muted-foreground"><Link to="/" className="hover:text-foreground">Home</Link> / <Link to="/browse" search={{ type: m.type }} className="hover:text-foreground">{m.type === "Series" ? "Web Series" : m.type === "Anime" ? "Anime" : "Movies"}</Link> / <span className="text-foreground">{m.t}</span></nav>
            <h1 className="mt-3 font-display text-5xl leading-none tracking-wide sm:text-6xl">{m.t} <span className="text-muted-foreground">({m.y})</span></h1>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {m.upcoming ? <span className="rounded bg-primary px-2 py-1 font-bold text-primary-foreground">Coming Soon</span> : <span className="rounded bg-accent px-2 py-1 font-bold text-accent-foreground">★ {m.rating}/10</span>}
              {m.audio && <span className="rounded bg-primary/20 px-2 py-1 font-semibold text-primary">{m.audio}</span>}
              {m.quality && <span className="rounded bg-secondary px-2 py-1">{m.quality}</span>}
              <span className="rounded bg-secondary px-2 py-1">{m.type}</span>
              <span className="rounded bg-secondary px-2 py-1">{m.dur}</span>
              {m.genres.map((g) => <Link key={g} to="/browse" search={{ genre: g }} className="rounded border border-border px-2 py-1 hover:border-primary">{g}</Link>)}
            </div>
            <p className="mt-5 max-w-2xl text-lg text-foreground/90">{m.desc}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {m.dl && <a href={m.dl} target="_blank" rel="noopener" className="rounded-md bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">⬇ Download (Official App)</a>}
              {m.watch.map(([l]) => <a key={l} href={trailerUrl(m)} target="_blank" rel="noopener" className="rounded-md bg-ok px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">▶ {l}</a>)}
              <button onClick={() => wl.toggle(m.slug)} className="rounded-md border border-border bg-background/40 px-6 py-3 font-semibold hover:bg-background/70">{wl.has(m.slug) ? "✓ In Watchlist" : "+ Watchlist"}</button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-8 py-8 lg:grid-cols-[1fr_300px]">
        <section>
          <h2 className="mb-3 font-display text-2xl tracking-wide">Details</h2>
          <dl className="divide-y divide-border overflow-hidden rounded-lg bg-card">
            {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[130px_1fr] gap-3 p-3 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>)}
          </dl>
          <AdSlot />
          <h2 className="mb-3 mt-8 font-display text-2xl tracking-wide">Where to Watch</h2>
          <div className="rounded-lg bg-card p-4 text-sm">
            <p><b>{m.t}</b> officially <b className="text-accent">{m.ott}</b> par available hai. Best quality aur creators ko support karne ke liye hamesha official platform par hi dekhein.</p>
          </div>
        </section>
        <aside>
          <h2 className="mb-3 font-display text-2xl tracking-wide">Share</h2>
          <div className="grid gap-2 rounded-lg bg-card p-4">
            <a href={`https://wa.me/?text=${text}`} target="_blank" rel="noopener" className="rounded-md bg-ok px-4 py-2 text-center text-sm font-semibold text-primary-foreground">WhatsApp</a>
            <a href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(m.t)}`} target="_blank" rel="noopener" className="rounded-md bg-secondary px-4 py-2 text-center text-sm font-semibold">Telegram</a>
            <a href={TELEGRAM_URL} target="_blank" rel="noopener" className="rounded-md bg-tg px-4 py-2 text-center text-sm font-semibold text-primary-foreground">Join our Telegram</a>
            <button onClick={() => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="rounded-md border border-border px-4 py-2 text-sm font-semibold">{copied ? "Link copied ✓" : "Copy link"}</button>
          </div>
        </aside>
      </div>
      <Row title="You May Also Like" items={similar(m)} />
    </Shell>
  );
}
