import { useState, useEffect } from "react";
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

export function WatchPanel() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | "Movie" | "Web Series" | "Anime">("All");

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

  const fetchWatchTitles = async () => {
    setLoading(true);
    try {
      // No 100 limit: fetches all watch titles and gets exact count
      const { data, count, error } = await supabase
        .from("titles")
        .select("slug,data,hidden", { count: "exact" })
        .eq("data->>is_watch", "true")
        .order("created_at", { ascending: false });

      if (typeof count === "number") {
        setTotalCount(count);
      }

      if (!error && data) {
        const parsed: WatchItem[] = data.map((r: any) => ({
          slug: r.slug,
          title: r.data?.title || r.data?.t || "Untitled",
          poster: r.data?.poster || r.data?.p || "",
          category: r.data?.category || r.data?.type || "Movie",
          language: r.data?.language || "Hindi",
          badge: r.data?.badge || "HD",
          trailerUrl: r.data?.trailerUrl || "",
          streamUrl: r.data?.streamUrl || "",
          downloadSlug: r.data?.download_slug || r.data?.downloadSlug || "",
          episodes: Array.isArray(r.data?.episodes)
            ? r.data.episodes.map((ep: any, idx: number) => normalizeWatchEpisode(ep, idx))
            : [],
          heroMode: r.data?.heroMode || (r.data?.pinned ? "pinned" : "auto"),
          pinned: Boolean(r.data?.pinned),
          rowPlacement: r.data?.rowPlacement || "Popular Releases",
          views: Number(r.data?.views || 0),
          hidden: Boolean(r.hidden),
          createdAt: r.data?.createdAt || new Date().toISOString(),
        }));
        setItems(parsed);
      }
    } catch (err) {
      console.error("Fetch watch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchWatchTitles();
  }, []);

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
    setFDownloadSlug(item.downloadSlug || "");
    setFHeroMode(item.heroMode);
    setFPinned(item.pinned);
    setFRowPlacement(item.rowPlacement);
    const eps = item.episodes || [];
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

  // Remove single episode
  const handleRemoveEpisode = (s: number, e: number) => {
    setFEpisodes((prev) => prev.filter((x) => !(x.s === s && x.e === e)));
  };

  // Update Episode link inline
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

      const dataPayload = {
        is_watch: "true",
        title: fTitle.trim(),
        poster: fPoster.trim(),
        category: fCategory,
        language: fLanguage.trim(),
        badge: fBadge,
        trailerUrl: fTrailerUrl.trim(),
        streamUrl: fCategory === "Movie" ? fStreamUrl.trim() : (fEpisodes[0]?.streamUrl || ""),
        download_slug: fDownloadSlug.trim() || undefined,
        episodes: fCategory !== "Movie" ? fEpisodes : [],
        heroMode: fHeroMode,
        pinned: fPinned,
        rowPlacement: fRowPlacement,
        views: editingItem ? editingItem.views : 0,
        createdAt: editingItem ? editingItem.createdAt : new Date().toISOString(),
      };

      if (editingItem) {
        const { error } = await supabase
          .from("titles")
          .update({ data: dataPayload as any })
          .eq("slug", slug);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("titles").insert({
          slug,
          data: dataPayload as any,
          hidden: false,
          sort: 1,
        });
        if (error) throw error;
      }

      await fetchWatchTitles();
      setIsModalOpen(false);
    } catch (err: any) {
      alert("Error saving title: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleHide = async (item: WatchItem) => {
    try {
      await supabase.from("titles").update({ hidden: !item.hidden }).eq("slug", item.slug);
      setItems((prev) =>
        prev.map((x) => (x.slug === item.slug ? { ...x, hidden: !x.hidden } : x))
      );
    } catch (err) {
      console.error("Toggle hide error:", err);
    }
  };

  const deleteTitle = async (slug: string) => {
    if (!confirm("Are you sure you want to delete this watch title?")) return;
    try {
      await supabase.from("titles").delete().eq("slug", slug);
      setItems((prev) => prev.filter((x) => x.slug !== slug));
      setTotalCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const filteredItems = items.filter((x) => {
    const matchesSearch = x.title.toLowerCase().includes(search.toLowerCase().trim());
    const matchesCat = categoryFilter === "All" || x.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-card p-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-foreground flex items-center gap-2">
            <span>WATCH PLAYER</span>
            <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-xs font-bold text-primary">
              {totalCount || items.length} TITLES
            </span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage OTT Hero banner, Trending Trailers, Popular Releases & Web Series episodes.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground shadow hover:opacity-90 active:scale-95 transition"
        >
          <span>+ Add Watch Title</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <input
          type="search"
          placeholder="Search watch titles..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 w-full sm:w-80 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        />

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar">
          {(["All", "Movie", "Web Series", "Anime"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryFilter(c)}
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

      {/* List of Watch Titles */}
      {loading ? (
        <div className="p-8 text-center text-sm text-muted-foreground">Loading watch titles...</div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No watch titles found. Click "+ Add Watch Title" to add your first OTT title.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredItems.map((item) => (
            <div
              key={item.slug}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                item.hidden ? "border-border/40 bg-card/40 opacity-60" : "border-border bg-card"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-muted border border-border/40">
                  {item.poster ? (
                    <img src={item.poster} alt={item.title} className="h-full w-full object-cover" />
                  ) : null}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-primary/20 px-1.5 py-0.2 text-[10px] font-bold text-primary">
                      {item.category}
                    </span>
                    <span className="rounded bg-secondary px-1.5 py-0.2 text-[10px] font-medium text-muted-foreground">
                      {item.badge}
                    </span>
                    {item.episodes && item.episodes.length > 0 && (
                      <span className="rounded bg-blue-500/20 px-1.5 py-0.2 text-[10px] font-bold text-blue-400">
                        • {item.episodes.length} Ep
                      </span>
                    )}
                    {item.pinned && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-400">
                        Pinned Hero
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-1 text-sm font-bold text-foreground">{item.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {item.rowPlacement} • {item.views} views
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleHide(item)}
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
                  onClick={() => deleteTitle(item.slug)}
                  className="rounded px-2 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Watch Title Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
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
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground"
                />
              </div>

              {/* 2. Poster URL */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">Poster / Thumbnail URL</label>
                <input
                  value={fPoster}
                  onChange={(e) => setFPoster(e.target.value)}
                  placeholder="https://... (image URL)"
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground"
                />
              </div>

              {/* 3. Category, Language, Badge */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Category</label>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value as any)}
                    className="h-9 w-full rounded-md border border-border bg-card px-2 text-foreground"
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
                    className="h-9 w-full rounded-md border border-border bg-card px-2 text-foreground"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-foreground">Badge</label>
                  <select
                    value={fBadge}
                    onChange={(e) => setFBadge(e.target.value as any)}
                    className="h-9 w-full rounded-md border border-border bg-card px-2 text-foreground"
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
                <label className="mb-1 block font-semibold text-foreground">Trailer / Preview URL (YouTube)</label>
                <input
                  value={fTrailerUrl}
                  onChange={(e) => setFTrailerUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground"
                />
              </div>

              {/* 5. STREAM LINK / EPISODES MANAGER */}
              {fCategory === "Movie" ? (
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Movie Stream / Watch Link *</label>
                  <input
                    value={fStreamUrl}
                    onChange={(e) => setFStreamUrl(e.target.value)}
                    placeholder="https://... (direct video embed URL)"
                    className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-primary/40 bg-card/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-display text-sm font-bold text-foreground">📺 Episodes Manager</h4>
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
                        className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-muted-foreground">Ep No</label>
                      <input
                        type="number"
                        min={1}
                        value={curEpNum}
                        onChange={(e) => setCurEpNum(Number(e.target.value))}
                        className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[11px] text-muted-foreground">Episode Title (Optional)</label>
                      <input
                        value={curEpTitle}
                        onChange={(e) => setCurEpTitle(e.target.value)}
                        placeholder="e.g. Grand Premiere"
                        className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      value={curEpLink}
                      onChange={(e) => setCurEpLink(e.target.value)}
                      placeholder="https://... (Episode stream link)"
                      className="h-9 flex-1 rounded-md border border-border bg-card px-2 text-xs"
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
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pt-2 border-t border-border/40">
                      {fEpisodes.map((ep) => (
                        <div
                          key={`${ep.s}-${ep.e}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card p-2"
                        >
                          <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary shrink-0">
                            S{ep.s} E{ep.e}
                          </span>
                          <input
                            value={ep.streamUrl}
                            onChange={(e) => handleUpdateEpisodeLink(ep.s, ep.e, e.target.value)}
                            placeholder="Paste stream link here..."
                            className="h-7 flex-1 rounded border border-border bg-background px-2 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveEpisode(ep.s, ep.e)}
                            className="text-destructive hover:opacity-80 px-1 font-bold text-xs"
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
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  विज़िटर '📥 Download' बटन दबाएगा तो सीधे इस पेज पर जाएगा। खाली छोड़ने पर वेबसाइट अपने आप नाम से डाउनलोड पेज खोज लेगी।
                </p>
              </div>

              {/* 7. Hero Spotlight & Row Placement */}
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fPinned}
                    onChange={(e) => setFPinned(e.target.checked)}
                    className="rounded border-border"
                  />
                  <span>Pin to Top Hero Banner (Always shown in top 5 carousel)</span>
                </label>

                <div>
                  <label className="mb-1 block font-semibold text-foreground">Row / Category Placement</label>
                  <select
                    value={fRowPlacement}
                    onChange={(e) => setFRowPlacement(e.target.value as any)}
                    className="h-9 w-full rounded-md border border-border bg-card px-2 text-foreground"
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
