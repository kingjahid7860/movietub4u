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

  // OTT JioHotstar Detail View State
  const [activeDetail, setActiveDetail] = useState<WatchTitle | null>(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [detailMuted, setDetailMuted] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Auto-advance hero carousel every 8 seconds if details screen is closed
  useEffect(() => {
    if (activeDetail || hero.length <= 1) return;
    const t = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % hero.length);
    }, 8000);
    return () => clearInterval(t);
  }, [hero.length, activeDetail]);

  const currentHero = hero[activeSlide] || null;
  const currentYtId = currentHero?.trailerUrl ? youtubeVideoId(currentHero.trailerUrl) : null;

  // Open OTT Detail View
  const handleOpenDetail = (item: WatchTitle) => {
    void incrementWatchView({ data: { slug: item.slug } });
    setActiveDetail(item);
    if (item.episodes && item.episodes.length > 0) {
      const firstSeason = item.episodes[0].s || 1;
      setSelectedSeason(firstSeason);
    }
  };

  const closeDetail = () => {
    setActiveDetail(null);
    void nav({ to: "/watch", search: { play: undefined } });
  };

  // Direct External Watch Link
  const handlePlayStream = (url?: string, label?: string) => {
    if (url && url.trim()) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      setToastMsg(`"${label || "इस टाइटल"}" का ऑनलाइन लिंक जल्द ही जोड़ा जाएगा!`);
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  // Direct Jump to Download Page
  const handleJumpToDownload = (item: WatchTitle) => {
    if (item.downloadSlug && item.downloadSlug.trim()) {
      // Direct linked slug
      void nav({ to: `/movie/${item.downloadSlug.trim()}` as any });
    } else {
      // Smart Auto-match on download site by title
      void nav({ to: "/browse", search: { q: item.title } });
    }
  };

  // Auto-handle ?play=slug coming from search
  useEffect(() => {
    if (!playSlug) return;
    const all = [...hero, ...popular, ...trending];
    const found = all.find((x) => x.slug === playSlug);
    if (found) {
      handleOpenDetail(found);
    } else {
      void searchWatchTitles({ data: { q: playSlug } }).then((results) => {
        const item = results.find((x) => x.slug === playSlug) || results[0];
        if (item) {
          handleOpenDetail(item as WatchTitle);
        }
      });
    }
  }, [playSlug]);

  const availableSeasons = activeDetail?.episodes
    ? Array.from(new Set(activeDetail.episodes.map((ep) => ep.s))).sort((a, b) => a - b)
    : [];

  const activeSeasonEpisodes = activeDetail?.episodes
    ? activeDetail.episodes.filter((ep) => ep.s === selectedSeason).sort((a, b) => a.e - b.e)
    : [];

  const detailYtId = activeDetail?.trailerUrl ? youtubeVideoId(activeDetail.trailerUrl) : null;

  return (
    <Shell>
      <div className="-mx-4 -mt-2 space-y-8 pb-12">
        {/* Floating Toast Message */}
        {toastMsg && (
          <div className="fixed top-20 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-primary/50 bg-black/95 px-5 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(239,68,68,0.7)] backdrop-blur-md animate-bounce">
            ⚠️ {toastMsg}
          </div>
        )}

        {/* ======================================================== */}
        {/* JIOHOTSTAR / OTT DETAILS VIEW (MODAL OVERLAY) */}
        {/* ======================================================== */}
        {activeDetail && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/95 backdrop-blur-xl sm:p-4 sm:flex sm:items-center sm:justify-center">
            <div className="relative flex min-h-screen sm:min-h-0 w-full max-w-3xl flex-col bg-[#0A0A0A] sm:rounded-2xl border border-border/40 shadow-2xl overflow-hidden my-auto">
              
              {/* 1. TOP 16:9 CLEAN WIDESCREEN AUTO-PLAYING TRAILER */}
              <div className="relative aspect-video w-full bg-black overflow-hidden shrink-0">
                {/* Fallback HD Poster Backdrop - never shows black or broken box */}
                {activeDetail.poster && (
                  <img
                    src={activeDetail.poster}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover opacity-80"
                  />
                )}

                {/* Auto-Playing Clean Video Trailer (NO text overlaying video!) */}
                {detailYtId ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${detailYtId}?autoplay=1&mute=${detailMuted ? "1" : "0"}&controls=1&loop=1&playlist=${detailYtId}&playsinline=1&rel=0`}
                    title="Trailer"
                    className="relative z-10 h-full w-full object-cover"
                    allow="autoplay; encrypted-media; fullscreen"
                  />
                ) : null}

                {/* Top Floating Controls: Mute Toggle & Close */}
                <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                  {detailYtId && (
                    <button
                      type="button"
                      onClick={() => setDetailMuted((m) => !m)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/80 border border-white/20 text-white backdrop-blur-md transition hover:bg-primary active:scale-90"
                      aria-label={detailMuted ? "Unmute" : "Mute"}
                    >
                      {detailMuted ? "🔇" : "🔊"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeDetail}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/80 border border-white/20 text-white backdrop-blur-md transition hover:bg-primary active:scale-90 font-bold text-sm"
                    aria-label="Close"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* 2. DETAILS SECTION DIRECTLY BELOW TRAILER */}
              <div className="p-4 sm:p-6 space-y-4">
                {/* Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-primary px-2.5 py-0.5 text-xs font-extrabold text-primary-foreground shadow">
                    {activeDetail.badge || "HD"}
                  </span>
                  <span className="rounded bg-white/10 px-2.5 py-0.5 text-xs font-bold text-white border border-white/20">
                    {activeDetail.category}
                  </span>
                  {activeDetail.language && (
                    <span className="rounded bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/90 border border-white/20">
                      {activeDetail.language}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">• MOVIETUB4U PLAYER</span>
                </div>

                {/* Title */}
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-wide leading-tight">
                  {activeDetail.title}
                </h1>

                {/* Main Action Buttons: Watch Online + Direct Download */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {/* ▶ WATCH ONLINE BUTTON */}
                  <button
                    type="button"
                    onClick={() =>
                      handlePlayStream(
                        activeDetail.category === "Movie"
                          ? activeDetail.streamUrl
                          : activeDetail.episodes?.[0]?.streamUrl,
                        activeDetail.title
                      )
                    }
                    className="flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-700 px-6 py-3 font-display text-base font-bold text-white shadow-[0_0_22px_rgba(239,68,68,0.8)] transition hover:scale-105 active:scale-95"
                  >
                    ▶ Watch Online
                  </button>

                  {/* 📥 DIRECT DOWNLOAD BUTTON */}
                  <button
                    type="button"
                    onClick={() => handleJumpToDownload(activeDetail)}
                    className="flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl border-2 border-white/30 bg-white/10 px-6 py-3 font-display text-base font-bold text-white shadow transition hover:bg-white/20 hover:border-white active:scale-95 backdrop-blur-sm"
                  >
                    📥 Download {activeDetail.category === "Movie" ? "Movie" : "Series"}
                  </button>
                </div>

                {/* 3. SEASONS & EPISODES TRAY (FOR WEB SERIES & ANIME) */}
                {activeDetail.category !== "Movie" && (
                  <div className="pt-4 border-t border-border/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold text-white">Episodes & Seasons</h3>
                      <span className="text-xs text-muted-foreground">
                        {activeDetail.episodes?.length || 0} Total Episodes
                      </span>
                    </div>

                    {/* Season Switcher Pills */}
                    {availableSeasons.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                        {availableSeasons.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSelectedSeason(s)}
                            className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition whitespace-nowrap ${
                              selectedSeason === s
                                ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(239,68,68,0.6)]"
                                : "bg-secondary text-muted-foreground hover:text-white"
                            }`}
                          >
                            Season {s}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Episode Cards */}
                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {activeSeasonEpisodes.length === 0 ? (
                        <p className="py-6 text-center text-xs text-muted-foreground">
                          Season {selectedSeason} के एपिसोड्स जल्द ही लाइव होंगे।
                        </p>
                      ) : (
                        activeSeasonEpisodes.map((ep) => (
                          <div
                            key={`${ep.s}-${ep.e}`}
                            className="flex items-center justify-between rounded-xl border border-border/40 bg-card/70 p-3 transition hover:border-primary/50"
                          >
                            <div className="flex items-center gap-3 overflow-hidden pr-2">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/20 font-display text-xs font-extrabold text-primary border border-primary/30">
                                {ep.e < 10 ? `0${ep.e}` : ep.e}
                              </span>
                              <div className="min-w-0">
                                <p className="line-clamp-1 text-xs font-bold text-white">
                                  {ep.title || `Episode ${ep.e}`}
                                </p>
                                <span className="text-[10px] text-muted-foreground">Season {ep.s}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handlePlayStream(ep.streamUrl, `S${ep.s} E${ep.e}`)}
                                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-extrabold text-primary-foreground shadow-[0_0_10px_rgba(239,68,68,0.5)] transition hover:scale-105 active:scale-95"
                              >
                                ▶ Watch
                              </button>
                              <button
                                type="button"
                                onClick={() => handleJumpToDownload(activeDetail)}
                                className="rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-white"
                                title="Download this series"
                              >
                                📥
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* 4. MORE IN MOVIETUB4U PLAYER (SUGGESTIONS) */}
                <div className="pt-4 border-t border-border/40 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    More in MOVIETUB4U PLAYER
                  </p>
                  <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
                    {[...popular, ...trending]
                      .filter((x) => x.slug !== activeDetail.slug)
                      .slice(0, 8)
                      .map((sim) => (
                        <button
                          key={sim.slug}
                          type="button"
                          onClick={() => handleOpenDetail(sim)}
                          className="w-24 shrink-0 text-left group"
                        >
                          <div className="aspect-[2/3] w-full overflow-hidden rounded-lg bg-secondary border border-border/40 group-hover:border-primary transition">
                            {sim.poster && (
                              <img src={sim.poster} alt="" className="h-full w-full object-cover group-hover:scale-105 transition" />
                            )}
                          </div>
                          <p className="mt-1 line-clamp-1 text-[11px] font-bold text-white group-hover:text-primary">
                            {sim.title}
                          </p>
                        </button>
                      ))}
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TOP OTT WIDESCREEN HERO BANNER */}
        {/* ======================================================== */}
        {currentHero ? (
          <div className="relative aspect-[16/10] sm:aspect-[21/9] min-h-[380px] sm:min-h-[440px] w-full overflow-hidden rounded-2xl bg-[#0A0A0A] border border-border/30">
            {/* Auto-Playing Muted Trailer Preview */}
            {currentYtId ? (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${currentYtId}?autoplay=1&mute=${muted ? "1" : "0"}&controls=0&loop=1&playlist=${currentYtId}&playsinline=1&rel=0`}
                  title="Trailer"
                  className="h-[140%] w-[140%] -translate-x-[20%] -translate-y-[15%] object-cover opacity-95"
                  allow="autoplay; encrypted-media"
                />
              </div>
            ) : currentHero.poster ? (
              <img src={currentHero.poster} alt="" className="h-full w-full object-cover opacity-90" />
            ) : null}

            {/* Soft transparent bottom vignette only */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />

            {/* Top Bar: Badge & Mute Toggle */}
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

            {/* Hero Details */}
            <div className="absolute bottom-4 left-4 right-4 z-10 max-w-xl space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground shadow">
                  {currentHero.badge || "HD"}
                </span>
                <span className="rounded bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white border border-white/20 backdrop-blur-sm">
                  {currentHero.category}
                </span>
                {currentHero.language && (
                  <span className="rounded bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white/90 border border-white/20 backdrop-blur-sm">
                    {currentHero.language}
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,1)] line-clamp-2 leading-tight">
                {currentHero.title}
              </h1>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenDetail(currentHero)}
                  className="flex items-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-red-700 px-6 py-2.5 text-xs font-extrabold text-white shadow-[0_0_22px_rgba(239,68,68,0.85)] transition hover:scale-105 active:scale-95"
                >
                  <span>▶ View Details & Watch</span>
                </button>
              </div>

              {/* Dots Indicator */}
              {hero.length > 1 && (
                <div className="flex items-center gap-1.5 pt-2">
                  {hero.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveSlide(i)}
                      className={`h-1.5 rounded-full transition-all ${
                        activeSlide === i ? "w-6 bg-primary" : "w-1.5 bg-white/40 hover:bg-white/70"
                      }`}
                      aria-label={`Go to slide ${i + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}

        {/* ======================================================== */}
        {/* ROW 1: POPULAR RELEASES */}
        {/* ======================================================== */}
        {popular.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-foreground">
                Popular Releases
              </h2>
              <span className="text-xs font-semibold text-muted-foreground">{popular.length} Titles</span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {popular.map((item) => (
                <div
                  key={item.slug}
                  onClick={() => handleOpenDetail(item)}
                  className="group relative cursor-pointer overflow-hidden rounded-xl border border-border/40 bg-card transition-all duration-300 hover:scale-[1.03] hover:border-primary/60 hover:shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden bg-secondary">
                    {item.poster ? (
                      <img
                        src={item.poster}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-4 text-center font-display text-sm text-muted-foreground">
                        {item.title}
                      </div>
                    )}
                  </div>

                  {item.badge && (
                    <span className="absolute top-2 left-2 rounded bg-primary px-1.5 py-0.5 text-[10px] font-extrabold text-primary-foreground shadow">
                      {item.badge}
                    </span>
                  )}

                  <div className="p-2.5">
                    <p className="line-clamp-1 font-display text-sm font-bold text-foreground group-hover:text-primary">
                      {item.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{item.category}</span>
                      {item.language && <span>{item.language}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ======================================================== */}
        {/* ROW 2: TRENDING TRAILERS */}
        {/* ======================================================== */}
        {trending.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-foreground">
                Trending Trailers
              </h2>
              <span className="text-xs font-semibold text-muted-foreground">{trending.length} Titles</span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {trending.map((item) => (
                <div
                  key={item.slug}
                  onClick={() => handleOpenDetail(item)}
                  className="group relative cursor-pointer overflow-hidden rounded-xl border border-border/40 bg-card transition-all duration-300 hover:scale-[1.03] hover:border-primary/60 hover:shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden bg-secondary">
                    {item.poster ? (
                      <img
                        src={item.poster}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-4 text-center font-display text-sm text-muted-foreground">
                        {item.title}
                      </div>
                    )}
                  </div>

                  <span className="absolute top-2 right-2 rounded-full bg-black/80 px-2 py-0.5 text-[10px] font-bold text-red-400 border border-red-500/40">
                    ▶ Trailer
                  </span>

                  <div className="p-2.5">
                    <p className="line-clamp-1 font-display text-sm font-bold text-foreground group-hover:text-primary">
                      {item.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{item.category}</span>
                      {item.language && <span>{item.language}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </Shell>
  );
}
