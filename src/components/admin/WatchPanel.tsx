import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { normalizeWatchEpisode, type WatchEpisode } from "@/lib/watch.functions";

export type WatchItem = {
  slug: string;
  title: string;
  poster: string;
  category: "Movie" | "Web Series" | "Anime";
  language: string;
  badge: "4K" | "HD" | "TRENDING" | "NEW";
  trailerUrl: string;
  streamUrl: string;
  downloadSlug?: string;
  episodes?: WatchEpisode[];
  heroMode: "auto" | "pinned";
  pinned: boolean;
  rowPlacement: "Popular Releases" | "Trending Trailers" | "None";
  views: number;
  hidden: boolean;
  createdAt: string;
};

const PAGE_SIZE = 20;
const CHUNK_SIZE = 50;

const sanitizeSearch = (q: string): string =>
  q.replace(/[,()*%\\]/g, " ").replace(/\s+/g, " ").trim();

const isHttpUrl = (u?: string): boolean =>
  typeof u === "string" && /^https?:\/\/\S+$/i.test(u.trim());

function normalizeCategory(raw: unknown): "Movie" | "Web Series" | "Anime" {
  const val = String(raw ?? "").trim().toLowerCase();
  if (val === "anime") return "Anime";
  if (val === "web series" || val === "series" || val === "tv") return "Web Series";
  return "Movie";
}

function parseWatchRow(r: { slug: string; data: unknown; hidden: boolean | null }): WatchItem {
  const d = (r.data && typeof r.data === "object" ? r.data : {}) as Record<string, unknown>;
  const epsRaw = Array.isArray(d["episodes"]) ? d["episodes"] : [];
  const rawBadge = String(d["badge"] ?? "HD").toUpperCase();
  const badge: WatchItem["badge"] =
    rawBadge === "4K" || rawBadge === "TRENDING" || rawBadge === "NEW" ? rawBadge : "HD";
  const rawRow = String(d["rowPlacement"] ?? "Popular Releases");
  const rowPlacement: WatchItem["rowPlacement"] =
    rawRow === "Trending Trailers" || rawRow === "None" ? rawRow : "Popular Releases";
  const dlSlugRaw = String(d["download_slug"] ?? d["downloadSlug"] ?? "").trim();

  const item: WatchItem = {
    slug: r.slug,
    title: String(d["title"] ?? d["t"] ?? "Untitled"),
    poster: String(d["poster"] ?? d["p"] ?? ""),
    category: normalizeCategory(d["category"] ?? d["type"]),
    language: String(d["language"] ?? "Hindi"),
    badge,
    trailerUrl: String(d["trailerUrl"] ?? ""),
    streamUrl: String(d["streamUrl"] ?? ""),
    episodes: epsRaw.map((ep, idx) => normalizeWatchEpisode(ep, idx)),
    heroMode: d["heroMode"] === "pinned" || Boolean(d["pinned"]) ? "pinned" : "auto",
    pinned: Boolean(d["pinned"]),
    rowPlacement,
    views: Number(d["views"] ?? 0) || 0,
    hidden: Boolean(r.hidden),
    createdAt: String(d["createdAt"] ?? new Date().toISOString()),
  };
  if (dlSlugRaw) item.downloadSlug = dlSlugRaw;
  return item;
}

