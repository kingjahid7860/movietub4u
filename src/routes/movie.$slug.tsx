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
    const canonical = `${SITE_ORIGIN}/movie/${params.slug}`;
    const desc = m.desc || `Watch and download ${m.t} (${m.y}) on movietub4u.`;
    return {
      links: [{ rel: "canonical", href: canonical }],
      meta: [
        { title: `${m.t} (${m.y}) | movietub4u` },
        { name: "description", content: desc },
        { property: "og:title", content: `${m.t} (${m.y}) | movietub4u` },
        { property: "og:description", content: desc },
        { property: "og:type", content: "video.movie" },
        { property: "og:url", content: canonical },
        ...(m.backdrop ? [{ property: "og:image", content: m.backdrop }] : []),
        { name: "twitter:card", content: "summary_large_image" },
        ...(m.backdrop ? [{ name: "twitter:image", content: m.backdrop }] : []),
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": m.type === "Series" ? "TVSeries" : "Movie",
            name: m.t,
            url: canonical,
            dateCreated: String(m.y),
            genre: m.genres,
            inLanguage: m.lang,
            description: desc,
            ...(m.poster ? { image: m.poster } : {}),
            ...(m.director ? { director: { "@type": "Person", name: m.director } } : {}),
          }),
        },
      ],
    };
  },
  component: MovieDetail,
});

function MovieDetail() {
  const m = Route.useLoaderData();
  const { titles, settings } = useCatalog();
  const wl = useWatchlist();
  const nav = useNavigate();
  const tabs = seasonTabs(m, titles);
  const curTab = tabs.find((x) => x.slug === m.slug) ?? tabs[0];
  const episodes = curTab?.eps ?? m.episodes ?? [];
  const [curSeason, setCurSeason] = useState<number>(() => curTab?.s ?? episodes[0]?.s ?? 1);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (curTab && curTab.s !== curSeason) setCurSeason(curTab.s);
  }, [m.slug, curTab?.s]);

  const onSeasonChange = (s: number) => {
    const target = tabs.find((t) => t.s === s);
    if (target && target.slug !== m.slug) {
      nav({ to: "/movie/$slug", params: { slug: target.slug } });
    } else {
      setCurSeason(s);
    }
  };

  const curEps = episodes.filter((e) => e.s === curSeason);
  const shownEps = more ? curEps : curEps.slice(0, 8);
  const links = visibleLinks(m);
  const seasons = [...new Set(episodes.map((e) => e.s))].sort((a, b) => a - b);
  const availableTabs = tabs.length > 0 ? tabs.map((t) => t.s) : seasons;

  return (
    <Shell>
      <article className="mx-auto max-w-5xl px-4 py-8">
        <div className="grid gap-8 md:grid-cols-[280px_1fr]">
          <div className="mx-auto w-full max-w-[280px]">
            <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-border shadow-2xl">
              <PosterArt movie={m} />
            </div>
          </div>
          <div>
            <h1 className="font-display text-4xl sm:text-5xl tracking-wide">{m.t}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{m.y} • {m.lang} • {m.type} • ★ {m.rating || "—"}</p>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{m.desc}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded bg-secondary px-2 py-1">{m.dur}</span>
              {m.genres.map((g) => <Link key={g} to="/browse" search={{ genre: g }} className="rounded border border-border px-2 py-1 hover:border-primary">{g}</Link>)}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              {links.length > 0
                ? <button onClick={() => document.getElementById("download")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="rounded-md bg-ok px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">Watch &amp; Download</button>
                : <span className="rounded-md bg-secondary px-6 py-3 font-semibold text-muted-foreground">⏳ Coming Soon</span>}
              <button onClick={() => wl.toggle(m.slug)} className="rounded-md border border-border bg-background/40 px-6 py-3 font-semibold hover:bg-background/70">{wl.has(m.slug) ? "✓ In Watchlist" : "+ Watchlist"}</button>
            </div>
          </div>
        </div>

        {m.trailer && (
          <div className="mt-8">
            <TrailerPlayer url={m.trailer} title={`${m.t} Official Trailer`} backdrop={m.backdrop} />
          </div>
        )}

        {m.shots && m.shots.length > 0 && (
          <div className="mt-8">
            <h2 className="mb-3 font-display text-2xl tracking-wide">Screenshots</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {m.shots.map((s, i) => (
                <img key={i} src={s} alt={`${m.t} screenshot ${i + 1}`} loading="lazy" className="aspect-video w-full rounded-lg border border-border object-cover" />
              ))}
            </div>
          </div>
        )}

        <AdSlot slot="middle" />

        <VpnNote settings={settings?.vpnNote} className="mb-5" />

        {episodes.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 font-display text-2xl tracking-wide">Episodes</h2>
            {availableTabs.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {availableTabs.map((s) => (
                  <button key={s} onClick={() => onSeasonChange(s)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${s === curSeason ? "bg-primary text-primary-foreground" : "bg-card border border-border hover:border-primary"}`}>
                    Season {s}
                  </button>
                ))}
              </div>
            )}
            <ul className="space-y-2">
              {shownEps.map((e) => (
                <li key={`${e.s}-${e.e}`} className="rounded-lg border border-border bg-card p-3">
                  <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[auto_1fr_auto]">
                    <div className="flex items-center gap-2 sm:contents">
                      {e.img && <img src={e.img} alt="" loading="lazy" className="h-12 w-20 flex-none rounded object-cover sm:h-14 sm:w-24" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <b className="line-clamp-2 block text-sm">Ep {String(e.e).padStart(2, "0")}: {e.title || `Episode ${e.e}`}</b>
                      <span className="text-xs text-muted-foreground">S{e.s} E{e.e}{e.date && ` • ${e.date}`}{e.dur && ` • ${e.dur}`}{e.audio && ` • ${e.audio}`}</span>
                    </div>
                    <div className={`col-span-2 grid gap-2 sm:col-span-1 sm:grid-cols-1 ${isHttpLink(e.watchUrl) && isHttpLink(e.url) ? "grid-cols-2" : "grid-cols-1"}`}>
                      {isHttpLink(e.watchUrl) && <Button asChild className="h-9 min-w-0 gap-1 px-2 text-xs bg-watch-online text-watch-online-foreground hover:bg-watch-online/90">
                        <a href={e.watchUrl.trim()} target="_blank" rel="noopener noreferrer" aria-label={`Watch Online episode ${e.e}`}><Play aria-hidden="true" className="size-3.5" />Watch Online</a>
                      </Button>}
                      {isHttpLink(e.url) && <Button asChild variant="destructive" className="h-9 min-w-0 gap-1 px-2 text-xs">
                        <a href={resolveDownloadUrl(e.url, settings?.domainSwitcher)} target="_blank" rel="noopener noreferrer" aria-label={`Download episode ${e.e}`}><Download aria-hidden="true" className="size-3.5" />Download</a>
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
                    <p className="truncate font-semibold text-sm">{l.label}</p>
                    {l.quality && <span className="text-xs text-muted-foreground">{l.quality}</span>}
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
          </>
        )}

        <div className="mt-12">
          <Row title="You Might Also Like" movies={similar(m, titles, 6)} />
        </div>
      </article>
    </Shell>
  );
            }
