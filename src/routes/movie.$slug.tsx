import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Shell } from "@/components/Shell";
import { PosterArt, Row } from "@/components/Poster";
import { grad, isHttpLink, resolveDownloadUrl, seasonTabs, similar, visibleLinks } from "@/lib/movies";
import { catalogQuery, useCatalog } from "@/lib/catalog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useWatchlist } from "@/lib/watchlist";
import { TrailerPlayer } from "@/components/TrailerPlayer";
import { Button } from "@/components/ui/button";
import { Download, Play } from "lucide-react";
import { SITE_ORIGIN } from "@/lib/site-identity";
import { VpnNote } from "@/components/VpnNote";

export const Route = createFileRoute("/movie/$slug")({
  staticData: { sitemap: true },
  loader: async ({ params, context }) => {
    const { titles } = await context.queryClient.ensureQueryData(catalogQuery);
    const m = titles.find((x) => x.slug === params.slug);
    if (!m) throw notFound();
    return m;
  },
  head: ({ loaderData: m, params }) => {
    if (!m) return { meta: [{ title: "Title not found – movietub4u" }, { name: "robots", content: "noindex" }] };
    const title = `${m.t} (${m.y}) ${m.lang} ${m.type} – Cast, Rating, Trailer & Where to Watch | movietub4u`;
    const genres = Array.isArray(m.genres) ? m.genres : [];
    return {
      meta: [
        { title },
        { name: "description", content: `${m.t} (${m.y}) ${genres.join("/")} ${m.type}, ★${m.rating}. ${m.desc} Streaming on ${m.ott}. Cast, trailer aur official links movietub4u par.` },
        { property: "og:title", content: title },
        { property: "og:description", content: m.desc },
        { property: "og:type", content: "video.movie" },
        { property: "og:url", content: `${SITE_ORIGIN}/movie/${params.slug}` },
        ...(m.poster?.startsWith("https://") ? [{ property: "og:image", content: m.poster }, { name: "twitter:image", content: m.poster }] : []),
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: `${SITE_ORIGIN}/movie/${params.slug}` }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify({
        "@context": "https://schema.org", "@type": m.type === "Series" ? "TVSeries" : "Movie", name: m.t, url: `${SITE_ORIGIN}/movie/${params.slug}`, dateCreated: String(m.y), genre: genres, description: m.desc, inLanguage: m.lang,
        director: { "@type": "Person", name: m.director }, actor: m.cast.split(", ").map((n) => ({ "@type": "Person", name: n })),
        aggregateRating: { "@type": "AggregateRating", ratingValue: m.rating, bestRating: 10, ratingCount: 1 },
      }) }],
    };
  },
  component: Detail,
});