export function WatchPanel() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Filters & Pagination
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | "Movie" | "Web Series" | "Anime">("All");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");
  const [page, setPage] = useState(1);

  // Multi-select & Bulk Actions
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WatchItem | null>(null);

  // Form Fields
  const [fTitle, setFTitle] = useState("");
  const [fPoster, setFPoster] = useState("");
  const [fCategory, setFCategory] = useState<"Movie" | "Web Series" | "Anime">("Movie");
  const [fLanguage, setFLanguage] = useState("Hindi");
  const [fBadge, setFBadge] = useState<"4K" | "HD" | "TRENDING" | "NEW">("HD");
  const [fTrailerUrl, setFTrailerUrl] = useState("");
  const [fStreamUrl, setFStreamUrl] = useState("");
  const [fDownloadSlug, setFDownloadSlug] = useState("");
  const [fHeroMode, setFHeroMode] = useState<"auto" | "pinned">("auto");
  const [fPinned, setFPinned] = useState(false);
  const [fRowPlacement, setFRowPlacement] = useState<"Popular Releases" | "Trending Trailers" | "None">("Popular Releases");
  const [saving, setSaving] = useState(false);

  // Seasons & Episodes Builder State
  const [fEpisodes, setFEpisodes] = useState<WatchEpisode[]>([]);
  const [curSeason, setCurSeason] = useState(1);
  const [curEpNum, setCurEpNum] = useState(1);
  const [curEpTitle, setCurEpTitle] = useState("");
  const [curEpLink, setCurEpLink] = useState("");

  const reqSeq = useRef(0);

  // Debounce search so database isn't hit on every keystroke
  useEffect(() => {
    const t = setTimeout(() => {
      const next = searchInput.trim();
      setSearchQuery((prev) => {
        if (prev !== next) setPage(1);
        return next;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchWatchTitles = useCallback(async () => {
    const myReq = ++reqSeq.current;
    setLoading(true);
    setErrorMsg(null);
    try {
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from("titles")
        .select("slug,data,hidden", { count: "exact" })
        .eq("data->>is_watch", "true");

      if (visibilityFilter === "visible") {
        query = query.eq("hidden", false);
      } else if (visibilityFilter === "hidden") {
        query = query.eq("hidden", true);
      }

      if (categoryFilter === "Movie") {
        query = query.or("data->>category.eq.Movie,data->>type.eq.Movie,data->>type.eq.movie");
      } else if (categoryFilter === "Web Series") {
        query = query.or("data->>category.eq.Web Series,data->>type.eq.Web Series,data->>type.eq.Series");
      } else if (categoryFilter === "Anime") {
        query = query.or("data->>category.eq.Anime,data->>type.eq.Anime");
      }

      const cleanQ = sanitizeSearch(searchQuery);
      if (cleanQ) {
        query = query.or(
          `data->>title.ilike.%${cleanQ}%,data->>t.ilike.%${cleanQ}%,slug.ilike.%${cleanQ}%`
        );
      }

      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .range(from, to);

      if (myReq !== reqSeq.current) return;
      if (error) throw error;

      setTotalCount(typeof count === "number" ? count : 0);
      setItems((data ?? []).map((r) => parseWatchRow(r)));
      setSelectedSlugs(new Set());
    } catch (err) {
      if (myReq !== reqSeq.current) return;
      const msg = err instanceof Error ? err.message : "Watch titles load nahi ho paaye.";
      setErrorMsg(msg);
      console.error("Fetch watch error:", err);
    } finally {
      if (myReq === reqSeq.current) setLoading(false);
    }
  }, [page, categoryFilter, visibilityFilter, searchQuery]);

  useEffect(() => {
    void fetchWatchTitles();
  }, [fetchWatchTitles]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages && !loading) {
      setPage(totalPages);
    }
  }, [page, totalPages, loading]);

  // Selection helpers
  const allOnPageSelected =
    items.length > 0 && items.every((item) => selectedSlugs.has(item.slug));

  const toggleSelectOne = (slug: string) => {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const toggleSelectAllPage = () => {
    if (allOnPageSelected) {
      setSelectedSlugs(new Set());
    } else {
      setSelectedSlugs(new Set(items.map((x) => x.slug)));
    }
  };

  const clearSelection = () => setSelectedSlugs(new Set());

  // Bulk Hide / Unhide / Delete
  const runBulkVisibility = async (hideValue: boolean) => {
    const slugs = [...selectedSlugs];
    if (slugs.length === 0) return;
    const actionLabel = hideValue ? "hide" : "unhide";
    if (!confirm(`Kya aap ${slugs.length} selected watch titles ko ${actionLabel} karna chahte ho?`)) {
      return;
    }

    setBulkBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      let done = 0;
      for (let i = 0; i < slugs.length; i += CHUNK_SIZE) {
        const chunk = slugs.slice(i, i + CHUNK_SIZE);
        const { error } = await supabase
          .from("titles")
          .update({ hidden: hideValue })
          .in("slug", chunk);
        if (error) throw error;
        done += chunk.length;
        setStatusMsg(`${hideValue ? "Hiding" : "Unhiding"} ${done}/${slugs.length}...`);
      }
      setStatusMsg(
        `✅ ${slugs.length} watch titles ${hideValue ? "hide" : "unhide"} ho gaye.`
      );
      setSelectedSlugs(new Set());
      await fetchWatchTitles();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Bulk update fail ho gaya.";
      setErrorMsg(msg);
      setStatusMsg(null);
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkDelete = async () => {
    const slugs = [...selectedSlugs];
    if (slugs.length === 0) return;
    if (
      !confirm(
        `⚠️ DHYAN DO: Kya aap ${slugs.length} selected watch titles ko hamesha ke liye DELETE karna chahte ho? Yeh wapas nahi aayega.`
      )
    ) {
      return;
    }

    setBulkBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      let done = 0;
      for (let i = 0; i < slugs.length; i += CHUNK_SIZE) {
        const chunk = slugs.slice(i, i + CHUNK_SIZE);
        const { error } = await supabase.from("titles").delete().in("slug", chunk);
        if (error) throw error;
        done += chunk.length;
        setStatusMsg(`Deleting ${done}/${slugs.length}...`);
      }
      setStatusMsg(`🗑️ ${slugs.length} watch titles delete ho gaye.`);
      setSelectedSlugs(new Set());
      await fetchWatchTitles();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Bulk delete fail ho gaya.";
      setErrorMsg(msg);
      setStatusMsg(null);
    } finally {
      setBulkBusy(false);
    }
  };

  // Modal helpers
  const openAddModal = () => {
    setEditingItem(null);
    setFTitle("");
    setFPoster("");
    setFCategory("Movie");
    setFLanguage("Hindi");
    setFBadge("HD");
    setFTrailerUrl("");
    setFStreamUrl("");
    setFDownloadSlug("");
    setFHeroMode("auto");
    setFPinned(false);
    setFRowPlacement("Popular Releases");
    setFEpisodes([]);
    setCurSeason(1);
    setCurEpNum(1);
    setCurEpTitle("");
    setCurEpLink("");
    setIsModalOpen(true);
  };

  const openEditModal = (item: WatchItem) => {
    setEditingItem(item);
    setFTitle(item.title);
    setFPoster(item.poster);
    setFCategory(item.category);
    setFLanguage(item.language);
    setFBadge(item.badge);
    setFTrailerUrl(item.trailerUrl);
    setFStreamUrl(item.streamUrl);
    setFDownloadSlug(item.downloadSlug ?? "");
    setFHeroMode(item.heroMode);
    setFPinned(item.pinned);
    setFRowPlacement(item.rowPlacement);
    const eps = item.episodes ?? [];
    setFEpisodes(eps);
    if (eps.length > 0) {
      const maxS = Math.max(...eps.map((x) => x.s));
      setCurSeason(maxS);
      const inS = eps.filter((x) => x.s === maxS);
      setCurEpNum(inS.length + 1);
    } else {
      setCurSeason(1);
      setCurEpNum(1);
    }
    setCurEpTitle("");
    setCurEpLink("");
    setIsModalOpen(true);
  };

  // Add an episode
  const handleAddEpisode = () => {
    if (!curEpLink.trim()) {
      alert("Episode Stream Link is required!");
      return;
    }
    const newEp: WatchEpisode = {
      s: Number(curSeason),
      e: Number(curEpNum),
      title: curEpTitle.trim() || `Episode ${curEpNum}`,
      streamUrl: curEpLink.trim(),
    };

    setFEpisodes((prev) => {
      const filtered = prev.filter((x) => !(x.s === newEp.s && x.e === newEp.e));
      return [...filtered, newEp].sort((a, b) => a.s - b.s || a.e - b.e);
    });

    setCurEpNum((prev) => prev + 1);
    setCurEpTitle("");
    setCurEpLink("");
  };

  // Bulk add 10 blank slots for the selected season
  const handleBulkAdd10 = () => {
    const existing = fEpisodes.filter((x) => x.s === curSeason);
    const startEp = existing.length + 1;
    const added: WatchEpisode[] = [];
    for (let i = 0; i < 10; i++) {
      const epNum = startEp + i;
      added.push({
        s: curSeason,
        e: epNum,
        title: `Episode ${epNum}`,
        streamUrl: "",
      });
    }
    setFEpisodes((prev) => [...prev, ...added].sort((a, b) => a.s - b.s || a.e - b.e));
    setCurEpNum(startEp + 10);
  };

  const handleRemoveEpisode = (s: number, e: number) => {
    setFEpisodes((prev) => prev.filter((x) => !(x.s === s && x.e === e)));
  };

  const handleUpdateEpisodeLink = (s: number, e: number, streamUrl: string) => {
    setFEpisodes((prev) =>
      prev.map((ep) => (ep.s === s && ep.e === e ? { ...ep, streamUrl } : ep))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return alert("Title is required!");
    setSaving(true);
    try {
      const slug =
        editingItem?.slug ||
        `watch-${fTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

      const dataPayload: Record<string, unknown> = {
        is_watch: "true",
        title: fTitle.trim(),
        poster: fPoster.trim(),
        category: fCategory,
        language: fLanguage.trim(),
        badge: fBadge,
        trailerUrl: fTrailerUrl.trim(),
        streamUrl:
          fCategory === "Movie" ? fStreamUrl.trim() : fEpisodes[0]?.streamUrl ?? "",
        episodes: fCategory !== "Movie" ? fEpisodes : [],
        heroMode: fHeroMode,
        pinned: fPinned,
        rowPlacement: fRowPlacement,
        views: editingItem ? editingItem.views : 0,
        createdAt: editingItem ? editingItem.createdAt : new Date().toISOString(),
      };
      if (fDownloadSlug.trim()) {
        dataPayload["download_slug"] = fDownloadSlug.trim();
      }

      if (editingItem) {
        const { error } = await supabase
          .from("titles")
          .update({ data: dataPayload as never })
          .eq("slug", slug);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("titles").insert({
          slug,
          data: dataPayload as never,
          hidden: false,
          sort: 1,
        });
        if (error) throw error;
      }

      setStatusMsg(editingItem ? "✅ Title update ho gaya." : "✅ Naya Watch title add ho gaya.");
      await fetchWatchTitles();
      setIsModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      alert("Error saving title: " + msg);
    } finally {
      setSaving(false);
    }
  };

  const toggleHide = async (item: WatchItem) => {
    try {
      const { error } = await supabase
        .from("titles")
        .update({ hidden: !item.hidden })
        .eq("slug", item.slug);
      if (error) throw error;
      setItems((prev) =>
        prev.map((x) => (x.slug === item.slug ? { ...x, hidden: !x.hidden } : x))
      );
    } catch (err) {
      console.error("Toggle hide error:", err);
      setErrorMsg("Hide/Unhide update nahi ho paaya.");
    }
  };

  const deleteTitle = async (slug: string) => {
    if (!confirm("Are you sure you want to delete this watch title?")) return;
    try {
      const { error } = await supabase.from("titles").delete().eq("slug", slug);
      if (error) throw error;
      setSelectedSlugs((prev) => {
        const next = new Set(prev);
        next.delete(slug);
        return next;
      });
      await fetchWatchTitles();
    } catch (err) {
      console.error("Delete error:", err);
      setErrorMsg("Title delete nahi ho paaya.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-card p-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-foreground flex flex-wrap items-center gap-2">
            <span>WATCH PLAYER</span>
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
              {totalCount} TITLES
            </span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Fast view ({PAGE_SIZE}/page). Manage OTT Hero, rows, episodes &amp; bulk hide/delete.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:opacity-90 active:scale-95 transition"
        >
          <span>+ Add Watch Title</span>
        </button>
      </div>

      {/* Feedback banners */}
      {errorMsg && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-muted-foreground hover:text-foreground font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <input
            type="search"
            placeholder="Search watch titles by name or slug..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-10 w-full sm:w-80 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(["All", "Movie", "Web Series", "Anime"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCategoryFilter(c);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                  categoryFilter === c
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {c === "All" ? "All Watch" : c}
              </button>
            ))}
          </div>
        </div>

        {/* Visibility filter + Select All & Bulk Actions bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={toggleSelectAllPage}
                disabled={items.length === 0 || bulkBusy}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>Select All ({items.length})</span>
            </label>

            <div className="flex items-center gap-1 rounded-lg bg-secondary p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "visible", label: "Active" },
                  { id: "hidden", label: "Hidden" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVisibilityFilter(v.id);
                    setPage(1);
                  }}
                  className={`rounded-md px-2.5 py-1 transition ${
                    visibilityFilter === v.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {selectedSlugs.size > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-primary">
                {selectedSlugs.size} selected
              </span>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulkVisibility(true)}
                className="rounded-md border border-border bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                Hide
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulkVisibility(false)}
                className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20 disabled:opacity-50"
              >
                Unhide
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void runBulkDelete()}
                className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
              >
                Delete
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={clearSelection}
                className="rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* List of Watch Titles */}
      {loading ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading watch titles...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No watch titles found. Filters clear karo ya "+ Add Watch Title" par click karo.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const checked = selectedSlugs.has(item.slug);
            return (
              <div
                key={item.slug}
                className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border p-3 transition ${
                  checked
                    ? "border-primary bg-primary/5"
                    : item.hidden
                    ? "border-border/60 bg-card/50 opacity-70"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={bulkBusy}
                    onChange={() => toggleSelectOne(item.slug)}
                    aria-label={`Select ${item.title}`}
                    className="h-4 w-4 shrink-0 rounded border-border accent-primary"
                  />

                  <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-muted border border-border/40">
                    {item.poster ? (
                      <img
                        src={item.poster}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        {item.category}
                      </span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {item.badge}
                      </span>
                      {item.hidden && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                          Hidden
                        </span>
                      )}
                      {item.episodes && item.episodes.length > 0 && (
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-foreground">
                          • {item.episodes.length} Ep
                        </span>
                      )}
                      {item.pinned && (
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          Pinned Hero
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-1 text-sm font-bold text-foreground">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {item.rowPlacement} • {item.views} views
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  <button
                    type="button"
                    onClick={() => void toggleHide(item)}
                    className="rounded px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    {item.hidden ? "Unhide" : "Hide"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="rounded px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTitle(item.slug)}
                    className="rounded px-2 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-xs">
          <p className="text-muted-foreground">
            Page <span className="font-bold text-foreground">{safePage}</span> of{" "}
            <span className="font-bold text-foreground">{totalPages}</span> ({totalCount} titles)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-border bg-secondary px-3 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-md border border-border bg-secondary px-3 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Watch Title Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-lg font-bold text-foreground">
                {editingItem ? "Edit Watch Title" : "Add Watch Title"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* 1. Title */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">Title *</label>
                <input
                  required
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="e.g. The Last Frontier"
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-foreground"
                />
              </div>

              {/* 2. Poster URL */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">
                  Poster / Thumbnail URL
                </label>
                <input
                  value={fPoster}
                  onChange={(e) => setFPoster(e.target.value)}
                  placeholder="https://... (image URL)"
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-foreground"
                />
              </div>

              {/* 3. Category, Language, Badge */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Category</label>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value as WatchItem["category"])}
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-foreground"
                  >
                    <option value="Movie">Movie</option>
                    <option value="Web Series">Web Series</option>
                    <option value="Anime">Anime</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-foreground">Language</label>
                  <input
                    value={fLanguage}
                    onChange={(e) => setFLanguage(e.target.value)}
                    placeholder="e.g. Hindi, English"
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-foreground"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-foreground">Badge</label>
                  <select
                    value={fBadge}
                    onChange={(e) => setFBadge(e.target.value as WatchItem["badge"])}
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-foreground"
                  >
                    <option value="4K">4K</option>
                    <option value="HD">HD</option>
                    <option value="TRENDING">TRENDING</option>
                    <option value="NEW">NEW</option>
                  </select>
                </div>
              </div>

              {/* 4. Trailer / Preview URL */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">
                  Trailer / Preview URL (YouTube)
                </label>
                <input
                  value={fTrailerUrl}
                  onChange={(e) => setFTrailerUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-foreground"
                />
              </div>

              {/* 5. STREAM LINK / EPISODES MANAGER */}
              {fCategory === "Movie" ? (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-foreground">
                    Movie Stream / Watch Link *
                  </label>
                  <input
                    value={fStreamUrl}
                    onChange={(e) => setFStreamUrl(e.target.value)}
                    placeholder="https://... (direct watch URL)"
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-foreground"
                  />
                  {isHttpUrl(fStreamUrl) && (
                    <a
                      href={fStreamUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/25"
                    >
                      Preview ↗
                    </a>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-primary/40 bg-secondary/20 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-foreground">
                        📺 Episodes Manager
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        Total {fEpisodes.length} episodes added
                      </p>
                    </div>
                  </div>

                  {/* Add episode input bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div>
                      <label className="text-[11px] text-muted-foreground">Season</label>
                      <input
                        type="number"
                        min={1}
                        value={curSeason}
                        onChange={(e) => setCurSeason(Number(e.target.value))}
                        className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">Ep No</label>
                      <input
                        type="number"
                        min={1}
                        value={curEpNum}
                        onChange={(e) => setCurEpNum(Number(e.target.value))}
                        className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[11px] text-muted-foreground">
                        Episode Title (Optional)
                      </label>
                      <input
                        value={curEpTitle}
                        onChange={(e) => setCurEpTitle(e.target.value)}
                        placeholder="e.g. Grand Premiere"
                        className="h-9 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      value={curEpLink}
                      onChange={(e) => setCurEpLink(e.target.value)}
                      placeholder="https://... (Episode stream link)"
                      className="h-9 flex-1 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={handleAddEpisode}
                      className="rounded-md bg-primary px-3 py-2 font-bold text-primary-foreground text-xs hover:opacity-90 whitespace-nowrap"
                    >
                      + Add Ep
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleBulkAdd10}
                    className="w-full rounded-md border border-border bg-secondary py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    + Add 10 Blank Episode Slots for Season {curSeason}
                  </button>

                  {/* Added Episodes List */}
                  {fEpisodes.length > 0 && (
                    <div className="max-h-52 overflow-y-auto space-y-1.5 pt-2 border-t border-border/40">
                      {fEpisodes.map((ep) => (
                        <div
                          key={`${ep.s}-${ep.e}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card p-2"
                        >
                          <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary shrink-0">
                            S{ep.s} E{ep.e}
                          </span>
                          <input
                            value={ep.streamUrl}
                            onChange={(e) =>
                              handleUpdateEpisodeLink(ep.s, ep.e, e.target.value)
                            }
                            placeholder="Paste stream link here..."
                            className="h-7 flex-1 min-w-0 rounded border border-border bg-background px-2 text-[11px] text-foreground"
                          />
                          {isHttpUrl(ep.streamUrl) && (
                            <a
                              href={ep.streamUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary hover:bg-primary/25 shrink-0"
                            >
                              ↗
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveEpisode(ep.s, ep.e)}
                            className="text-destructive hover:opacity-80 px-1 font-bold text-xs shrink-0"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 6. Direct Download Page Slug or Link (Optional) */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">
                  Download Page Slug or Link (Optional)
                </label>
                <input
                  value={fDownloadSlug}
                  onChange={(e) => setFDownloadSlug(e.target.value)}
                  placeholder="e.g. dangal-2016-1080p (leave blank for automatic title match)"
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-foreground"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Visitor &apos;Download&apos; button dabayega to seedha is page par jayega. Khali chhodne par website naam se match karegi.
                </p>
              </div>

              {/* 7. Hero Spotlight & Row Placement */}
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fPinned}
                    onChange={(e) => setFPinned(e.target.checked)}
                    className="rounded border-border accent-primary"
                  />
                  <span>Pin to Top Hero Banner (Always shown in top 5 carousel)</span>
                </label>

                <div>
                  <label className="mb-1 block font-semibold text-foreground">
                    Row / Category Placement
                  </label>
                  <select
                    value={fRowPlacement}
                    onChange={(e) =>
                      setFRowPlacement(e.target.value as WatchItem["rowPlacement"])
                    }
                    className="h-9 w-full rounded-md border border-border bg-background px-2 text-foreground"
                  >
                    <option value="Popular Releases">Popular Releases</option>
                    <option value="Trending Trailers">Trending Trailers</option>
                    <option value="None">None (Search only)</option>
                  </select>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-border bg-secondary px-4 py-2 font-semibold text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-5 py-2 font-bold text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Watch Title"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
