import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { PosterCard } from "@/components/Poster";
import { useCatalog } from "@/lib/catalog";
import { useWatchlist } from "@/lib/watchlist";

export const Route = createFileRoute("/watchlist")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "My Watchlist | movietub4u" },
      { name: "description", content: "movietub4u par save ki gayi aapki movies aur web series." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "My Watchlist | movietub4u" },
      { property: "og:description", content: "Aapki saved movies aur web series." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Watchlist,
});

function Watchlist() {
  const { list } = useWatchlist();
  const { titles: MOVIES } = useCatalog();
  const items = list.map((s) => MOVIES.find((m) => m.slug === s)).filter((m) => !!m);
  return (
    <Shell>
      <h1 className="pb-2 pt-8 font-display text-5xl tracking-wide">My Watchlist</h1>
      {items.length ? (
        <div className="grid grid-cols-2 gap-5 py-6 sm:grid-cols-4 lg:grid-cols-6">{items.map((m) => <PosterCard key={m.slug} m={m} />)}</div>
      ) : (
        <div className="py-20 text-center">
          <p className="text-lg font-semibold">Aapki watchlist khaali hai</p>
          <p className="mt-1 text-sm text-muted-foreground">Kisi bhi movie par “+ Watchlist” dabakar use yahan save karein.</p>
          <Link to="/browse" className="mt-4 inline-block rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">Browse titles</Link>
        </div>
      )}
    </Shell>
  );
}