function Detail() {
  const m = Route.useLoaderData();
  const genres = Array.isArray(m.genres) ? m.genres : [];
  const navigate = useNavigate();
  const { titles, settings } = useCatalog();
  const links = visibleLinks(m);
  const tabs = seasonTabs(m, titles);
  const [season, setSeason] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => { setSeason(null); setMore(false); }, [m.slug]);
  const cur = tabs.find((t) => t.s === season) ?? tabs.find((t) => t.slug === m.slug) ?? tabs[0];
  const curEps = [...(cur?.eps ?? [])].sort((a, b) => a.e - b.e);
  const shown = more ? curEps : curEps.slice(0, 8);
  useEffect(() => { void supabase.rpc("bump_click", { _slug: m.slug }); }, [m.slug]);
  const report = async () => {
    const { error } = await supabase.from("requests").insert({ kind: "broken", title: `${m.t} (${m.y})`, message: `Link problem on /movie/${m.slug}` });
    if (error) toast.error("Report nahi bhej paaye, dobara try karein"); else toast.success("Shukriya! Hum link jaldi check karenge.");
  };
  const wl = useWatchlist();
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(window.location.href), [m.slug]);
  const rows: [string, string][] = [["Release Date", m.release], ["Language", m.lang], ["Genre", genres.join(", ")], ["Duration", m.dur], ...(m.seasons ? [["Seasons", m.seasons] as [string, string]] : []), ...(m.audio ? [["Audio", m.audio] as [string, string]] : []), ["Director", m.director], ["Starcast", m.cast], ["Available On", m.ott]];
  return (
    <Shell>
      <section className="relative -mx-4 overflow-hidden" style={{ background: m.backdrop ? `center/cover url(${JSON.stringify(m.backdrop)})` : grad(m) }}>
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/30" />
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[240px_1fr]">
          <div className="mx-auto w-48 sm:w-full"><PosterArt m={m} big /></div>
          <div className="min-w-0">
            <nav className="text-xs text-muted-foreground"><Link to="/" search={{ page: undefined }} className="hover:text-foreground">Home</Link> / <Link to="/browse" search={{ type: m.type }} className="hover:text-foreground">{m.type === "Series" ? "Web Series" : m.type === "Anime" ? "Anime" : "Movies"}</Link> / <span className="text-foreground">{m.t}</span></nav>
            <h1 className="mt-3 break-words font-display text-2xl leading-tight sm:text-4xl">{m.t} <span className="text-muted-foreground">({m.y})</span></h1>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {m.upcoming ? <span className="rounded bg-primary px-2 py-1 font-bold text-primary-foreground">Coming Soon</span> : <span className="rounded bg-accent px-2 py-1 font-bold text-accent-foreground">★ {m.rating}/10</span>}
              {m.audio && <span className="rounded bg-primary/20 px-2 py-1 font-semibold text-primary">{m.audio}</span>}
              {m.quality && <span className="rounded bg-secondary px-2 py-1">{m.quality}</span>}
              <span className="rounded bg-secondary px-2 py-1">{m.type}</span>
              <span className="rounded bg-secondary px-2 py-1">{m.dur}</span>
              {genres.map((g) => <Link key={g} to="/browse" search={{ genre: g }} className="rounded border border-border px-2 py-1 hover:border-primary">{g}</Link>)}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              {links.length > 0
                ? <button onClick={() => document.getElementById("download")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="rounded-md bg-ok px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">Watch &amp; Download</button>
                : <span className="rounded-md bg-secondary px-6 py-3 font-semibold text-muted-foreground">⏳ Coming Soon</span>}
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
          {m.shots && m.shots.length > 0 && (
            <>
              <h2 className="mb-3 mt-8 font-display text-2xl tracking-wide">Screenshots</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {m.shots.map((s, i) => <a key={i} href={s} target="_blank" rel="noopener" className="aspect-video overflow-hidden rounded-lg bg-card"><img src={s} alt={`${m.t} screenshot ${i + 1}`} loading="lazy" className="h-full w-full object-cover" /></a>)}
              </div>
            </>
          )}
          <AdSlot />
          <VpnNote settings={settings?.vpnNote} className="mb-5" />
          {tabs.length > 0 && (tabs.length > 1 || cur?.eps.length) && (
            <>
              <h2 className="mb-3 mt-8 font-display text-2xl tracking-wide">Episodes</h2>
              <div className="no-scrollbar mb-3 flex gap-5 overflow-x-auto border-b border-border">
                {tabs.map((t) => <button key={t.s} onClick={() => { if (t.slug !== m.slug) { void navigate({ to: "/movie/$slug", params: { slug: t.slug } }); return; } setSeason(t.s); setMore(false); }} className={`shrink-0 border-b-2 pb-2 text-sm font-semibold ${t.s === cur?.s ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>Season {t.s}</button>)}
              </div>
              <ul className="space-y-3">
                {shown.map((e) => (
                  <li key={`${e.s}-${e.e}`} className="rounded-lg border border-border bg-card p-2.5 text-sm">
                    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 sm:grid-cols-[10rem_minmax(0,1fr)_7.5rem] sm:items-center">
                    {(() => {
                      const watch = isHttpLink(e.watchUrl) ? e.watchUrl.trim() : "";
                      const q = m.quality ?? "";
                      const hd = /2160|4k/i.test(q) ? "4K" : /1080|720|hd/i.test(q) ? "HD" : "";
                      const inner = (<>
                        {e.img ? <img src={e.img} alt={e.title} loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center font-display text-xl text-primary">E{String(e.e).padStart(2, "0")}</span>}
                        {hd && <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] font-bold text-white">{hd}</span>}
                        {e.dur && <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[10px] font-semibold text-white">{e.dur}</span>}
                        {watch && <span className="absolute inset-0 grid place-items-center"><span className="grid size-8 place-items-center rounded-full bg-black/60 text-white transition group-hover:scale-110"><Play aria-hidden="true" className="size-4 fill-current" /></span></span>}
                      </>);
                      const box = "group relative block aspect-video w-full overflow-hidden rounded-md bg-muted";
                      return watch
                        ? <a href={watch} target="_blank" rel="noopener noreferrer" aria-label={`Watch Online episode ${e.e}`} className={box}>{inner}</a>
                        : <div className={box}>{inner}</div>;
                    })()}
                    <div className="min-w-0 flex-1">
                      <b className="line-clamp-2 block text-sm">Ep {String(e.e).padStart(2, "0")}: {e.title || `Episode ${e.e}`}</b>
                      <span className="text-xs text-muted-foreground">S{e.s} E{e.e}{e.date && ` • ${e.date}`}{e.dur && ` • ${e.dur}`}{e.audio && ` • ${e.audio}`}</span>
                    </div>
                    <div className={`col-span-2 grid gap-2 sm:col-span-1 sm:grid-cols-1 ${isHttpLink(e.watchUrl) && isHttpLink(e.url) ? "grid-cols-2" : "grid-cols-1"}`}>
                      {isHttpLink(e.watchUrl) && <Button asChild className="h-9 min-w-0 gap-1 px-2 text-xs bg-watch-online text-watch-online-foreground hover:bg-watch-online/90">
                        <a href={e.watchUrl.trim()} target="_blank" rel="noopener noreferrer" aria-label={`Watch Online episode ${e.e}`}><Play aria-hidden="true" className="size-3.5" />Watch Online</a>
                      </Button>}
                     {isHttpLink(e.url) && <Button asChild variant="destructive" className="h-10 min-w-0 gap-1.5 px-2 text-sm font-semibold shadow-lg shadow-destructive/40">
                        <a href={resolveDownloadUrl(e.url, settings?.domainSwitcher)} target="_blank" rel="noopener noreferrer" aria-label={`Download episode ${e.e}`}><Download aria-hidden="true" className="size-4" />Download{m.quality && !isHttpLink(e.watchUrl) && <span className="ml-1 rounded border border-white/30 bg-black/20 px-1.5 py-0.5 text-[10px] font-bold sm:hidden">{m.quality}</span>}</a>
                      </Button>}
                    </div>
                    </div>
                  </li>
                ))}
              </ul>
              {curEps.length > 8 && <button onClick={() => setMore(!more)} className="mx-auto mt-3 block rounded-full bg-card px-5 py-2 text-sm font-semibold">{more ? "⌃ View Less" : "⌄ View More"}</button>}
            </>
          )}
          {links.length > 0 && (
            <>
              <h2 id="download" className="mb-3 mt-8 scroll-mt-24 font-display text-2xl tracking-wide">Watch &amp; Download</h2>
              <AdSlot slot="download" />
              <div className="space-y-3">
                {links.map((l, k) => (
                  <article key={`${l.label}-${k}`} className="grid grid-cols-[minmax(0,1fr)_7.25rem] items-center gap-3 rounded-lg border border-border bg-card p-3">
                    <div className="min-w-0">
                      <span className="inline-flex max-w-full rounded border border-accent/40 bg-accent/10 px-2 py-1 text-xs font-bold text-accent">{l.quality || m.quality || "Official link"}</span>
                      <h3 className="mt-1 break-words text-sm font-semibold">{l.label}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{[m.audio, l.quality || m.quality].filter(Boolean).join(" · ") || "Official viewing and download options"}</p>
                    </div>
                    <div className="grid gap-2">
                      {isHttpLink(l.watchUrl) && <Button asChild className="h-9 gap-1 px-2 text-xs bg-watch-online text-watch-online-foreground hover:bg-watch-online/90">
                        <a href={l.watchUrl.trim()} target="_blank" rel="noopener noreferrer" aria-label={`Watch Online ${l.label}`}><Play aria-hidden="true" className="size-3.5" />Watch Online</a>
                      </Button>}
                      {isHttpLink(l.url) && <Button asChild variant="destructive" className="h-9 gap-1 px-2 text-xs">
                        <a href={resolveDownloadUrl(l.url, settings?.domainSwitcher)} target="_blank" rel="noopener noreferrer" aria-label={`Download ${l.label}`}><Download aria-hidden="true" className="size-3.5" />Download</a>
                      </Button>}
                    </div>
                  </article>
                ))}
              </div>
              <button onClick={report} className="mt-2 text-xs text-muted-foreground underline hover:text-foreground">Link kaam nahi kar raha? Report karein</button>
              <div className="mt-3 border-l-2 border-accent pl-3 text-xs leading-relaxed text-muted-foreground">
                <p>If a download link does not open, it may be unavailable on your network. Please report it so we can check.</p>
                <p lang="hi" className="mt-1">अगर डाउनलोड लिंक न खुले, तो हो सकता है कि यह आपके नेटवर्क पर उपलब्ध न हो। कृपया जाँच के लिए रिपोर्ट करें।</p>
              </div>
            </>
          )}
          <TrailerPlayer key={m.slug} url={m.trailer} title={m.t} poster={m.backdrop || m.poster} />
          {m.upcoming && <Button asChild variant="outline" className="mt-5"><Link to="/request">Request {m.t}</Link></Button>}
          <h2 className="mb-3 mt-8 font-display text-2xl tracking-wide">Where to Watch</h2>
          <div className="rounded-lg bg-card p-4 text-sm">
            <p><b>{m.t}</b> officially <b className="text-accent">{m.ott}</b> par available hai. Best quality aur creators ko support karne ke liye hamesha official platform par hi dekhein.</p>
          </div>
        </section>
        <aside>
          <h2 className="mb-3 font-display text-2xl tracking-wide">Share</h2>
          <div className="grid gap-2 rounded-lg bg-card p-4">
            <a href={`https://wa.me/?text=${encodeURIComponent(url)}`} target="_blank" rel="noopener" className="rounded-md bg-primary px-4 py-2 text-center text-sm font-semibold text-primary-foreground">Share on WhatsApp</a>
            <a href={`https://t.me/share/url?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener" className="rounded-md bg-tg px-4 py-2 text-center text-sm font-semibold text-primary-foreground">Share on Telegram</a>
            {settings?.telegram && <a href={settings.telegram} target="_blank" rel="noopener" className="rounded-md border border-border px-4 py-2 text-center text-sm font-semibold">Join our Telegram</a>}
            <button onClick={() => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="rounded-md border border-border px-4 py-2 text-sm font-semibold">{copied ? "Link copied ✓" : "Copy link"}</button>
          </div>
        </aside>
      </div>
      <Row title="You May Also Like" items={similar(m, titles)} />
    </Shell>
  );
              }
