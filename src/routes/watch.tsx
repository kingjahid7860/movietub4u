import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Shell } from "@/components/Shell";
import { getWatchHome, incrementWatchView, searchWatchTitles, type WatchTitle, type WatchEpisode } from "@/lib/watch.functions";
import { youtubeVideoId } from "@/lib/youtube";

export const Route = createFileRoute("/watch")({
  validateSearch: (search: Record<string, unknown>) => ({
    play: typeof search.play === "string" ? search.play : undefined,
  }),
  head: () => ({
    meta: [
      { title: "MOVIETUB4U PLAYER – Watch Online HD Movies & Shows" },
      { name: "description", content: "Stream movies, anime and web series online with MOVIETUB4U PLAYER." },
      { property: "og:title", content: "MOVIETUB4U PLAYER" },
    ],
  }),
  loader: async () => {
    return await getWatchHome();
  },
  component: WatchModePage,
});

function WatchModePage() {
  const { hero, popular, trending } = Route.useLoaderData();
  const search = Route.useSearch();
  const nav = useNavigate();
  const playSlug = search.play;

  const [activeSlide, setActiveSlide] = useState(0);
  const [muted, setMuted] = useState(true);

  // Web Series / Anime Episodes Drawer State
  const [selectedSeries, setSelectedSeries] = useState<WatchTitle | null>(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Auto-advance hero carousel every 8 seconds if episode drawer is closed
  useEffect(() => {
    if (selectedSeries || hero.length <= 1) return;
    const t = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % hero.length);
    }, 8000);
    return () => clearInterval(t);
  }, [hero.length, selectedSeries]);

  const currentHero = hero[activeSlide] || null;
  const currentYtId = currentHero?.trailerUrl ? youtubeVideoId(currentHero.trailerUrl) : null;

  // Title click handler: Movie = Direct External Watch Link | Series = Open Episodes Tray
  const handleTitleClick = (item: WatchTitle) => {
    void incrementWatchView({ data: { slug: item.slug } });

    if (item.category === "Movie") {
      if (item.streamUrl) {
        window.open(item.streamUrl, "_blank", "noopener,noreferrer");
      } else {
        setToastMsg(`"${item.title}" ka watch link jaldi hi add kiya jayega!`);
        setTimeout(() => setToastMsg(null), 3500);
      }
    } else {
      // Web Series / Anime -> Open clean Episode list
      setSelectedSeries(item);
      if (item.episodes && item.episodes.length > 0) {
        const firstSeason = item.episodes[0].s || 1;
        setSelectedSeason(firstSeason);
      }
    }
  };

  // Handle click on a specific episode -> Opens stream link in new tab
  const handleEpisodeClick = (ep: WatchEpisode) => {
    if (ep.streamUrl) {
      window.open(ep.streamUrl, "_blank", "noopener,noreferrer");
    } else {
      setToastMsg(`Season ${ep.s} Episode ${ep.e} ka watch link jaldi hi add kiya jayega!`);
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  // Auto-handle ?play=slug coming from search
  useEffect(() => {
    if (!playSlug) return;
    const all = [...hero, ...popular, ...trending];
    const found = all.find((x) => x.slug === playSlug);
    if (found) {
      handleTitleClick(found);
    } else {
      void searchWatchTitles({ data: { q: playSlug } }).then((results) => {
        const item = results.find((x) => x.slug === playSlug) || results[0];
        if (item) {
          handleTitleClick(item as WatchTitle);
        }
      });
    }
  }, [playSlug]);

  const closeSeriesModal = () => {
    setSelectedSeries(null);
    void nav({ to: "/watch", search: { play: undefined } });
  };

  // Unique seasons list
  const availableSeasons = selectedSeries?.episodes
    ? Array.from(new Set(selectedSeries.episodes.map((ep) => ep.s))).sort((a, b) => a - b)
    : [];

  // Episodes of selected season
  const activeSeasonEpisodes = selectedSeries?.episodes
    ? selectedSeries.episodes.filter((ep) => ep.s === selectedSeason).sort((a, b) => a.e - b.e)
    : [];

  return (
    <Shell>
      <div className="-mx-4 -mt-2 space-y-8 pb-12">
        {/* Floating Toast Message */}
        {toastMsg && (
          <div className="fixed top-20 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-primary/50 bg-black/95 px-5 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(239,68,68,0.7)] backdrop-blur-md animate-bounce">
            ⚠️ {toastMsg}
          </div>
        )}

        {/* Web Series & Anime Episodes Modal Tray */}
        {selectedSeries && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4">
            <div className="relative flex max-h-[85vh] w-full max-w-2xl flex-col rounded-t-3xl border border-primary/40 bg-[#0E0E0E] shadow-[0_0_40px_rgba(239,68,68,0.3)] sm:rounded-2xl">
              {/* Top Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-border/40 p-4">
                <div className="flex items-center gap-3 overflow-hidden">
                  <span className="relative h-12 w-9 shrink-0 overflow-hidden rounded-md border border-border/40 bg-secondary">
                    {selectedSeries.poster && (
                      <img src={selectedSeries.poster} alt="" className="h-full w-full object-cover" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                        {selectedSeries.category}
                      </span>
                      {selectedSeries.badge && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {selectedSeries.badge}
                        </span>
                      )}
                    </div>
                    <p className="truncate font-display text-lg font-bold text-white tracking-wide mt-0.5">
                      {selectedSeries.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeSeriesModal}
                  className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-foreground hover:bg-primary hover:text-white transition active:scale-90"
                >
                  ✕ Close
                </button>
              </div>

              {/* Seasons Selector Pills */}
              {availableSeasons.length > 1 && (
                <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-border/30 bg-black/40 px-4 py-2.5 no-scrollbar">
                  {availableSeasons.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSeason(s)}
                      className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition whitespace-nowrap ${
                        selectedSeason === s
                          ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(239,68,68,0.6)]"
                          : "bg-secondary/70 text-muted-foreground hover:text-white"
                      }`}
                    >
                      Season {s}
                    </button>
                  ))}
                </div>
              )}

              {/* Episodes List Grid */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {activeSeasonEpisodes.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Season {selectedSeason} ke episodes jaldi hi upload honge.
                  </p>
                ) : (
                  activeSeasonEpisodes.map((ep) => (
                    <div
                      key={`${ep.s}-${ep.e}`}
                      className="flex items-center justify-between rounded-xl border border-border/40 bg-card/80 p-3 transition hover:border-primary/60"
                    >
                      <div className="flex items-center gap-3 overflow-hidden pr-2">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-display text-sm font-extrabold text-primary border border-primary/20">
                          {ep.e < 10 ? `0${ep.e}` : ep.e}
                        </span>
                        <div className="min-w-0">
                          <p className="line-clamp-1 text-xs font-bold text-white">
                            {ep.title || `Episode ${ep.e}`}
                          </p>
                          <span className="text-[10px] text-muted-foreground">Season {ep.s}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleEpisodeClick(ep)}
                        className="shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-xs font-extrabold text-primary-foreground shadow-[0_0_12px_rgba(239,68,68,0.5)] transition hover:scale-105 active:scale-95"
                      >
                        ▶ Watch Online
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Top OTT Widescreen Hero Banner */}
        {currentHero ? (
          <div className="relative aspect-[16/10] sm:aspect-[21/9] min-h-[380px] sm:min-h-[440px] w-full overflow-hidden rounded-2xl bg-[#0A0A0A] border border-border/30">
            {/* Auto-Playing Muted Trailer Preview */}
            {currentYtId ? (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${currentYtId}?autoplay=1&mute=${muted ? "1" : "0"}&controls=0&loop=1&playlist=${currentYtId}&playsinline=1&rel=0`}
                  title="Trailer"
                  className="h-[140%] w-[140%] -translate-x-[20%] -translate-y-[15%] object-cover opacity-90"
                  allow="autoplay; encrypted-media"
                />
              </div>
            ) : currentHero.poster ? (
              <img src={currentHero.poster} alt="" className="h-full w-full object-cover opacity-85" />
            ) : null}

            {/* Gradient Overlays for crystal clear contrast */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-transparent" />

            {/* Top Bar: Badge & Mute Toggle (Separated from bottom text) */}
            <div className="absolute left-3 top-3 right-3 z-10 flex items-center justify-between">
              <span className="flex items-center gap-1.5 rounded-full bg-black/80 border border-red-500/40 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-red-400 shadow-md backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                TRAILER • AUTO-PLAYING
              </span>
              {currentYtId && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/80 border border-white/20 text-white backdrop-blur-md transition hover:bg-primary active:scale-90"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted ? "🔇" : "🔊"}
                </button>
              )}
            </div>

            {/* Hero Details Card at Bottom */}
            <div className="absolute bottom-4 left-4 right-4 z-10 max-w-xl rounded-xl bg-black/60 p-3.5 backdrop-blur-md border border-white/10 shadow-2xl">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="rounded bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground shadow">
                  {currentHero.badge || "HD"}
                </span>
                <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white">
                  {currentHero.category}
                </span>
                {currentHero.language && (
                  <span className="rounded bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white/90 border border-white/10">
                    {currentHero.language}
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] line-clamp-2 leading-tight">
                {currentHero.title}
              </h1>

              <div className="flex items-center gap-3 pt-2.5">
                <button
                  type="button"
                  onClick={() => handleTitleClick(currentHero)}
                  className="flex items-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-red-700 px-6 py-2.5 text-xs font-extrabold text-white shadow-[0_0_22px_rgba(239,68,68,0.85)] transition hover:scale-105 active:scale-95"
                >
                  <span>{currentHero.category === "Movie" ? "▶ Watch Online" : "📺 View Episodes & Watch"}</span>
                </button>
              </div>

              {/* Bottom Carousel Dots */}
              {hero.length > 1 && (
                <div className="flex gap-1.5 pt-2.5">
                  {hero.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveSlide(i)}
                      className={`h-1.5 rounded-full transition-all ${
                        activeSlide === i ? "w-6 bg-primary shadow-[0_0_8px_rgba(239,68,68,1)]" : "w-1.5 bg-white/40"
                      }`}
                      aria-label={`Slide ${i + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-muted-foreground text-sm">
            No watch titles added yet. Visit Admin Panel ➔ Watch Tab to add one.
          </div>
        )}

        {/* Content Rows */}
        <div className="space-y-8 px-2 sm:px-4 py-4">
          {/* Row 1: Popular Releases */}
          {popular.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-xl tracking-wider text-white">POPULAR RELEASES</h2>
                <span className="text-xs font-bold text-primary">Top Pick</span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                {popular.map((m) => (
                  <div
                    key={m.slug}
                    onClick={() => handleTitleClick(m)}
                    className="group relative w-32 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border/50 bg-card transition hover:border-primary hover:shadow-[0_0_15px_rgba(239,68,68,0.35)] sm:w-40"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-secondary">
                      {m.poster && (
                        <img
                          src={m.poster}
                          alt={m.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )}
                      <span className="absolute left-2 top-2 rounded bg-primary px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow">
                        {m.badge || "HD"}
                      </span>
                    </div>
                    <div className="p-2.5 bg-black/40">
                      <p className="line-clamp-1 font-bold text-xs text-white">{m.title}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{m.category}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Row 2: Trending Trailers */}
          {trending.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-xl tracking-wider text-white">TRENDING TRAILERS</h2>
                <span className="text-xs font-bold text-primary">Featured</span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                {trending.map((m) => (
                  <div
                    key={m.slug}
                    onClick={() => handleTitleClick(m)}
                    className="group relative w-48 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border/50 bg-card transition hover:border-primary hover:shadow-[0_0_15px_rgba(239,68,68,0.35)] sm:w-56"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-secondary">
                      {m.poster && (
                        <img
                          src={m.poster}
                          alt={m.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10 transition">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white shadow-[0_0_12px_rgba(239,68,68,0.8)] transition group-hover:scale-110">
                          ▶
                        </span>
                      </div>
                    </div>
                    <div className="p-2.5 bg-black/40">
                      <p className="line-clamp-1 font-bold text-xs text-white">{m.title}</p>
                      <span className="text-[10px] text-muted-foreground mt-0.5">{m.category}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </Shell>
  );
}
