import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Shell } from "@/components/Shell";
import { getWatchHome, incrementWatchView, type WatchTitle, type WatchEpisode } from "@/lib/watch.functions";
import { youtubeVideoId } from "@/lib/youtube";

export const Route = createFileRoute("/watch")({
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
  const [activeSlide, setActiveSlide] = useState(0);
  const [muted, setMuted] = useState(true);

  // Active Playing State
  const [activePlayer, setActivePlayer] = useState<WatchTitle | null>(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [currentEpisode, setCurrentEpisode] = useState<WatchEpisode | null>(null);

  // Auto-advance hero carousel every 8 seconds if player is not open
  useEffect(() => {
    if (activePlayer || hero.length <= 1) return;
    const t = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % hero.length);
    }, 8000);
    return () => clearInterval(t);
  }, [hero.length, activePlayer]);

  const currentHero = hero[activeSlide] || null;
  const currentYtId = currentHero?.trailerUrl ? youtubeVideoId(currentHero.trailerUrl) : null;

  const startPlaying = (item: WatchTitle) => {
    setActivePlayer(item);
    void incrementWatchView({ data: { slug: item.slug } });

    if (item.category !== "Movie" && item.episodes && item.episodes.length > 0) {
      const firstSeason = item.episodes[0].s || 1;
      setSelectedSeason(firstSeason);
      // Pick first episode with stream link or just the first episode
      const firstEp = item.episodes.find((x) => x.s === firstSeason) || item.episodes[0];
      setCurrentEpisode(firstEp);
    } else {
      setCurrentEpisode(null);
    }
  };

  // Get unique seasons list for active show
  const availableSeasons = activePlayer?.episodes
    ? Array.from(new Set(activePlayer.episodes.map((ep) => ep.s))).sort((a, b) => a - b)
    : [];

  // Active season's episodes
  const activeSeasonEpisodes = activePlayer?.episodes
    ? activePlayer.episodes.filter((ep) => ep.s === selectedSeason).sort((a, b) => a.e - b.e)
    : [];

  // Next episode logic
  const handleNextEpisode = () => {
    if (!activePlayer?.episodes || !currentEpisode) return;
    const all = activePlayer.episodes.sort((a, b) => a.s - b.s || a.e - b.e);
    const idx = all.findIndex((x) => x.s === currentEpisode.s && x.e === currentEpisode.e);
    if (idx !== -1 && idx + 1 < all.length) {
      const next = all[idx + 1];
      setSelectedSeason(next.s);
      setCurrentEpisode(next);
    }
  };

  // Active video embed link
  const currentStreamUrl =
    activePlayer?.category === "Movie" ? activePlayer.streamUrl : currentEpisode?.streamUrl || "";

  return (
    <Shell>
      <div className="min-h-screen bg-[#0A0A0A] text-foreground pb-24">
        {/* Dedicated OTT Theater Video Player */}
        {activePlayer && (
          <div className="fixed inset-0 z-50 flex flex-col bg-black overflow-y-auto">
            {/* Top Bar */}
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/40 bg-[#0A0A0A] px-4">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className="rounded bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary">
                  {activePlayer.category}
                </span>
                <span className="truncate font-semibold text-sm">{activePlayer.title}</span>
                {currentEpisode && (
                  <span className="text-xs text-muted-foreground">
                    • S{currentEpisode.s} Ep{currentEpisode.e}
                  </span>
                )}
              </div>
              <button
                onClick={() => setActivePlayer(null)}
                className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-foreground hover:bg-primary hover:text-primary-foreground transition"
              >
                ✕ Close
              </button>
            </div>

            {/* Video Player Box (Sticky on mobile top) */}
            <div className="relative aspect-video w-full shrink-0 bg-black">
              {currentStreamUrl ? (
                <iframe
                  src={currentStreamUrl}
                  title={activePlayer.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {activePlayer.category === "Movie"
                      ? "Streaming link not available yet."
                      : `Link coming soon for S${currentEpisode?.s} Ep${currentEpisode?.e}.`}
                  </p>
                  <button
                    onClick={() => setActivePlayer(null)}
                    className="mt-4 rounded bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground"
                  >
                    Go Back
                  </button>
                </div>
              )}
            </div>

            {/* OTT Series Controls & Episodes Bar */}
            {activePlayer.category !== "Movie" && (
              <div className="flex-1 bg-[#0D0D0D] p-4 space-y-4">
                {/* Next Episode Action */}
                <div className="flex items-center justify-between border-b border-border/40 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-foreground">
                      S{currentEpisode?.s} Ep{currentEpisode?.e}: {currentEpisode?.title || `Episode ${currentEpisode?.e}`}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">Tap any episode below to watch instantly</p>
                  </div>
                  <button
                    onClick={handleNextEpisode}
                    className="flex items-center gap-1 rounded-full bg-primary/20 border border-primary/40 px-3 py-1 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground transition"
                  >
                    Next Ep ⏭️
                  </button>
                </div>

                {/* Season Pills */}
                {availableSeasons.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {availableSeasons.map((s) => (
                      <button
                        key={s}
                        onClick={() => setSelectedSeason(s)}
                        className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                          selectedSeason === s
                            ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(239,68,68,0.5)]"
                            : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                        }`}
                      >
                        Season {s}
                      </button>
                    ))}
                  </div>
                )}

                {/* Episode Cards Grid */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                  {activeSeasonEpisodes.map((ep) => {
                    const isPlaying = currentEpisode?.s === ep.s && currentEpisode?.e === ep.e;
                    return (
                      <div
                        key={`${ep.s}-${ep.e}`}
                        onClick={() => setCurrentEpisode(ep)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                          isPlaying
                            ? "border-primary bg-primary/10 shadow-[0_0_15px_rgba(239,68,68,0.3)]"
                            : "border-border/40 bg-card hover:border-primary/60"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold ${
                              isPlaying ? "bg-primary text-primary-foreground animate-pulse" : "bg-secondary text-foreground"
                            }`}
                          >
                            {ep.e}
                          </span>
                          <div>
                            <p className="font-semibold text-xs text-foreground">
                              {ep.title || `Episode ${ep.e}`}
                            </p>
                            <span className="text-[10px] text-muted-foreground">Season {ep.s}</span>
                          </div>
                        </div>

                        {isPlaying ? (
                          <span className="rounded bg-primary px-2 py-0.5 text-[9px] font-extrabold text-primary-foreground">
                            NOW PLAYING
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground hover:text-primary">▶ Play</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Top OTT Widescreen Hero Carousel */}
        {currentHero ? (
          <div className="relative aspect-[16/9] w-full max-h-[70vh] overflow-hidden bg-black sm:aspect-[21/9]">
            {/* Auto-Playing Muted Trailer Preview */}
            {currentYtId ? (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${currentYtId}?autoplay=1&mute=${muted ? "1" : "0"}&controls=0&loop=1&playlist=${currentYtId}&playsinline=1&rel=0`}
                  title="Trailer"
                  className="h-[140%] w-[140%] -translate-x-[20%] -translate-y-[15%] object-cover opacity-80"
                  allow="autoplay; encrypted-media"
                />
              </div>
            ) : currentHero.poster ? (
              <img src={currentHero.poster} alt="" className="h-full w-full object-cover opacity-70" />
            ) : null}

            {/* Gradient Overlays */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/40 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0A] via-transparent to-transparent" />

            {/* Badge & Mute Toggle */}
            <div className="absolute left-4 top-4 right-4 flex items-center justify-between">
              <span className="flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold tracking-wider text-red-400 backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                TRAILER • AUTO-PLAYING
              </span>
              {currentYtId && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-md transition hover:bg-red-600"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted ? "🔇" : "🔊"}
                </button>
              )}
            </div>

            {/* Hero Details & CTA */}
            <div className="absolute bottom-6 left-4 right-4 max-w-xl space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground">
                  {currentHero.badge || "HD"}
                </span>
                <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {currentHero.category}
                </span>
                {currentHero.language && (
                  <span className="text-[11px] text-white/80">{currentHero.language}</span>
                )}
              </div>
              <h1 className="font-display text-3xl font-bold tracking-wide text-white drop-shadow-md sm:text-5xl">
                {currentHero.title}
              </h1>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => startPlaying(currentHero)}
                  className="flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-bold text-primary-foreground shadow-[0_0_20px_rgba(239,68,68,0.8)] transition hover:scale-105 active:scale-95"
                >
                  <span>▶ Watch Now</span>
                </button>
              </div>

              {/* Bottom Swipe Dots */}
              {hero.length > 1 && (
                <div className="flex gap-1.5 pt-3">
                  {hero.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setActiveSlide(i)}
                      className={`h-1.5 rounded-full transition-all ${activeSlide === i ? "w-6 bg-primary" : "w-1.5 bg-white/40"}`}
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
        <div className="space-y-8 px-4 py-6">
          {/* Row 1: Popular Releases */}
          {popular.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-xl tracking-wider text-foreground">POPULAR RELEASES</h2>
                <span className="text-xs font-semibold text-primary">Top 10</span>
              </div>
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                {popular.map((item) => (
                  <div
                    key={item.slug}
                    onClick={() => startPlaying(item)}
                    className="group relative w-32 flex-none cursor-pointer overflow-hidden rounded-xl border border-border/40 bg-card transition hover:border-primary sm:w-40"
                  >
                    <div className="aspect-[2/3] w-full overflow-hidden bg-secondary">
                      {item.poster ? (
                        <img src={item.poster} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs">No Poster</div>
                      )}
                    </div>
                    <span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                      {item.badge}
                    </span>
                    <div className="p-2">
                      <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
                      <p className="text-[10px] text-muted-foreground">{item.category}</p>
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
                <h2 className="font-display text-xl tracking-wider text-foreground">TRENDING TRAILERS</h2>
                <span className="text-xs font-semibold text-primary">Featured</span>
              </div>
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
                {trending.map((item) => (
                  <div
                    key={item.slug}
                    onClick={() => startPlaying(item)}
                    className="group relative w-48 flex-none cursor-pointer overflow-hidden rounded-xl border border-border/40 bg-card transition hover:border-primary sm:w-60"
                  >
                    <div className="aspect-video w-full overflow-hidden bg-secondary">
                      {item.poster ? (
                        <img src={item.poster} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs">Trailer</div>
                      )}
                    </div>
                    <span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-red-400">
                      TRAILER ▶
                    </span>
                    <div className="p-2">
                      <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
                      <p className="text-[10px] text-muted-foreground">{item.category} • {item.language}</p>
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
