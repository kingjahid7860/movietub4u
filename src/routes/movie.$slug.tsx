import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { MOVIES, grad } from "@/lib/movies";

export const Route = createFileRoute("/movie/$slug")({
  loader: ({ params }) => {
    const m = MOVIES.find((x) => x.slug === params.slug);
    if (!m) throw notFound();
    return m;
  },
  head: ({ loaderData: m, params }) => {
    if (!m) return { meta: [{ title: "Not found – movietub4u" }] };
    const title = `${m.t} (${m.y}) ${m.lang} – Trailer & Where to Watch | movietub4u`;
    return {
      meta: [
        { title },
        { name: "description", content: `${m.t} (${m.y}) ${m.cat} ${m.type}: ${m.desc} Cast, duration, trailer aur official links movietub4u par.` },
        { property: "og:title", content: title },
        { property: "og:description", content: m.desc },
        { property: "og:type", content: "video.movie" },
        { property: "og:url", content: `/movie/${params.slug}` },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: `/movie/${params.slug}` }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": m.type === "Series" ? "TVSeries" : "Movie", name: m.t, dateCreated: String(m.y), genre: m.cat, description: m.desc, actor: m.cast.split(", ").map((n) => ({ "@type": "Person", name: n })) }) }],
    };
  },
  component: Detail,
});

function Detail() {
  const m = Route.useLoaderData();
  const rows: [string, string][] = [["Name", `${m.t} (${m.y})`], ["Genre", m.cat], ["Duration", m.dur], ["Release", String(m.y)], ["Language", m.lang], ["Starcast", m.cast], ["Description", m.desc]];
  return (
    <Shell>
      <article className="bg-card">
        <Link to="/" search={{}} className="m-3 inline-block rounded border border-border px-3 py-1 text-primary">← Back</Link>
        <h1 className="bg-muted p-3 text-center text-lg font-bold text-primary">{m.t} ({m.y}) ({m.lang})</h1>
        <div className="mx-auto my-3 flex aspect-[2/3] w-3/5 max-w-64 items-end justify-center rounded-md p-4 text-center font-display text-3xl font-black text-primary-foreground" style={{ background: grad(m) }}>{m.t}</div>
        {rows.map(([k, v]) => <div key={k} className="border-t border-border p-3"><b>{k}:</b> <span className="text-accent">{v}</span></div>)}
        <h2 className="border-y border-border p-2 text-center font-bold text-primary">Trailer, Watch & Download</h2>
        <div className="flex flex-wrap gap-2 p-3">
          {m.dl && <a href={m.dl} target="_blank" rel="noopener" className="w-full rounded bg-accent p-4 text-center text-lg font-bold text-accent-foreground">⬇ Download (Official)</a>}
          {m.watch.map(([l, u]) => <a key={l} href={u} target="_blank" rel="noopener" className="rounded bg-ok px-4 py-2 text-sm font-bold text-primary-foreground">{l}</a>)}
        </div>
      </article>
    </Shell>
  );
}
