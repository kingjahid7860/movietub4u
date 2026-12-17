import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export type WatchEpisode = {
  s: number;
  e: number;
  title?: string;
  streamUrl: string;
  thumbnail?: string;
  duration?: string;
};

export type WatchItem = {
  slug: string;
  title: string;
  poster: string;
  category: "Movie" | "Web Series" | "Anime";
  language: string;
  badge: "4K" | "HD" | "TRENDING" | "NEW";
  trailerUrl: string;
  streamUrl: string;
  episodes: WatchEpisode[];
  heroMode: "auto" | "pinned";
  pinned: boolean;
  rowPlacement: "Popular Releases" | "Trending Trailers" | "None";
  views: number;
  hidden: boolean;
  createdAt: string;
};

export function WatchPanel() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WatchItem | null>(null);

  // Form State
  const [fTitle, setFTitle] = useState("");
  const [fPoster, setFPoster] = useState("");
  const [fCategory, setFCategory] = useState<"Movie" | "Web Series" | "Anime">("Movie");
  const [fLanguage, setFLanguage] = useState("Hindi");
  const [fBadge, setFBadge] = useState<"4K" | "HD" | "TRENDING" | "NEW">("HD");
  const [fTrailerUrl, setFTrailerUrl] = useState("");
  const [fStreamUrl, setFStreamUrl] = useState("");
  const [fHeroMode, setFHeroMode] = useState<"auto" | "pinned">("auto");
  const [fPinned, setFPinned] = useState(false);
  const [fRowPlacement, setFRowPlacement] = useState<"Popular Releases" | "Trending Trailers" | "None">("Popular Releases");
  const [saving, setSaving] = useState(false);

  // Web Series / Anime Episodes State
  const [fEpisodes, setFEpisodes] = useState<WatchEpisode[]>([]);
  const [curSeason, setCurSeason] = useState(1);
  const [curEpNum, setCurEpNum] = useState(1);
  const [curEpTitle, setCurEpTitle] = useState("");
  const [curEpLink, setCurEpLink] = useState("");

  const fetchWatchTitles = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("titles")
        .select("slug,data,hidden")
        .eq("data->>is_watch", "true")
        .order("created_at", { ascending: false })
        .limit(100);

      if (!error && data) {
        const parsed: WatchItem[] = data.map((r: any) => ({
          slug: r.slug,
          title: r.data?.title || r.data?.t || "Untitled",
          poster: r.data?.poster || r.data?.p || "",
          category: r.data?.category || "Movie",
          language: r.data?.language || "Hindi",
          badge: r.data?.badge || "HD",
          trailerUrl: r.data?.trailerUrl || "",
          streamUrl: r.data?.streamUrl || "",
          episodes: Array.isArray(r.data?.episodes) ? r.data.episodes : [],
          heroMode: r.data?.heroMode || "auto",
          pinned: Boolean(r.data?.pinned),
          rowPlacement: r.data?.rowPlacement || "Popular Releases",
          views: Number(r.data?.views || 0),
          hidden: Boolean(r.hidden),
          createdAt: r.data?.createdAt || "",
        }));
        setItems(parsed);
      }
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
    setFEpisodes([]);
    setCurSeason(1);
    setCurEpNum(1);
    setCurEpTitle("");
    setCurEpLink("");
    setFHeroMode("auto");
    setFPinned(false);
    setFRowPlacement("Popular Releases");
    setModalOpen(true);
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
    setFEpisodes(item.episodes || []);
    setCurSeason(1);
    setCurEpNum((item.episodes?.length || 0) + 1);
    setCurEpTitle("");
    setCurEpLink("");
    setFHeroMode(item.heroMode);
    setFPinned(item.pinned);
    setFRowPlacement(item.rowPlacement);
    setModalOpen(true);
  };

  // Episode Add Handler
  const handleAddEpisode = () => {
    if (!curEpLink.trim()) {
      alert("Episode stream link is required!");
      return;
    }
    const newEp: WatchEpisode = {
      s: Number(curSeason) || 1,
      e: Number(curEpNum) || 1,
      title: curEpTitle.trim() || `Episode ${curEpNum}`,
      streamUrl: curEpLink.trim(),
    };

    // Replace if same S and E exists, otherwise append
    setFEpisodes((prev) => {
      const filtered = prev.filter((x) => !(x.s === newEp.s && x.e === newEp.e));
      return [...filtered, newEp].sort((a, b) => a.s - b.s || a.e - b.e);
    });

    setCurEpNum((prev) => prev + 1);
    setCurEpTitle("");
    setCurEpLink("");
  };

  // Bulk Generator: Adds 10 blank slots for Season X
  const handleBulkAdd10 = () => {
    const s = Number(curSeason) || 1;
    const startE = (fEpisodes.filter((x) => x.s === s).pop()?.e || 0) + 1;
    const newBatch: WatchEpisode[] = [];
    for (let i = 0; i < 10; i++) {
      const e = startE + i;
      newBatch.push({ s, e, title: `Episode ${e}`, streamUrl: "" });
    }
    setFEpisodes((prev) => [...prev, ...newBatch].sort((a, b) => a.s - b.s || a.e - b.e));
    setCurEpNum(startE + 10);
  };

  const handleRemoveEpisode = (s: number, e: number) => {
    setFEpisodes((prev) => prev.filter((x) => !(x.s === s && x.e === e)));
  };

  const handleUpdateEpisodeLink = (s: number, e: number, link: string) => {
    setFEpisodes((prev) => prev.map((x) => (x.s === s && x.e === e ? { ...x, streamUrl: link } : x)));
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
          .replace(/^-|-$/g, "")}-${Date.now().toString().slice(-4)}`;

      const payload = {
        is_watch: "true",
        title: fTitle.trim(),
        poster: fPoster.trim(),
        category: fCategory,
        language: fLanguage.trim(),
        badge: fBadge,
        trailerUrl: fTrailerUrl.trim(),
        streamUrl: fCategory === "Movie" ? fStreamUrl.trim() : (fEpisodes[0]?.streamUrl || ""),
        episodes: fCategory !== "Movie" ? fEpisodes : [],
        heroMode: fHeroMode,
        pinned: fPinned,
        rowPlacement: fRowPlacement,
        views: editingItem ? editingItem.views : 0,
        createdAt: editingItem?.createdAt || new Date().toISOString(),
      };

      if (editingItem) {
        await supabase.from("titles").update({ data: payload }).eq("slug", slug);
      } else {
        await supabase.from("titles").insert({ slug, data: payload, hidden: false });
      }

      setModalOpen(false);
      await fetchWatchTitles();
    } catch (err: any) {
      alert("Error saving: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slug: string) => {
    if (!confirm("Are you sure you want to delete this watch title?")) return;
    await supabase.from("titles").delete().eq("slug", slug);
    setItems((prev) => prev.filter((x) => x.slug !== slug));
  };

  const handleToggleHide = async (item: WatchItem) => {
    const nextHidden = !item.hidden;
    await supabase.from("titles").update({ hidden: nextHidden }).eq("slug", item.slug);
    setItems((prev) => prev.map((x) => (x.slug === item.slug ? { ...x, hidden: nextHidden } : x)));
  };

  const filtered = items.filter((x) => {
    if (categoryFilter !== "All" && x.category !== categoryFilter) return false;
    if (search && !x.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card/60 p-4 backdrop-blur">
        <div>
          <h2 className="font-display text-2xl tracking-wider text-foreground">WATCH TITLES</h2>
          <p className="text-xs text-muted-foreground">{items.length} titles in Movietub4u Player catalog</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-[0_0_15px_rgba(239,68,68,0.5)] transition hover:bg-primary/90"
        >
          <span>+ Add Watch title</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search watch titles..."
          className="h-10 flex-1 rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <div className="flex gap-1.5 overflow-x-auto">
          {["All", "Movie", "Web Series", "Anime"].map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(c)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                categoryFilter === c ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-secondary"
              }`}
            >
              {c === "All" ? "All Watch" : c}
            </button>
          ))}
        </div>
      </div>

      {/* Watch Titles Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading watch titles...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          No watch titles found. Click "+ Add Watch title" to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div key={item.slug} className={`flex gap-3 rounded-xl border p-3 transition ${item.hidden ? "border-border/40 bg-card/30 opacity-60" : "border-border bg-card"}`}>
              <div className="h-24 w-16 shrink-0 overflow-hidden rounded-md bg-secondary">
                {item.poster ? <img src={item.poster} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[10px]">No Poster</div>}
              </div>
              <div className="flex flex-1 flex-col justify-between overflow-hidden text-xs">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-bold text-primary">{item.badge}</span>
                    <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">{item.category}</span>
                    {item.pinned && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">Pinned 📌</span>}
                  </div>
                  <h3 className="mt-1 truncate font-semibold text-foreground" title={item.title}>{item.title}</h3>
                  <p className="text-[11px] text-muted-foreground">
                    👁 {item.views.toLocaleString()} views
                    {item.category !== "Movie" && ` • ${item.episodes?.length || 0} Ep`}
                  </p>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <button onClick={() => openEditModal(item)} className="rounded bg-secondary px-2.5 py-1 text-[11px] font-semibold hover:text-primary">Edit</button>
                  <button onClick={() => handleToggleHide(item)} className="rounded bg-secondary px-2.5 py-1 text-[11px] hover:text-foreground">{item.hidden ? "Show" : "Hide"}</button>
                  <button onClick={() => handleDelete(item.slug)} className="rounded bg-destructive/10 px-2.5 py-1 text-[11px] font-semibold text-destructive hover:bg-destructive/20">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal Drawer */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-[#0E0E0E] p-6 shadow-2xl">
            <h3 className="mb-4 font-display text-2xl tracking-wide text-foreground">
              {editingItem ? "Edit Watch Title" : "+ Add Watch Title"}
            </h3>
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* 1. Title */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">Title *</label>
                <input required value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="e.g. Stranger Things or Avengers" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground" />
              </div>

              {/* 2. Poster */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">Poster / Thumbnail URL</label>
                <input value={fPoster} onChange={(e) => setFPoster(e.target.value)} placeholder="https://..." className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground" />
              </div>

              {/* 3. Category, Language, Badge */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Category</label>
                  <select value={fCategory} onChange={(e) => setFCategory(e.target.value as any)} className="h-10 w-full rounded-lg border border-border bg-card px-2 text-foreground">
                    <option value="Movie">Movie</option>
                    <option value="Web Series">Web Series</option>
                    <option value="Anime">Anime</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Language</label>
                  <input value={fLanguage} onChange={(e) => setFLanguage(e.target.value)} placeholder="Hindi / Dual" className="h-10 w-full rounded-lg border border-border bg-card px-2 text-foreground" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Badge</label>
                  <select value={fBadge} onChange={(e) => setFBadge(e.target.value as any)} className="h-10 w-full rounded-lg border border-border bg-card px-2 text-foreground">
                    <option value="HD">HD</option>
                    <option value="4K">4K</option>
                    <option value="TRENDING">TRENDING</option>
                    <option value="NEW">NEW</option>
                  </select>
                </div>
              </div>

              {/* 4. Trailer URL */}
              <div>
                <label className="mb-1 block font-semibold text-foreground">Trailer / Preview YouTube URL (for Hero Banner)</label>
                <input value={fTrailerUrl} onChange={(e) => setFTrailerUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground" />
              </div>

              {/* 5. STREAM LINK / EPISODES MANAGER */}
              {fCategory === "Movie" ? (
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Movie Stream / Watch Link *</label>
                  <input value={fStreamUrl} onChange={(e) => setFStreamUrl(e.target.value)} placeholder="https://... (direct video embed URL)" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-foreground" />
                </div>
              ) : (
                <div className="rounded-xl border border-primary/40 bg-card/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold text-sm text-primary">📺 {fCategory} Episodes Manager</span>
                      <p className="text-[11px] text-muted-foreground">{fEpisodes.length} Episodes Added</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleBulkAdd10}
                      className="rounded bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-primary hover:text-primary-foreground"
                    >
                      + Add 10 Slots for Season {curSeason}
                    </button>
                  </div>

                  {/* Quick Add Bar */}
                  <div className="grid grid-cols-12 gap-2 bg-[#121212] p-2.5 rounded-lg border border-border">
                    <div className="col-span-2">
                      <label className="text-[10px] text-muted-foreground">Season</label>
                      <input
                        type="number"
                        min="1"
                        value={curSeason}
                        onChange={(e) => setCurSeason(Number(e.target.value))}
                        className="h-8 w-full rounded border border-border bg-card px-2 text-foreground"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-muted-foreground">Episode</label>
                      <input
                        type="number"
                        min="1"
                        value={curEpNum}
                        onChange={(e) => setCurEpNum(Number(e.target.value))}
                        className="h-8 w-full rounded border border-border bg-card px-2 text-foreground"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-muted-foreground">Title (Optional)</label>
                      <input
                        value={curEpTitle}
                        onChange={(e) => setCurEpTitle(e.target.value)}
                        placeholder={`Ep ${curEpNum}`}
                        className="h-8 w-full rounded border border-border bg-card px-2 text-foreground"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="text-[10px] text-muted-foreground">Stream Link</label>
                      <input
                        value={curEpLink}
                        onChange={(e) => setCurEpLink(e.target.value)}
                        placeholder="https://embed..."
                        className="h-8 w-full rounded border border-border bg-card px-2 text-foreground"
                      />
                    </div>
                    <div className="col-span-2 flex items-end">
                      <button
                        type="button"
                        onClick={handleAddEpisode}
                        className="h-8 w-full rounded bg-primary font-bold text-primary-foreground hover:bg-primary/90"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* Added Episodes List */}
                  {fEpisodes.length > 0 && (
                    <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-lg border border-border/60 bg-[#0A0A0A] p-2">
                      {fEpisodes.map((ep) => (
                        <div key={`${ep.s}-${ep.e}`} className="flex items-center justify-between gap-2 rounded bg-card/80 px-2.5 py-1.5 text-[11px]">
                          <span className="font-bold text-primary">S{ep.s} E{ep.e}</span>
                          <span className="truncate flex-1 text-muted-foreground">{ep.title}</span>
                          <input
                            type="text"
                            value={ep.streamUrl}
                            onChange={(e) => handleUpdateEpisodeLink(ep.s, ep.e, e.target.value)}
                            placeholder="Paste stream link here"
                            className="h-7 w-48 rounded border border-border bg-[#111] px-2 text-[10px] text-foreground"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveEpisode(ep.s, ep.e)}
                            className="text-destructive hover:underline text-[10px]"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 6. Hero Mode & Placement */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-foreground">Row Placement</label>
                  <select value={fRowPlacement} onChange={(e) => setFRowPlacement(e.target.value as any)} className="h-10 w-full rounded-lg border border-border bg-card px-2 text-foreground">
                    <option value="Popular Releases">Popular Releases</option>
                    <option value="Trending Trailers">Trending Trailers</option>
                    <option value="None">None (Catalog Only)</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input type="checkbox" id="pinnedToggle" checked={fPinned} onChange={(e) => setFPinned(e.target.checked)} className="h-4 w-4 rounded border-border" />
                  <label htmlFor="pinnedToggle" className="font-semibold text-foreground">Pin to Top Hero Banner 📌</label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-border px-4 py-2 font-semibold text-muted-foreground hover:bg-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="rounded-lg bg-primary px-6 py-2 font-bold text-primary-foreground hover:bg-primary/90">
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
