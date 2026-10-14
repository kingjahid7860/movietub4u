import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { CATS, MOVIES, grad } from "@/lib/movies";

type S = { q?: string | undefined; c?: string | undefined };

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): S => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    c: typeof s["c"] === "string" ? s["c"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "movietub4u – Latest Movies & Web Series Guide (Hindi, Tamil, Telugu)" },
      { name: "description", content: "movietub4u par latest Bollywood, South aur Hollywood movies aur web series ki details, trailer aur official watch links paayein." },
      { name: "keywords", content: "movietub4u, movietub4u movies, movietub4u web series, latest movies 2026, hindi movies" },
      { property: "og:title", content: "movietub4u – Movies & Web Series Guide" },
      { property: "og:description", content: "Latest movies aur web series ki details, trailer aur official watch links." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "movietub4u", alternateName: ["MovieTub4u", "movie tub 4u"], url: "/" }) }],
  }),
  component: Index,
});

function Index() {
  const { q, c = "Home" } = Route.useSearch();
  const list = MOVIES.filter((m) => (c === "Home" || m.type === c || m.cat === c) && (!q || m.t.toLowerCase().includes(q.toLowerCase())));
  return (
    <Shell q={q}>
      <h1 className="sr-only">movietub4u – Latest Movies aur Web Series</h1>
      <nav className="flex overflow-x-auto border-b border-border bg-card">
        {CATS.map((x) => (
          <Link key={x} to="/" search={{ c: x === "Home" ? undefined : x }}
            className={`flex-none border-b-4 px-4 py-2 text-sm font-bold ${x === c ? "border-accent text-foreground" : "border-transparent text-primary"}`}>{x}</Link>
        ))}
      </nav>
      <h2 className="border-y border-border bg-card p-2 text-center font-bold text-primary">Latest {c === "Home" ? "Releases" : c}</h2>
      {list.length ? list.map((m) => (
        <Link key={m.slug} to="/movie/$slug" params={{ slug: m.slug }} className="flex items-center gap-3 border-b border-border bg-card p-3">
          <div className="flex h-[72px] w-[54px] flex-none items-end justify-center rounded p-1 text-center text-[9px] font-bold text-primary-foreground" style={{ background: grad(m) }}>{m.t}</div>
          <div>
            <h3 className="mb-1 font-semibold text-accent">{m.t} ({m.y}) ({m.lang})</h3>
            <span className="rounded bg-tag px-2 py-0.5 text-xs font-bold text-primary-foreground">{m.type} · {m.cat}</span>
          </div>
        </Link>
      )) : <p className="p-6 text-center text-muted-foreground">Kuch nahi mila. Dusra naam try karein.</p>}
    </Shell>
  );
}
