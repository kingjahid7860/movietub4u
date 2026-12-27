import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { Link } from "@tanstack/react-router";
import { useCatalog } from "@/lib/catalog";
import {
  getWatchHome,
  getWatchTitleBySlug,
  searchWatchTitles,
  incrementWatchView,
  type WatchTitle,
} from "@/lib/watch.functions";
import { youtubeVideoId } from "@/lib/youtube";

export const Route = createFileRoute("/watch")({
  validateSearch: (search: Record<string, unknown>) => ({
    play: typeof search["play"] === "string" ? (search["play"] as string) : undefined,
  }),
  loader: async () => {
    return await getWatchHome();
  },
  head: () => ({
    meta: [
      { title: "MOVIETUB4U PLAYER - Watch Movies, Web Series & Anime Online" },
      {
        name: "description",
        content: "Watch latest Movies, Web Series, and Anime trailers and full episodes in HD on MOVIETUB4U PLAYER.",
      },
    ],
  }),
  component: WatchModePage,
});

function WatchModePage() {
  const { settings } = useCatalog();
  const { hero, popular, trending } = Route.useLoaderData();
  const search = Route.useSearch();
  const nav = useNavigate();
  const playSlug = search.play;

  const [activeSlide, setActiveSlide] = useState(0);
  const [muted, setMuted] = useState(true);

  // OTT JioHotstar Detail View State
  const [extraDetail, setExtraDetail] = useState<WatchTitle | null>(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [detailMuted, setDetailMuted] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Auto-advance hero carousel every 8 seconds if details screen is closed
  useEffect(() => {
    if (playSlug || hero.length <= 1) return;
    const t = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % hero.length);
    }, 8000);
    return () => clearInterval(t);
  }, [hero.length, playSlug]);

  const currentHero = hero[activeSlide] || null;
  const currentYtId = currentHero?.trailerUrl ? youtubeVideoId(currentHero.trailerUrl) : null;

  // Auto-handle ?play=slug coming from search, cards, or direct URL
  useEffect(() => {
    if (!playSlug) {
      setExtraDetail(null);
      return;
    }

    // Scroll to top when opening any title's page
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    const all = [...hero, ...popular, ...trending];
    const found = all.find((x) => x.slug === playSlug);
    if (found) {
      setExtraDetail(found);
      void incrementWatchView({ data: { slug: found.slug } });
      if (found.episodes && found.episodes.length > 0) {
        setSelectedSeason(Number(found.episodes[0].s) || 1);
      }
    } else {
      // Direct lookup by slug first, fallback to search
      void getWatchTitleBySlug({ data: { slug: playSlug } }).then((item) => {
        if (item) {
          setExtraDetail(item);
          void incrementWatchView({ data: { slug: item.slug } });
          if (item.episodes && item.episodes.length > 0) {
            setSelectedSeason(Number(item.episodes[0].s) || 1);
          }
        } else {
          void searchWatchTitles({ data: { q: playSlug } }).then((results) => {
            const fallback = (results.find((x) => x.slug === playSlug) || results[0]) as WatchTitle | undefined;
            if (fallback) {
              setExtraDetail(fallback);
              void incrementWatchView({ data: { slug: fallback.slug } });
              if (fallback.episodes && fallback.episodes.length > 0) {
                setSelectedSeason(Number(fallback.episodes[0].s) || 1);
              }
            }
          });
        }
      });
    }
  }, [playSlug]);

  const activeDetail = extraDetail;

  // Open OTT Detail Page (Changes URL cleanly)
  const handleOpenDetail = (item: WatchTitle) => {
    void nav({ to: "/watch", search: { play: item.slug } });
  };

  const closeDetail = () => {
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
    const raw = (item.downloadSlug || "").trim();
    if (raw) {
      if (raw.startsWith("http://") || raw.startsWith("https://")) {
        window.open(raw, "_blank", "noopener,noreferrer");
        return;
      }
      const cleanSlug = raw.replace(/^\/movie\//, "").replace(/^\//, "");
      void nav({ to: "/movie/$slug", params: { slug: cleanSlug } });
    } else {
      void nav({ to: "/browse", search: { q: item.title } });
    }
  };

  // Unique seasons list
  const availableSeasons = activeDetail?.episodes
    ? Array.from(new Set(activeDetail.episodes.map((ep) => Number(ep.s) || 1))).sort((a, b) => a - b)
    : [];

  // Episodes for active season (Fixed: sort by a.e - b.e, never crashes!)
  const activeSeasonEpisodes = activeDetail?.episodes
    ? activeDetail.episodes
        .filter((ep) => (Number(ep.s) || 1) === selectedSeason)
        .sort((a, b) => (Number(a.e) || 1) - (Number(b.e) || 1))
    : [];

  const detailYtId = activeDetail?.trailerUrl ? youtubeVideoId(activeDetail.trailerUrl) : null;

  // Unique suggestions list without duplicate keys
  const moreSuggestions = activeDetail
    ? Array.from(
        new Map(
          [...popular, ...trending]
            .filter((x) => x.slug !== activeDetail.slug)
            .map((x) => [x.slug, x])
        ).values()
      ).slice(0, 10)
    : [];

  if (settings.watchEnabled === false) {
    return (
      <Shell>
        <div className="mx-auto my-16 max-w-md rounded-xl border border-border bg-card p-6 text-center space-y-3">
          <h1 className="font-display text-3xl tracking-wide text-foreground">Watch abhi band hai</h1>
          <p className="text-sm text-muted-foreground">
            Watch section ko abhi temporarily hide kiya gaya hai.
          </p>
          <Link
            to="/"
            search={{ page: undefined }}
            className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Home par wapas jaao
          </Link>
        </div>
      </Shell>
    );
  }

  // ========================================================
  // VIEW 1: DEDICATED SEPARATE PAGE FOR A MOVIE / WEB SERIES
  // ========================================================
  if (activeDetail) {
    return (
      <Shell>
        <div className="-mx-4 -mt-2 space-y-6 pb-28">
          {/* Floating Toast Message */}
          {toastMsg && (
            <div className="fixed top-20 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-primary/50 bg-black/95 px-5 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(239,68,68,0.7)] backdrop-blur-md animate-bounce">
              ⚠️ {toastMsg}
            </div>
          )}

          {/* Top Return Navigation Bar */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/40 bg-card/60 backdrop-blur-md sticky top-0 z-30">
            <button
              type="button"
              onClick={closeDetail}
              className="flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-white transition group"
            >
              <span className="text-base group-hover:-translate-x-1 transition-transform">←</span>
              <span>Back to MOVIETUB4U PLAYER</span>
            </button>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
              {activeDetail.category}
            </span>
          </div>

          {/* 1. TOP 16:9 CLEAN WIDESCREEN AUTO-PLAYING TRAILER */}
          <div className="relative aspect-video w-full bg-black overflow-hidden shadow-2xl">
            {/* Fallback HD Poster Backdrop */}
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

            {/* Top Floating Mute Toggle */}
            {detailYtId && (
              <button
                type="button"
                onClick={() => setDetailMuted((m) => !m)}
                className="absolute top-3 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/80 border border-white/20 text-white backdrop-blur-md transition hover:bg-primary active:scale-90"
                aria-label={detailMuted ? "Unmute" : "Mute"}
              >
                {detailMuted ? "🔇" : "🔊"}
              </button>
            )}
          </div>

          {/* 2. DETAILS SECTION DIRECTLY BELOW TRAILER */}
          <div className="px-4 space-y-4">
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

            {/* Hotstar Style Big Bold Title */}
            <h1 className="font-display text-3xl sm:text-5xl font-black uppercase text-white tracking-wider leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              {activeDetail.title}
            </h1>

            {/* Main Action Buttons: Watch Online + Direct Download */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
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
                className="flex-1 flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-rose-600 px-6 py-3.5 font-display text-base font-black uppercase tracking-wider text-white shadow-[0_0_25px_rgba(239,68,68,0.8)] transition hover:scale-[1.02] active:scale-95"
              >
                <span className="text-lg">▶</span>
                <span>Watch Online</span>
              </button>

              {/* 📥 DIRECT DOWNLOAD BUTTON */}
              <button
                type="button"
                onClick={() => handleJumpToDownload(activeDetail)}
                className="flex-1 flex items-center justify-center gap-2.5 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 font-display text-base font-black uppercase tracking-wider text-white shadow-[0_4px_20px_rgba(0,0,0,0.6)] backdrop-blur-md transition hover:bg-white/20 hover:border-amber-400/80 hover:text-amber-300 active:scale-95"
              >
                <span className="text-lg text-amber-400">📥</span>
                <span>Download {activeDetail.category === "Movie" ? "Movie" : "Series"}</span>
              </button>
            </div>

            {/* 3. SEASONS & EPISODES TRAY (FOR WEB SERIES & ANIME) */}
            {activeDetail.category !== "Movie" && (
              <div className="pt-5 border-t border-border/40 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold uppercase tracking-wider text-white">
                    Episodes & Seasons
                  </h3>
                  <span className="text-xs font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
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
                        className={`rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-wider transition whitespace-nowrap ${
                          selectedSeason === s
                            ? "bg-primary text-primary-foreground shadow-[0_0_15px_rgba(239,68,68,0.7)]"
                            : "bg-secondary text-muted-foreground hover:text-white"
                        }`}
                      >
                        Season {s}
                      </button>
                    ))}
                  </div>
                )}

                {/* JioHotstar Style Episode Cards List */}
                <div className="space-y-3 pr-1">
                  {activeSeasonEpisodes.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      Season {selectedSeason} के एपिसोड्स जल्द ही लाइव होंगे।
                    </p>
                  ) : (
                    activeSeasonEpisodes.map((ep) => (
                      <div
                        key={`${ep.s}-${ep.e}`}
                        className="group flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 rounded-xl border border-white/10 bg-[#121212]/90 p-2.5 transition hover:border-primary/50 hover:bg-[#181818]"
                      >
                        {/* 16:9 Thumbnail Poster with Play Overlay */}
                        <div
                          onClick={() => handlePlayStream(ep.streamUrl, `S${ep.s} E${ep.e}`)}
                          className="relative aspect-video w-full sm:w-44 shrink-0 overflow-hidden rounded-lg bg-zinc-900 border border-white/10 shadow cursor-pointer"
                        >
                          <img
                            src={ep.thumbnail || activeDetail.poster}
                            alt={ep.title || `Episode ${ep.e}`}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />

                          {/* Center Play Overlay Button */}
                          <div className="absolute inset-0 m-auto flex h-10 w-10 items-center justify-center rounded-full bg-black/60 border border-white/30 backdrop-blur-md shadow-lg group-hover:scale-110 group-hover:bg-primary group-hover:border-primary transition">
                            <span className="text-white text-sm font-black pl-0.5">▶</span>
                          </div>

                          {/* EP Number Badge */}
                          <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                            <span className="rounded bg-primary/90 px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white shadow">
                              EP {ep.e < 10 ? `0${ep.e}` : ep.e}
                            </span>
                            <span className="rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white border border-white/20">
                              HD
                            </span>
                          </div>

                          {/* Duration Badge */}
                          <div className="absolute bottom-1.5 right-1.5">
                            <span className="rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-mono font-bold text-white/90 border border-white/15">
                              {ep.duration || "42m"}
                            </span>
                          </div>
                        </div>

                        {/* Right: Info & Crisp Watch Button */}
                        <div className="flex flex-1 flex-col justify-between gap-2 min-w-0">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                              Season {ep.s} • Episode {ep.e}
                            </span>
                            <h4 className="line-clamp-1 text-sm sm:text-base font-bold text-white group-hover:text-primary transition">
                              {ep.title || `Episode ${ep.e}`}
                            </h4>
                          </div>

                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => handlePlayStream(ep.streamUrl, `S${ep.s} E${ep.e}`)}
                              className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-red-600 to-red-700 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_12px_rgba(239,68,68,0.5)] transition hover:scale-105 active:scale-95"
                            >
                              <span>▶</span>
                              <span>Watch Episode {ep.e}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 4. MORE IN MOVIETUB4U PLAYER (SUGGESTIONS) */}
            {moreSuggestions.length > 0 && (
              <div className="pt-6 border-t border-border/40 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  More in MOVIETUB4U PLAYER
                </p>
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
                  {moreSuggestions.map((m) => (
                    <button
                      key={m.slug}
                      type="button"
                      onClick={() => handleOpenDetail(m)}
                      className="w-28 sm:w-32 shrink-0 overflow-hidden rounded-xl border border-border/40 bg-card text-left transition hover:border-primary active:scale-95"
                    >
                      <div className="aspect-[2/3] w-full bg-muted">
                        {m.poster && (
                          <img src={m.poster} alt={m.title} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <p className="line-clamp-1 p-2 text-xs font-bold text-foreground">
                        {m.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Shell>
    );
  }

  // ========================================================
  // VIEW 2: MAIN OTT MOVIETUB4U PLAYER HOME FEED
  // ========================================================
  return (
    <Shell>
      <div className="-mx-4 -mt-2 space-y-8 pb-28">
        {/* Floating Toast Message */}
        {toastMsg && (
          <div className="fixed top-20 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-primary/50 bg-black/95 px-5 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(239,68,68,0.7)] backdrop-blur-md animate-bounce">
            ⚠️ {toastMsg}
          </div>
        )}

        {/* HERO CAROUSEL (MAX 5 SLIDES) */}
        {currentHero && (
          <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-black shadow-2xl">
            <div className="relative aspect-[16/10] sm:aspect-[21/9] w-full overflow-hidden">
              {currentHero.poster && (
                <img
                  src={currentHero.poster}
                  alt={currentHero.title}
                  className="absolute inset-0 h-full w-full object-cover opacity-90 transition duration-700"
                />
              )}

              {currentYtId ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${currentYtId}?autoplay=1&mute=${muted ? "1" : "0"}&controls=0&loop=1&playlist=${currentYtId}&playsinline=1&rel=0`}
                  title={currentHero.title}
                  className="relative z-10 h-full w-full object-cover opacity-95 pointer-events-none"
                  allow="autoplay; encrypted-media"
                />
              ) : null}

              {/* Top Bar Badges */}
              <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-[0_0_12px_rgba(239,68,68,0.8)] backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  Trailer • Auto-Playing
                </span>
              </div>

              {currentYtId && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="absolute top-3 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 border border-white/20 text-white backdrop-blur-md transition hover:bg-primary"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted ? "🔇" : "🔊"}
                </button>
              )}

              {/* Bottom Subtle Gradient for Clear Visibility */}
              <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/95 via-black/25 to-transparent pointer-events-none" />

              {/* Hero Bottom Info (Clean, No Black Box) */}
              <div className="absolute bottom-3 left-3 right-3 z-20 space-y-2">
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

                <h2 className="font-display text-2xl sm:text-4xl font-black uppercase text-white tracking-wider line-clamp-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  {currentHero.title}
                </h2>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(currentHero)}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-red-700 px-5 py-2.5 font-display text-sm font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(239,68,68,0.7)] transition hover:scale-105 active:scale-95"
                  >
                    <span>▶</span>
                    <span>{currentHero.category === "Movie" ? "Watch Movie" : "View Episodes & Watch"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleJumpToDownload(currentHero)}
                    className="flex items-center gap-2 rounded-xl border border-white/30 bg-black/60 px-4 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:bg-white/20"
                  >
                    <span>📥</span>
                    <span>Download</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Slide Navigation Dots */}
            {hero.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 py-2 bg-black/80 border-t border-border/30">
                {hero.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      activeSlide === idx ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/40"
                    }`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* POPULAR RELEASES ROW */}
        {popular.length > 0 && (
          <section className="space-y-3 px-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <span className="text-primary">🔥</span>
                <span>Popular Releases</span>
              </h3>
              <span className="text-xs text-muted-foreground">Top 10</span>
            </div>

            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
              {popular.map((item) => (
                <div
                  key={item.slug}
                  onClick={() => handleOpenDetail(item)}
                  className="group relative w-32 sm:w-40 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border/40 bg-card transition hover:border-primary/60 hover:shadow-lg active:scale-95"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden bg-muted relative">
                    {item.poster && (
                      <img
                        src={item.poster}
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    )}
                    <span className="absolute top-1.5 left-1.5 rounded bg-primary/90 px-1.5 py-0.5 font-display text-[9px] font-extrabold text-white shadow">
                      {item.badge || "HD"}
                    </span>
                    {item.category !== "Movie" && (
                      <span className="absolute top-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white border border-white/20">
                        {item.episodes?.length || 0} Ep
                      </span>
                    )}
                  </div>

                  <div className="p-2 space-y-1">
                    <p className="line-clamp-1 text-xs font-bold text-foreground group-hover:text-primary transition">
                      {item.title}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>{item.category}</span>
                      <span className="text-primary font-bold">▶ Watch</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TRENDING TRAILERS ROW */}
        {trending.length > 0 && (
          <section className="space-y-3 px-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <span className="text-primary">🎬</span>
                <span>Trending Trailers</span>
              </h3>
              <span className="text-xs text-muted-foreground">Latest</span>
            </div>

            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
              {trending.map((item) => (
                <div
                  key={item.slug}
                  onClick={() => handleOpenDetail(item)}
                  className="group relative w-32 sm:w-40 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border/40 bg-card transition hover:border-primary/60 hover:shadow-lg active:scale-95"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden bg-muted relative">
                    {item.poster && (
                      <img
                        src={item.poster}
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    )}
                    <div className="absolute inset-0 m-auto flex h-9 w-9 items-center justify-center rounded-full bg-black/60 border border-white/30 backdrop-blur-md shadow group-hover:scale-110 group-hover:bg-primary transition">
                      <span className="text-white text-xs pl-0.5">▶</span>
                    </div>
                  </div>

                  <div className="p-2 space-y-1">
                    <p className="line-clamp-1 text-xs font-bold text-foreground group-hover:text-primary transition">
                      {item.title}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>{item.category}</span>
                      <span className="text-primary font-bold">Watch OTT</span>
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
