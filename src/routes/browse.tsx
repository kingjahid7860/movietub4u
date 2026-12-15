import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { AdSlot } from "@/components/AdSlot";
import { Shell } from "@/components/Shell";
import { PosterCard } from "@/components/Poster";
import { PaginationControls } from "@/components/PaginationControls";
import { SITE_ORIGIN } from "@/lib/site-identity";
import { getBrowsePage } from "@/lib/catalog.functions";

type O = string | undefined;
type S = { q?: O; type?: O; genre?: O; year?: O; ind?: O; page?: O };
const str = (v: unknown) => (typeof v === "string" && v ? v : typeof v === "number" ? String(v) : undefined);

const GENRES = ["Action", "Adventure", "Animation", "Comedy", "Crime", "Documentary", "Drama", "Family", "Fantasy", "Horror", "Romance", "Sci-Fi", "Thriller"];
const YEARS = Array.from({ length: new Date().getFullYear() - 1989 }, (_, i) => String(new Date().getFullYear() - i));

export const Route = createFileRoute("/browse")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): S => ({
    q: str(s["q"]),
    type: str(s["type"]),
    genre: str(s["genre"]),
    year: str(s["year"]),
    ind: str(s["ind"]),
    page: str(s["page"]),
  }),
  loaderDeps: ({ search: { q, type, genre, year, ind, page } }) => ({
    q,
    type,
    genre,
    year,
    ind,
    page: Math.max(1, Number(page ?? 1)),
  }),
  loader: async ({ deps: { q, type, genre, year, ind, page } }) => {
    const browseData = await getBrowsePage({
      data: { q, type, genre, year, ind, page, pageSize: 24 },
    });
    return { browseData };
  },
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
  const { browseData } = Route.useLoaderData();
  const nav = Route.useNavigate();
  const router = useRouter();
  const set = (k: keyof Omit<S, "page">, v: string) =>
    nav({ search: (p) => ({ ...p, [k]: v || undefined, page: undefined }) });

  // Agla page peeche se pehle hi load kar lo
  useEffect(() => {
    const next = browseData.page + 1;
    if (next > browseData.totalPages) return;
    const t = setTimeout(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const r: any = router;
        void Promise.resolve(
          r.preloadRoute({ to: "/browse", search: { ...s, page: String(next) } }),
        ).catch(() => {});
      } catch {
        /* preload fail ho toh koi dikkat nahi */
      }
    }, 400);
    return () => clearTimeout(t);
  }, [browseData.page, browseData.totalPages, s.q, s.type, s.genre, s.year, s.ind]);

  const kind = s.type === "Series" ? "Series" : s.type === "Anime" ? "Anime" : "Movies";
  const title = s.q
    ? `Results for “${s.q}”`
    : s.ind
      ? s.ind
      : s.genre
        ? `${s.genre} ${kind}`
        : s.type === "Anime"
          ? "Anime"
          : s.type === "Series"
            ? "Web Series"
            : s.type === "Movie"
              ? "Movies"
              : "All Titles";

  const sel = "rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground";

  return (
    <Shell q={s.q}>
      <div className="pb-4 pt-8">
        <h1 className="font-display text-5xl tracking-wide">{title}</h1>
        <p className="text-sm text-muted-foreground">{browseData.totalCount.toLocaleString()} titles</p>
      </div>

      <div className="-mx-4 flex flex-wrap gap-2 border-y border-border bg-card/60 px-4 py-3">
        <select aria-label="Type" className={sel} value={s.type ?? ""} onChange={(e) => set("type", e.target.value)}>
          <option value="">All types</option>
          <option value="Movie">Movies</option>
          <option value="Series">Series</option>
          <option value="Anime">Anime</option>
        </select>
        <select aria-label="Genre" className={sel} value={s.genre ?? ""} onChange={(e) => set("genre", e.target.value)}>
          <option value="">All genres</option>
          {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select aria-label="Year" className={sel} value={s.year ?? ""} onChange={(e) => set("year", e.target.value)}>
          <option value="">All years</option>
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <AdSlot />

      {browseData.items.length ? (
        <>
          <div className="grid grid-cols-2 gap-5 py-6 sm:grid-cols-4 lg:grid-cols-6">
            {browseData.items.map((m) => <PosterCard key={m.slug} m={m} />)}
          </div>
          <PaginationControls
            currentPage={browseData.page}
            totalPages={browseData.totalPages}
            onPageChange={(nextPage) => {
              window.scrollTo({ top: 0, behavior: "smooth" });
              void nav({ search: (previous) => ({ ...previous, page: nextPage === 1 ? undefined : String(nextPage) }) });
            }}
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
