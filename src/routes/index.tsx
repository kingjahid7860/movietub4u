import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Shell } from "@/components/Shell";
import { PosterArt, Row } from "@/components/Poster";
import { GENRES, grad, hasGenre } from "@/lib/movies";
import { useCatalog } from "@/lib/catalog";
import { SeasonBadge } from "@/components/SeasonBadge";
import { PaginationControls } from "@/components/PaginationControls";
import { paginateItems } from "@/lib/pagination";
import { TrendingBar } from "@/components/TrendingBar";
import { SITE_CANONICAL, SITE_DESCRIPTION, SITE_NAME, SITE_ORIGIN } from "@/lib/site-identity";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>) => ({
    page: typeof search["page"] === "string" ? search["page"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "movietub4u — Movies, Web Series & Official Watch Links" },
      { name: "description", content: SITE_DESCRIPTION },
      { name: "keywords", content: "movietub4u, movietub4u official, movie tub 4u, movietub 4u, m4u movies, movietub4u anime, movietub4u web series, latest movies 2026, hindi dubbed anime" },
      { property: "og:title", content: "movietub4u — Movies, Web Series & Official Watch Links" },
      { property: "og:description", content: SITE_DESCRIPTION },
      { property: "og:url", content: SITE_CANONICAL },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "movietub4u — Movies, Web Series & Official Watch Links" },
      { name: "twitter:description", content: SITE_DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: SITE_CANONICAL }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, alternateName: [SITE_NAME], url: SITE_CANONICAL, potentialAction: { "@type": "SearchAction", target: `${SITE_ORIGIN}/browse?q={search_term_string}`, "query-input": "required name=search_term_string" } }) },
      { type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_CANONICAL, logo: `${SITE_ORIGIN}/icon-512.png` }) },
    ],
  }),
  component: Index,
});
// Har 30 minute me Trending Now ki list badlegi
const TRENDING_SLOT_MS = 30 * 60 * 1000;
function pickTrending<T extends { slug: string }>(list: T[], slot: number): T[] {
  const pool = [...list.slice(0, 60)];
  let s = slot % 4294967296;
  const rand = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  for (let k = pool.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1));
    [pool[k], pool[j]] = [pool[j]!, pool[k]!];
  }
  return pool.slice(0, 10);
}
function Index() {
  const { titles: MOVIES } = useCatalog();
    const [slot, setSlot] = useState(() => Math.floor(Date.now() / TRENDING_SLOT_MS));
  useEffect(() => {
    const t = setInterval(() => setSlot(Math.floor(Date.now() / TRENDING_SLOT_MS)), 60_000);
    return () => clearInterval(t);
  }, []);
  const { page: pageSearch } = Route.useSearch();
  const navigate = Route.useNavigate();
  const shouldScrollToLatest = useRef(false);
  useEffect(() => {
    if (!shouldScrollToLatest.current) return;
    shouldScrollToLatest.current = false;
    requestAnimationFrame(() => document.getElementById("latest-releases")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [pageSearch]);
  const feat0 = MOVIES.filter((m) => m.featured);
  const feat = feat0.length ? feat0 : MOVIES.slice(0, 5);
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);

  // Auto-scroll har 6 second me
  useEffect(() => { 
    const t = setInterval(() => setI((x) => (x + 1) % feat.length), 6000); 
    return () => clearInterval(t); 
  }, [feat.length]);

  // Mobile Swipe Gesture (OTT platform jaisa)
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchEndY = useRef<number | null>(null);
  const swipedRef = useRef(false);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0]?.clientX ?? null;
    touchStartY.current = e.targetTouches[0]?.clientY ?? null;
    touchEndX.current = null;
    touchEndY.current = null;
    swipedRef.current = false;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0]?.clientX ?? null;
    touchEndY.current = e.targetTouches[0]?.clientY ?? null;
  };

  const onTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diffX = touchStartX.current - touchEndX.current;
    const diffY = (touchStartY.current ?? 0) - (touchEndY.current ?? 0);

    // Horizontal swipe detect karein (vertical scroll ko disturb na karein)
    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      swipedRef.current = true;
      if (diffX > 0) {
        // Left swipe -> Agli movie
        setI((prev) => (prev + 1) % feat.length);
      } else {
        // Right swipe -> Pichli movie
        setI((prev) => (prev - 1 + feat.length) % feat.length);
      }
    }
  };

  const m = feat[i % Math.max(feat.length, 1)];
  if (!m) return <Shell><p className="py-20 text-center text-muted-foreground">Jald hi nayi movies aa rahi hain.</p></Shell>;
  const out = MOVIES.filter((x) => !x.upcoming);
  const latest = [...out].sort((a, b) => b.y - a.y);
  const latestPage = paginateItems(latest, Number(pageSearch ?? "1"));
  const top = [...out].sort((a, b) => b.rating - a.rating).slice(0, 10);

  return (
    <Shell>
      <TrendingBar />
      
      <h1 className="sr-only">movietub4u – Latest Movies aur Web Series</h1>
      <section 
        className="relative -mx-4 overflow-hidden sm:mx-0 sm:mt-6 sm:rounded-2xl touch-pan-y select-none" 
        style={{ background: grad(m) }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <Link 
          to="/movie/$slug" 
          params={{ slug: m.slug }} 
          aria-label={m.t} 
          className="block"
          onClick={(e) => {
            if (swipedRef.current) {
              e.preventDefault();
              swipedRef.current = false;
            }
          }}
        >
          <SeasonBadge movie={m} />
          {(m.backdrop || m.poster) && <img key={m.slug} src={m.backdrop || m.poster} alt="" className="absolute inset-0 h-full w-full object-cover animate-in fade-in duration-700" />}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent sm:bg-gradient-to-r sm:from-background/90 sm:via-background/20 sm:to-transparent" />
          <div className="relative grid min-h-[56vw] items-end gap-8 p-5 sm:min-h-0 sm:grid-cols-[1fr_220px] sm:items-center sm:p-12">
            <div key={m.slug} className="animate-in fade-in duration-700">
              <h2 className="font-display text-3xl sm:text-5xl md:text-6xl leading-tight tracking-wide drop-shadow-lg line-clamp-2">{m.t}</h2>
              <p className="mt-2 text-sm font-semibold text-foreground/90 drop-shadow">{[m.lang, ...(Array.isArray(m.genres) ? m.genres.slice(0, 2) : [])].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="hidden sm:block"><PosterArt m={m} big /></div>
          </div>
        </Link>
        <div className="absolute bottom-3 right-4 flex gap-2 sm:bottom-6 sm:left-12 sm:right-auto z-10">
          {feat.map((f, k) => (
            <button 
              key={f.slug} 
              aria-label={f.t} 
              onClick={(e) => {
                e.stopPropagation();
                setI(k);
              }} 
              className={`h-1.5 rounded-full transition-all ${k === i ? "w-8 bg-primary" : "w-4 bg-foreground/40"}`} 
            />
          ))}
        </div>
      </section>

      <AdSlot />
      <Row title="Trending Now" items={pickTrending(MOVIES, slot)} />
      
      <div id="latest-releases" className="scroll-mt-24">
        <Row grid title="Latest Releases" items={latestPage.items} />
        <PaginationControls
          currentPage={latestPage.page}
          totalPages={latestPage.totalPages}
          onPageChange={(page) => {
            if (page === latestPage.page) return;
            shouldScrollToLatest.current = true;
            void navigate({ search: (previous) => ({ ...previous, page: page === 1 ? undefined : String(page) }) });
          }}
        />
      </div>

      <AdSlot />
      <Row title="Weekend Comedy" items={out.filter((x) => hasGenre(x, "Comedy")).slice(0, 10)} />
      <Row title="Late Night Horror" items={out.filter((x) => hasGenre(x, "Horror")).slice(0, 10)} />
      <Row title="Anime Must-Watch" items={out.filter((x) => x.type === "Anime").sort((a, b) => b.rating - a.rating).slice(0, 10)} />

      <section className="py-6">
        <h2 className="mb-3 flex items-center gap-2 font-display text-2xl tracking-wide"><span className="h-5 w-1 rounded bg-primary" />Browse by Genre</h2>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => <Link key={g} to="/browse" search={{ genre: g }} className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary">{g}</Link>)}
        </div>
      </section>

      {/* Top 10 This Week (Rating wala) ab ekdum sabse neeche hai */}
      <section className="py-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-2xl tracking-wide"><span className="h-5 w-1 rounded bg-primary" />Top 10 This Week</h2>
          {top.length > 3 && <button onClick={() => setAll((v) => !v)} className="text-sm font-semibold text-primary">{all ? "Show Less ‹" : "See All ›"}</button>}
        </div>
        <ol className="divide-y divide-border overflow-hidden rounded-xl bg-card">
          {(all ? top : top.slice(0, 3)).map((x, k) => (
            <li key={x.slug}>
              <Link to="/movie/$slug" params={{ slug: x.slug }} className="flex items-center gap-3 p-3 hover:bg-secondary">
                <span className="w-7 flex-none text-center font-display text-3xl text-primary">{k + 1}</span>
                <div className="relative h-20 w-14 flex-none overflow-hidden rounded-md ring-1 ring-border" style={{ background: grad(x) }}>
                  {x.poster && <img src={x.poster} alt={x.t} loading="lazy" className="h-full w-full object-cover" />}
                  <SeasonBadge movie={x} compact />
                </div>
                <span className="min-w-0 flex-1">
                  <b className="line-clamp-2 block leading-tight">{x.t}</b>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{[x.type, x.lang, x.ott].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="flex-none text-sm font-bold text-accent">★ {x.rating}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </Shell>
  );
}
