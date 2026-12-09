import { createFileRoute, Link } from "@tanstack/react-router";
import { AdSlot } from "@/components/AdSlot";
import { Shell } from "@/components/Shell";
import { PosterCard } from "@/components/Poster";
import { AUDIOS, GENRES, INDUSTRIES, hasGenre, industryOf, langsOf, yearsOf } from "@/lib/movies";
import { useCatalog } from "@/lib/catalog";
import { PaginationControls } from "@/components/PaginationControls";
import { paginateItems } from "@/lib/pagination";
import { SITE_ORIGIN } from "@/lib/site-identity";

type O = string | undefined;
type S = { q?: O; type?: O; genre?: O; lang?: O; year?: O; sort?: O; audio?: O; ind?: O; page?: O };
const str = (v: unknown) => (typeof v === "string" && v ? v : typeof v === "number" ? String(v) : undefined);

export const Route = createFileRoute("/browse")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): S => ({ q: str(s["q"]), type: str(s["type"]), genre: str(s["genre"]), lang: str(s["lang"]), year: str(s["year"]), sort: str(s["sort"]), audio: str(s["audio"]), ind: str(s["ind"]), page: str(s["page"]) }),
  head: () => ({
    meta: [
      { title: "Browse Movies & Web Series by Genre, Language, Year | movietub4u" },
      { name: "description", content: "movietub4u par Hindi, Tamil, Telugu, Malayalam, Punjabi aur English movies aur web series ko genre, language aur year se filter karein." },
      { property: "og:title", content: "Browse Movies & Web Series | movietub4u" },
      { property: "og:description", content: "Genre, language aur year ke hisaab se movies dhundhein." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_ORIGIN}/browse` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/browse` }],
  }),
  component: Browse,
});

function Browse() {
  const s = Route.useSearch();
  const { titles: MOVIES } = useCatalog();
  const LANGS = langsOf(MOVIES), YEARS = yearsOf(MOVIES);
  const nav = Route.useNavigate();
  const set = (k: keyof Omit<S, "page">, v: string) => nav({ search: (p) => ({ ...p, [k]: v || undefined, page: undefined }) });
  let list = MOVIES.filter((m) =>
    (!s.q || `${m.t} ${m.cast} ${m.director}`.toLowerCase().includes(s.q.toLowerCase())) &&
    (!s.type || m.type === s.type) && (!s.genre || hasGenre(m, s.genre)) &&
    (!s.lang || m.lang === s.lang) && (!s.year || String(m.y) === s.year) && (!s.audio || m.audio === s.audio) && (!s.ind || industryOf(m) === s.ind));
  list = [...list].sort((a, b) => (s.sort === "rating" ? b.rating - a.rating : s.sort === "az" ? a.t.localeCompare(b.t) : b.y - a.y));
  const page = paginateItems(list, Number(s.page ?? "1"));
  const title = s.ind && !s.q ? s.ind : s.q ? `Results for “${s.q}”` : s.genre ? `${s.genre} ${s.type === "Series" ? "Series" : "Movies"}` : s.type === "Anime" ? "Anime" : s.type === "Series" ? "Web Series" : s.type === "Movie" ? "Movies" : "All Titles";
  const sel = "rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground";
  return (
    <Shell q={s.q}>
      <div className="pb-4 pt-8">
        <h1 className="font-display text-5xl tracking-wide">{title}</h1>
        <p className="text-sm text-muted-foreground">{list.length} titles</p>
      </div>
      <div className="sticky top-[65px] z-20 -mx-4 flex flex-wrap gap-2 border-y border-border bg-background/90 px-4 py-3 backdrop-blur">
        <select aria-label="Type" className={sel} value={s.type ?? ""} onChange={(e) => set("type", e.target.value)}><option value="">All types</option><option value="Movie">Movies</option><option value="Series">Series</option><option value="Anime">Anime</option></select>
        <select aria-label="Industry" className={sel} value={s.ind ?? ""} onChange={(e) => set("ind", e.target.value)}><option value="">All industries</option>{INDUSTRIES.map((g) => <option key={g}>{g}</option>)}</select>
        <select aria-label="Audio" className={sel} value={s.audio ?? ""} onChange={(e) => set("audio", e.target.value)}><option value="">All audio</option>{AUDIOS.map((g) => <option key={g}>{g}</option>)}</select>
        <select aria-label="Genre" className={sel} value={s.genre ?? ""} onChange={(e) => set("genre", e.target.value)}><option value="">All genres</option>{GENRES.map((g) => <option key={g}>{g}</option>)}</select>
        <select aria-label="Language" className={sel} value={s.lang ?? ""} onChange={(e) => set("lang", e.target.value)}><option value="">All languages</option>{LANGS.map((g) => <option key={g}>{g}</option>)}</select>
        <select aria-label="Year" className={sel} value={s.year ?? ""} onChange={(e) => set("year", e.target.value)}><option value="">All years</option>{YEARS.map((g) => <option key={g}>{g}</option>)}</select>
        <select aria-label="Sort" className={`${sel} ml-auto`} value={s.sort ?? ""} onChange={(e) => set("sort", e.target.value)}><option value="">Newest</option><option value="rating">Top rated</option><option value="az">A–Z</option></select>
      </div>
      <AdSlot />
      {list.length ? (
        <>
          <div className="grid grid-cols-2 gap-5 py-6 sm:grid-cols-4 lg:grid-cols-6">{page.items.map((m) => <PosterCard key={m.slug} m={m} />)}</div>
          <PaginationControls
            currentPage={page.page}
            totalPages={page.totalPages}
            onPageChange={(nextPage) => void nav({ search: (previous) => ({ ...previous, page: nextPage === 1 ? undefined : String(nextPage) }) })}
          />
        </>
      ) : (
        <div className="py-20 text-center">
          <p className="text-lg font-semibold">Koi title nahi mila</p>
          <p className="mt-1 text-sm text-muted-foreground">Filters badal kar ya dusra naam search karke dekhein.</p>
          <Link to="/browse" className="mt-4 inline-block rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">Clear filters</Link>
        </div>
      )}
    </Shell>
  );
}
