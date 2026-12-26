import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { refresh, titlesQ, type Row } from "@/components/admin/data";
import { INDUSTRIES, type DlLink, type Episode, type Movie } from "@/lib/movies";

type TabMode = "missing" | "dup" | "none" | "partial" | "all" | "groups";
type LinkStatus = "none" | "partial" | "ok";
type SortMode = "new" | "dup" | "year" | "az";

type Draft = {
  dl: string;
  links: DlLink[];
  episodes: Episode[];
  upcoming: boolean;
};

type UndoEntry = {
  label: string;
  snapshots: { slug: string; data: Movie }[];
};

const PAGE_SIZE = 20;
const QUICK_LABELS = ["4K", "1080p", "720p", "480p", "Zip Pack"] as const;

const hasUrl = (u?: string): boolean => typeof u === "string" && u.trim().length > 0;
const normUrl = (u?: string): string => (u ?? "").trim().replace(/\/+$/, "").toLowerCase();
const isValidHttp = (u?: string): boolean => /^https?:\/\/\S+$/i.test((u ?? "").trim());

function hostOf(u: string): string {
  try {
    return new URL(u.trim()).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function previewText(u: string): string {
  try {
    const parsed = new URL(u.trim());
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const shortPath = path.length > 42 ? `${path.slice(0, 42)}…` : path;
    return `${parsed.hostname.replace(/^www\./i, "")}${shortPath}`;
  } catch {
    return u.trim().slice(0, 48);
  }
}

function cloneLinks(links?: DlLink[]): DlLink[] {
  return (links ?? []).map((l) => ({
    label: l.label ?? "",
    url: l.url ?? "",
    ...(l.watchUrl ? { watchUrl: l.watchUrl } : {}),
    ...(l.quality ? { quality: l.quality } : {}),
  }));
}

function cloneEpisodes(episodes?: Episode[]): Episode[] {
  return (episodes ?? []).map((e) => ({
    s: Number(e.s) || 1,
    e: Number(e.e) || 1,
    title: e.title ?? "",
    url: e.url ?? "",
    ...(e.watchUrl ? { watchUrl: e.watchUrl } : {}),
    ...(e.audio ? { audio: e.audio } : {}),
    ...(e.img ? { img: e.img } : {}),
    ...(e.date ? { date: e.date } : {}),
    ...(e.dur ? { dur: e.dur } : {}),
  }));
}

function rowToDraft(r: Row): Draft {
  const m = r.data;
  const links = cloneLinks(m.links);
  if (hasUrl(m.dl) && !links.some((l) => normUrl(l.url) === normUrl(m.dl))) {
    links.unshift({ label: "Download Now", url: (m.dl ?? "").trim() });
  }
  return {
    dl: "",
    links,
    episodes: cloneEpisodes(m.episodes),
    upcoming: m.upcoming === true,
  };
}

function allRowUrls(m: Movie): string[] {
  const out: string[] = [];
  if (hasUrl(m.dl)) out.push(normUrl(m.dl));
  for (const l of m.links ?? []) {
    if (hasUrl(l.url)) out.push(normUrl(l.url));
  }
  for (const e of m.episodes ?? []) {
    if (hasUrl(e.url)) out.push(normUrl(e.url));
  }
  return out;
}

function buildUpdatedMovie(base: Movie, draft: Draft): Movie {
  const cleanedLinks: DlLink[] = draft.links
    .filter((l) => hasUrl(l.url) || hasUrl(l.watchUrl))
    .map((l) => ({
      label: l.label.trim() || "Download",
      url: l.url.trim(),
      ...(hasUrl(l.watchUrl) ? { watchUrl: (l.watchUrl ?? "").trim() } : {}),
      ...(l.quality?.trim() ? { quality: l.quality.trim() } : {}),
    }));

  const cleanedEpisodes: Episode[] = draft.episodes.map((e) => ({
    ...e,
    s: Number(e.s) || 1,
    e: Number(e.e) || 1,
    title: e.title.trim() || `Episode ${Number(e.e) || 1}`,
    url: (e.url ?? "").trim(),
    ...(hasUrl(e.watchUrl) ? { watchUrl: (e.watchUrl ?? "").trim() } : {}),
  }));

  const hasAnyDl =
    cleanedLinks.some((l) => hasUrl(l.url)) || cleanedEpisodes.some((e) => hasUrl(e.url));

  const next: Movie = {
    ...base,
    dl: "",
    links: cleanedLinks,
    episodes: cleanedEpisodes,
    upcoming: draft.upcoming,
    ...(hasAnyDl &&
    !draft.upcoming &&
    typeof base.release === "string" &&
    base.release.toLowerCase().includes("coming soon")
      ? { release: String(base.y || "") }
      : {}),
  };

  return next;
}

function draftSignature(d: Draft): string {
  return JSON.stringify({
    links: d.links.map((l) => [l.label.trim(), l.url.trim(), (l.watchUrl ?? "").trim()]),
    episodes: d.episodes.map((e) => [e.s, e.e, e.title.trim(), (e.url ?? "").trim(), (e.watchUrl ?? "").trim()]),
    upcoming: d.upcoming,
  });
}

function linkStatus(r: Row): { status: LinkStatus; missingEp: number; totalEp: number } {
  const m = r.data;
  const movieLinks = hasUrl(m.dl) || (m.links ?? []).some((l) => hasUrl(l.url));
  const eps = m.episodes ?? [];
  const epWith = eps.filter((e) => hasUrl(e.url)).length;
  if (m.type === "Movie" || eps.length === 0) {
    return { status: movieLinks ? "ok" : "none", missingEp: 0, totalEp: 0 };
  }
  const missingEp = eps.length - epWith;
  if (epWith === 0 && !movieLinks) return { status: "none", missingEp, totalEp: eps.length };
  if (missingEp > 0) return { status: "partial", missingEp, totalEp: eps.length };
  return { status: "ok", missingEp: 0, totalEp: eps.length };
}

function csvCell(v: string | number): string {
  const s = String(v ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

async function pasteFromClipboard(onValue: (text: string) => void) {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (!text) {
      toast.info("Clipboard khali hai");
      return;
    }
    onValue(text);
    toast.success("Link paste ho gaya");
  } catch {
    toast.error("Clipboard access nahi mila — box mein manually paste karein");
  }
}

export function MissingLinks({ onEdit }: { onEdit: (r: Row) => void }) {
  const qc = useQueryClient();
  const { data: rows = [], isLoading, error } = useQuery(titlesQ);

  // Filters & navigation
  const [tab, setTab] = useState<TabMode>("missing");
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [industry, setIndustry] = useState("all");
  const [lang, setLang] = useState("all");
  const [year, setYear] = useState("all");
  const [domainFilter, setDomainFilter] = useState("all");
  const [hidden, setHidden] = useState(false);
  const [sort, setSort] = useState<SortMode>("dup");
  const [page, setPage] = useState(1);

  // Editing state
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({});
  const [savedFlash, setSavedFlash] = useState<Record<string, boolean>>({});
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);

  // Card UI state
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [openSeasons, setOpenSeasons] = useState<Record<string, number>>({});
  const [bulkEpOpen, setBulkEpOpen] = useState<Record<string, boolean>>({});
  const [bulkEpText, setBulkEpText] = useState<Record<string, string>>({});
  const [genState, setGenState] = useState<Record<string, { s: number; from: number; to: number }>>({});

  // One-by-one focus mode
  const [focusMode, setFocusMode] = useState(false);
  const [focusIdx, setFocusIdx] = useState(0);

  // Domain find-replace toolbar
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  // Duplicate group selection
  const [groupSelected, setGroupSelected] = useState<Record<string, string[]>>({});
  const [groupCleaning, setGroupCleaning] = useState<Record<string, boolean>>({});

    const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>({});
  const [groupPage, setGroupPage] = useState<Record<string, number>>({});
  const GROUP_CARD_PAGE = 10;
  
  // Global URL -> slugs map (from saved DB rows)
  const urlToSlugs = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of rows) {
      for (const u of allRowUrls(r.data)) {
        let set = map.get(u);
        if (!set) {
          set = new Set<string>();
          map.set(u, set);
        }
        set.add(r.slug);
      }
    }
    return map;
  }, [rows]);

  const rowBySlug = useMemo(() => {
    const m = new Map<string, Row>();
    for (const r of rows) m.set(r.slug, r);
    return m;
  }, [rows]);

  // Duplicate groups (sorted by most shared titles)
  const duplicateGroups = useMemo(() => {
    const groups: { url: string; slugs: string[]; sampleTitle: string }[] = [];
    for (const [url, set] of urlToSlugs.entries()) {
      if (set.size >= 2) {
        const slugs = [...set];
        const first = slugs[0] ? rowBySlug.get(slugs[0]) : undefined;
        groups.push({
          url,
          slugs,
          sampleTitle: first?.data.t ?? slugs[0] ?? "Unknown",
        });
      }
    }
    groups.sort((a, b) => b.slugs.length - a.slugs.length);
    return groups;
  }, [urlToSlugs, rowBySlug]);

  const enriched = useMemo(() => {
    return rows.map((r) => {
      const st = linkStatus(r);
      const urls = new Set(allRowUrls(r.data));
      let dupUrls = 0;
      let maxShared = 1;
      for (const u of urls) {
        const count = urlToSlugs.get(u)?.size ?? 0;
        if (count >= 2) {
          dupUrls++;
          if (count > maxShared) maxShared = count;
        }
      }
      const hosts = new Set<string>();
      for (const u of urls) {
        const h = hostOf(u);
        if (h) hosts.add(h);
      }
      return { r, ...st, dupUrls, maxShared, hosts };
    });
  }, [rows, urlToSlugs]);
    const enrichedBySlug = useMemo(() => {
    const map = new Map<string, (typeof enriched)[number]>();
    for (const item of enriched) map.set(item.r.slug, item);
    return map;
  }, [enriched]);

  const langs = useMemo(
    () => [...new Set(rows.map((r) => r.data.lang).filter(Boolean))].sort(),
    [rows],
  );
  const years = useMemo(
    () => [...new Set(rows.map((r) => r.data.y).filter(Boolean))].sort((a, b) => b - a),
    [rows],
  );
  const domains = useMemo(() => {
    const set = new Set<string>();
    for (const item of enriched) {
      for (const h of item.hosts) set.add(h);
    }
    return [...set].sort();
  }, [enriched]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = enriched.filter((item) => {
      const { r, status, dupUrls, hosts } = item;
      if (!hidden && r.hidden) return false;
      if (tab === "missing" && status === "ok") return false;
      if (tab === "none" && status !== "none") return false;
      if (tab === "partial" && status !== "partial") return false;
      if (tab === "dup" && dupUrls === 0) return false;
      if (type !== "all" && r.data.type !== type) return false;
      if (industry !== "all" && r.data.industry !== industry) return false;
      if (lang !== "all" && r.data.lang !== lang) return false;
      if (year !== "all" && String(r.data.y) !== year) return false;
      if (domainFilter !== "all" && !hosts.has(domainFilter)) return false;
      if (needle) {
        const inTitle = r.data.t.toLowerCase().includes(needle);
        const inSlug = r.slug.toLowerCase().includes(needle);
        const inUrl = allRowUrls(r.data).some((u) => u.includes(needle));
        if (!inTitle && !inSlug && !inUrl) return false;
      }
      return true;
    });

    out.sort((a, b) => {
      if (sort === "dup") {
        if (b.maxShared !== a.maxShared) return b.maxShared - a.maxShared;
        if (b.dupUrls !== a.dupUrls) return b.dupUrls - a.dupUrls;
        return b.r.created_at.localeCompare(a.r.created_at);
      }
      if (sort === "az") return a.r.data.t.localeCompare(b.r.data.t);
      if (sort === "year") return (b.r.data.y ?? 0) - (a.r.data.y ?? 0);
      return b.r.created_at.localeCompare(a.r.created_at);
    });
    return out;
  }, [enriched, hidden, tab, type, industry, lang, year, domainFilter, q, sort]);

  useEffect(() => {
    setPage(1);
    setFocusIdx(0);
  }, [tab, q, type, industry, lang, year, domainFilter, hidden, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const focusItem = filtered[Math.min(focusIdx, Math.max(0, filtered.length - 1))];

  const missingCountByType = (t: string) =>
    enriched.filter((x) => x.status !== "ok" && x.r.data.type === t).length;
  const dupTitlesCount = useMemo(
    () => enriched.filter((x) => x.dupUrls > 0).length,
    [enriched],
  );

  // Dirty drafts
  const dirtySlugs = useMemo(() => {
    const out: string[] = [];
    for (const [slug, d] of Object.entries(drafts)) {
      const row = rowBySlug.get(slug);
      if (!row) continue;
      if (draftSignature(d) !== draftSignature(rowToDraft(row))) {
        out.push(slug);
      }
    }
    return out;
  }, [drafts, rowBySlug]);

  const getDraft = (r: Row): Draft => drafts[r.slug] ?? rowToDraft(r);

  const updateDraft = (r: Row, updater: (prev: Draft) => Draft) => {
    setDrafts((prev) => {
      const base = prev[r.slug] ?? rowToDraft(r);
      return { ...prev, [r.slug]: updater(base) };
    });
  };

  const resetDraft = (slug: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[slug];
      return next;
    });
  };

  const dupInfoForUrl = (slug: string, rawUrl: string, localCounts: Map<string, number>) => {
    const n = normUrl(rawUrl);
    if (!n) return { sharedOther: 0, localDup: false };
    const dbSet = urlToSlugs.get(n);
    let sharedOther = 0;
    if (dbSet) {
      sharedOther = dbSet.has(slug) ? dbSet.size - 1 : dbSet.size;
    }
    const localDup = (localCounts.get(n) ?? 0) >= 2;
    return { sharedOther, localDup };
  };

  const saveOne = async (r: Row): Promise<boolean> => {
    const draft = drafts[r.slug];
    if (!draft) return false;
    setSavingMap((p) => ({ ...p, [r.slug]: true }));
    const oldSnapshot: Movie = JSON.parse(JSON.stringify(r.data)) as Movie;
    const nextMovie = buildUpdatedMovie(r.data, draft);

    const { error: updErr } = await supabase
      .from("titles")
      .update({
        data: nextMovie as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", r.slug);

    setSavingMap((p) => ({ ...p, [r.slug]: false }));

    if (updErr) {
      toast.error(`${r.data.t}: ${updErr.message}`);
      return false;
    }

    setUndoStack((prev) => [{ label: `${r.data.t} saved`, snapshots: [{ slug: r.slug, data: oldSnapshot }] }, ...prev].slice(0, 10));
    resetDraft(r.slug);
    setSavedFlash((p) => ({ ...p, [r.slug]: true }));
    setTimeout(() => {
      setSavedFlash((p) => ({ ...p, [r.slug]: false }));
    }, 2200);
    await refresh(qc);
    toast.success(`Saved: ${r.data.t}`);
    return true;
  };

  const saveAllDirty = async () => {
    if (dirtySlugs.length === 0) return;
    setBulkSaving(true);
    const snapshots: { slug: string; data: Movie }[] = [];
    let okCount = 0;

    for (let i = 0; i < dirtySlugs.length; i++) {
      const slug = dirtySlugs[i];
      if (!slug) continue;
      const r = rowBySlug.get(slug);
      const d = drafts[slug];
      if (!r || !d) continue;
      setBulkProgress(`${i + 1}/${dirtySlugs.length} saving…`);
      snapshots.push({ slug, data: JSON.parse(JSON.stringify(r.data)) as Movie });
      const nextMovie = buildUpdatedMovie(r.data, d);
      const { error: updErr } = await supabase
        .from("titles")
        .update({
          data: nextMovie as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        })
        .eq("slug", slug);
      if (!updErr) {
        okCount++;
        resetDraft(slug);
      }
    }

    setBulkSaving(false);
    setBulkProgress("");
    if (snapshots.length > 0 && okCount > 0) {
      setUndoStack((prev) => [{ label: `${okCount} titles bulk saved`, snapshots }, ...prev].slice(0, 10));
    }
    await refresh(qc);
    toast.success(`${okCount}/${dirtySlugs.length} titles save ho gaye`);
  };

  const handleUndo = async () => {
    const last = undoStack[0];
    if (!last) return;
    setBulkSaving(true);
    setBulkProgress("Undo ho raha hai…");
    let restored = 0;
    for (const snap of last.snapshots) {
      const { error: updErr } = await supabase
        .from("titles")
        .update({
          data: snap.data as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        })
        .eq("slug", snap.slug);
      if (!updErr) restored++;
    }
    setUndoStack((prev) => prev.slice(1));
    setBulkSaving(false);
    setBulkProgress("");
    await refresh(qc);
    toast.success(`Undo done: ${restored} title wapas aa gaye`);
  };

  const cleanGroupUrl = async (urlKey: string, targetSlugs: string[]) => {
    if (targetSlugs.length === 0) return;
    if (!confirm(`Kya ${targetSlugs.length} titles se yeh duplicate link hata dein?\n(Movies delete nahi hongi, sirf yeh galat link hatega.)`)) return;
    setGroupCleaning((p) => ({ ...p, [urlKey]: true }));
    const snapshots: { slug: string; data: Movie }[] = [];
    let cleaned = 0;

    for (const slug of targetSlugs) {
      const r = rowBySlug.get(slug);
      if (!r) continue;
      snapshots.push({ slug, data: JSON.parse(JSON.stringify(r.data)) as Movie });
      const nextLinks = (r.data.links ?? []).filter((l) => normUrl(l.url) !== urlKey);
      const nextEpisodes = (r.data.episodes ?? []).map((e) =>
        normUrl(e.url) === urlKey ? { ...e, url: "" } : e,
      );
      const nextDl = normUrl(r.data.dl) === urlKey ? "" : r.data.dl;
      const nextMovie: Movie = {
        ...r.data,
        ...(nextDl ? { dl: nextDl } : { dl: "" }),
        links: nextLinks,
        episodes: nextEpisodes,
      };
      const { error: updErr } = await supabase
        .from("titles")
        .update({
          data: nextMovie as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        })
        .eq("slug", slug);
      if (!updErr) cleaned++;
    }

    setGroupCleaning((p) => ({ ...p, [urlKey]: false }));
    if (cleaned > 0) {
      setUndoStack((prev) => [{ label: `Cleaned dup link (${cleaned})`, snapshots }, ...prev].slice(0, 10));
      setGroupSelected((p) => {
        const next = { ...p };
        delete next[urlKey];
        return next;
      });
    }
    await refresh(qc);
    toast.success(`${cleaned} titles se duplicate link hat gaya`);
  };

  const applyFindReplace = async () => {
    const f = findText.trim();
    const rep = replaceText.trim();
    if (!f || !rep) {
      toast.error("Find aur Replace dono likhein");
      return;
    }
    const candidates = filtered.filter((item) =>
      allRowUrls(item.r.data).some((u) => u.includes(f.toLowerCase())),
    );
    if (candidates.length === 0) {
      toast.info("Current filter mein koi matching link nahi mila");
      return;
    }
    if (!confirm(`${candidates.length} titles mein "${f}" ko "${rep}" se replace karein?`)) return;

    setBulkSaving(true);
    const snapshots: { slug: string; data: Movie }[] = [];
    let updated = 0;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c) continue;
      setBulkProgress(`${i + 1}/${candidates.length} replacing…`);
      const r = c.r;
      snapshots.push({ slug: r.slug, data: JSON.parse(JSON.stringify(r.data)) as Movie });

      const replaceIn = (val?: string) => (val ? val.split(f).join(rep) : "");
      const nextMovie: Movie = {
        ...r.data,
        dl: replaceIn(r.data.dl),
        links: (r.data.links ?? []).map((l) => ({
          ...l,
          url: replaceIn(l.url),
          ...(l.watchUrl ? { watchUrl: replaceIn(l.watchUrl) } : {}),
        })),
        episodes: (r.data.episodes ?? []).map((e) => ({
          ...e,
          url: replaceIn(e.url),
          ...(e.watchUrl ? { watchUrl: replaceIn(e.watchUrl) } : {}),
        })),
      };
      const { error: updErr } = await supabase
        .from("titles")
        .update({
          data: nextMovie as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        })
        .eq("slug", r.slug);
      if (!updErr) updated++;
    }

    setBulkSaving(false);
    setBulkProgress("");
    if (updated > 0) {
      setUndoStack((prev) => [{ label: `Replace "${f}" (${updated})`, snapshots }, ...prev].slice(0, 10));
    }
    await refresh(qc);
    toast.success(`${updated} titles update ho gaye`);
  };

  const exportCsv = () => {
    const header = ["Title", "Year", "Type", "Slug", "Status", "DupURLs", "MaxShared", "Links"];
    const lines = [header.map(csvCell).join(",")];
    for (const item of filtered) {
      const { r, status, dupUrls, maxShared } = item;
      const urls = allRowUrls(r.data).join(" | ");
      lines.push([r.data.t, r.data.y, r.data.type, r.slug, status, dupUrls, maxShared, urls].map(csvCell).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `movietub4u-links-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(`${filtered.length} titles CSV download ho gaya`);
  };

  const sel = "rounded-md border border-border bg-background px-2 py-2 text-xs sm:text-sm";
  const btnMini = "rounded border border-border bg-secondary px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-muted";

  const renderUrlPreview = (url: string, label: string, dup: { sharedOther: number; localDup: boolean }) => {
    const trimmed = url.trim();
    if (!trimmed) return null;
    const valid = isValidHttp(trimmed);
        return (
      <div className="mt-1 flex flex-wrap items-center gap-1.5 rounded bg-secondary/60 px-2 py-1 text-[11px]">
        {valid && (
          <a
            href={trimmed}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-none rounded bg-primary/15 px-2 py-0.5 font-semibold text-primary hover:bg-primary/25"
            title={`${label} preview new tab mein kholo`}
          >
            Preview ↗
          </a>
        )}
        <span className={`font-mono break-all ${valid ? "text-muted-foreground" : "text-destructive"}`}>
          {valid ? previewText(trimmed) : "Invalid URL (https:// se start hona chahiye)"}
        </span>
        {dup.sharedOther > 0 && (
          <span className="w-full rounded bg-destructive/15 px-1.5 py-0.5 font-semibold text-destructive">
            ⚠ Yeh link pehle se {dup.sharedOther} aur title mein laga hai!
          </span>
        )}
        {dup.localDup && (
          <span className="w-full rounded bg-destructive/15 px-1.5 py-0.5 font-semibold text-destructive">
            ⚠ Same link is card mein 2 baar paste ho gaya hai!
          </span>
        )}
      </div>
    );
  };

  const renderCard = (
    item: (typeof enriched)[number],
    opts?: { isFocus?: boolean; onSavedNext?: () => void },
  ) => {
    const { r, status: st, missingEp, totalEp, dupUrls, maxShared } = item;
    const draft = getDraft(r);
    const isDirty = draftSignature(draft) !== draftSignature(rowToDraft(r));
    const isSaving = !!savingMap[r.slug];
    const isFlashed = !!savedFlash[r.slug];
    const isSeriesLike = r.data.type !== "Movie" || draft.episodes.length > 0;
    const isExpanded = opts?.isFocus ? true : expandedCards[r.slug] ?? true;

    // Local duplicate count inside this card
    const localCounts = new Map<string, number>();
    for (const l of draft.links) {
      const n = normUrl(l.url);
      if (n) localCounts.set(n, (localCounts.get(n) ?? 0) + 1);
    }
    for (const e of draft.episodes) {
      const n = normUrl(e.url);
      if (n) localCounts.set(n, (localCounts.get(n) ?? 0) + 1);
    }

    // Group episodes by season
    const seasonNumbers = [...new Set(draft.episodes.map((e) => Number(e.s) || 1))].sort((a, b) => a - b);
    const activeSeason = openSeasons[r.slug] ?? seasonNumbers[0] ?? 1;
    const seasonEps = draft.episodes
      .map((ep, idx) => ({ ep, idx }))
      .filter(({ ep }) => (Number(ep.s) || 1) === activeSeason)
      .sort((a, b) => (Number(a.ep.e) || 0) - (Number(b.ep.e) || 0));

    const gen = genState[r.slug] ?? { s: activeSeason, from: 1, to: 8 };

    const addLink = (presetLabel?: string) => {
      updateDraft(r, (d) => ({
        ...d,
        links: [...d.links, { label: presetLabel ?? "1080p", url: "" }],
        ...(d.upcoming ? { upcoming: false } : {}),
      }));
    };

    const moveLink = (idx: number, dir: -1 | 1) => {
      updateDraft(r, (d) => {
        const target = idx + dir;
        if (target < 0 || target >= d.links.length) return d;
        const copy = [...d.links];
        const a = copy[idx];
        const b = copy[target];
        if (!a || !b) return d;
        copy[idx] = b;
        copy[target] = a;
        return { ...d, links: copy };
      });
    };

    const generateEpisodes = () => {
      const sNum = Math.max(1, Number(gen.s) || 1);
      const fromNum = Math.max(1, Number(gen.from) || 1);
      const toNum = Math.max(fromNum, Math.min(fromNum + 99, Number(gen.to) || fromNum));
      updateDraft(r, (d) => {
        const existing = new Set(d.episodes.map((e) => `${Number(e.s) || 1}-${Number(e.e) || 1}`));
        const added: Episode[] = [];
        for (let n = fromNum; n <= toNum; n++) {
          if (!existing.has(`${sNum}-${n}`)) {
            added.push({ s: sNum, e: n, title: `Episode ${n}`, url: "" });
          }
        }
        if (added.length === 0) {
          toast.info("Yeh saare episodes pehle se bane hain");
          return d;
        }
        toast.success(`Season ${sNum} ke ${added.length} episode boxes ban gaye`);
        return { ...d, episodes: [...d.episodes, ...added], upcoming: false };
      });
      setOpenSeasons((p) => ({ ...p, [r.slug]: sNum }));
    };

    const applyBulkEpisodes = () => {
      const raw = bulkEpText[r.slug] ?? "";
      const urls = raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (urls.length === 0) {
        toast.error("Har line par ek episode link paste karein");
        return;
      }
      updateDraft(r, (d) => {
        const copy = [...d.episodes];
        const currentSeasonIdxs = copy
          .map((ep, idx) => ({ ep, idx }))
          .filter(({ ep }) => (Number(ep.s) || 1) === activeSeason)
          .sort((a, b) => (Number(a.ep.e) || 0) - (Number(b.ep.e) || 0));

        urls.forEach((u, i) => {
          const slot = currentSeasonIdxs[i];
          if (slot) {
            const oldEp = copy[slot.idx];
            if (oldEp) copy[slot.idx] = { ...oldEp, url: u };
          } else {
            copy.push({
              s: activeSeason,
              e: currentSeasonIdxs.length + (i - currentSeasonIdxs.length) + 1,
              title: `Episode ${i + 1}`,
              url: u,
            });
          }
        });
        return { ...d, episodes: copy, upcoming: false };
      });
      setBulkEpText((p) => ({ ...p, [r.slug]: "" }));
      setBulkEpOpen((p) => ({ ...p, [r.slug]: false }));
      toast.success(`Season ${activeSeason} mein ${urls.length} episode links bhar diye`);
    };

    return (
      <div
        key={r.slug}
        className={`rounded-lg border bg-card p-3 sm:p-4 ${
          isDirty
            ? "border-primary"
            : dupUrls > 0
              ? "border-destructive/60"
              : "border-border"
        }`}
      >
        {/* Header */}
        <div className="flex items-start gap-3">
          {r.data.poster ? (
            <img
              src={r.data.poster}
              alt={r.data.t}
              className="h-20 w-14 flex-none rounded object-cover"
              loading="lazy"
            />
          ) : (
            <div className="h-20 w-14 flex-none rounded bg-secondary" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-semibold leading-tight">
                {r.data.t} <span className="text-muted-foreground">({r.data.y})</span>
              </p>
              {isDirty && (
                <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                  Unsaved
                </span>
              )}
              {isFlashed && (
                <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-foreground">
                  ✓ Saved
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {r.data.type} · {r.data.lang}
              {r.data.industry ? ` · ${r.data.industry}` : ""}
              {r.hidden ? " · Hidden" : ""}
              {r.data.upcoming ? " · Coming Soon" : ""}
            </p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">{r.slug}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {st === "none" && (
                <span className="rounded bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                  Koi download link nahi
                </span>
              )}
              {st === "partial" && (
                <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
                  {missingEp}/{totalEp} ep missing
                </span>
              )}
              {dupUrls > 0 && (
                <span className="rounded bg-destructive/15 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                  ⚠ {dupUrls} duplicate link (max {maxShared} titles)
                </span>
              )}
              {st === "ok" && dupUrls === 0 && (
                <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  Links OK ({draft.links.length} links)
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-none flex-col gap-1">
            {!opts?.isFocus && (
              <button
                type="button"
                onClick={() => setExpandedCards((p) => ({ ...p, [r.slug]: !isExpanded }))}
                className={btnMini}
              >
                {isExpanded ? "Hide" : "Edit"}
              </button>
            )}
            <button type="button" onClick={() => onEdit(r)} className={btnMini}>
              Full Edit
            </button>
          </div>
        </div>

        {/* Inline Editor */}
        {isExpanded && (
          <div className="mt-3 space-y-3 border-t border-border pt-3">
            {/* Download / Zip Links */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {isSeriesLike ? "Zip / Pack Download Links" : "Download Links"} ({draft.links.length})
                </p>
                <div className="flex flex-wrap gap-1">
                  {QUICK_LABELS.map((ql) => (
                    <button key={ql} type="button" onClick={() => addLink(ql)} className={btnMini}>
                      + {ql}
                    </button>
                  ))}
                </div>
              </div>

              {draft.links.length === 0 && (
                <p className="rounded border border-dashed border-border p-2 text-xs text-muted-foreground">
                  Abhi koi download link nahi hai — upar `+ 1080p` ya `+ Zip Pack` dabayein.
                </p>
              )}

              {draft.links.map((lnk, idx) => {
                const dup = dupInfoForUrl(r.slug, lnk.url, localCounts);
                return (
                  <div
                    key={`${r.slug}-lnk-${idx}`}
                    className={`rounded-md border p-2 ${
                      dup.sharedOther > 0 || dup.localDup ? "border-destructive bg-destructive/5" : "border-border bg-background/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        value={lnk.label}
                        onChange={(e) =>
                          updateDraft(r, (d) => {
                            const copy = [...d.links];
                            const cur = copy[idx];
                            if (cur) copy[idx] = { ...cur, label: e.target.value };
                            return { ...d, links: copy };
                          })
                        }
                        placeholder="Label (e.g. 1080p)"
                        className="w-28 rounded border border-border bg-background px-2 py-1.5 text-xs font-semibold sm:w-36"
                      />
                      <div className="ml-auto flex flex-wrap gap-1">
                        <button type="button" onClick={() => moveLink(idx, -1)} className={btnMini} title="Upar">
                          ↑
                        </button>
                        <button type="button" onClick={() => moveLink(idx, 1)} className={btnMini} title="Neeche">
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            pasteFromClipboard((text) =>
                              updateDraft(r, (d) => {
                                const copy = [...d.links];
                                const cur = copy[idx];
                                if (cur) copy[idx] = { ...cur, url: text };
                                return { ...d, links: copy, upcoming: false };
                              }),
                            )
                          }
                          className={btnMini}
                        >
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(r, (d) => {
                              const copy = [...d.links];
                              const cur = copy[idx];
                              if (cur) copy[idx] = { ...cur, url: "" };
                              return { ...d, links: copy };
                            })
                          }
                          className={btnMini}
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(r, (d) => ({
                              ...d,
                              links: d.links.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded border border-destructive/40 bg-destructive/10 px-2 py-1 text-[11px] font-semibold text-destructive"
                        >
                          Del
                        </button>
                      </div>
                    </div>

                    <input
                      value={lnk.url}
                      onChange={(e) =>
                        updateDraft(r, (d) => {
                          const copy = [...d.links];
                          const cur = copy[idx];
                          if (cur) copy[idx] = { ...cur, url: e.target.value };
                          return { ...d, links: copy, ...(e.target.value.trim() ? { upcoming: false } : {}) };
                        })
                      }
                      placeholder="https://... official download link paste karein"
                      className="mt-1.5 w-full rounded border border-border bg-background px-2 py-1.5 font-mono text-xs"
                    />
                    {renderUrlPreview(lnk.url, lnk.label || "Download", dup)}

                    <input
                      value={lnk.watchUrl ?? ""}
                      onChange={(e) =>
                        updateDraft(r, (d) => {
                          const copy = [...d.links];
                          const cur = copy[idx];
                          if (cur) {
                            const val = e.target.value;
                            if (val) {
                              copy[idx] = { ...cur, watchUrl: val };
                            } else {
                              const nextL: DlLink = { label: cur.label, url: cur.url };
                              if (cur.quality) nextL.quality = cur.quality;
                              copy[idx] = nextL;
                            }
                          }
                          return { ...d, links: copy };
                        })
                      }
                      placeholder="Optional Watch URL (alag se agar ho)"
                      className="mt-1.5 w-full rounded border border-border bg-background px-2 py-1 font-mono text-[11px] text-muted-foreground"
                    />
                  </div>
                );
              })}
            </div>

            {/* Series / Anime Episodes */}
            {isSeriesLike && (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Episodes ({draft.episodes.length})
                  </p>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBulkEpOpen((p) => ({ ...p, [r.slug]: !p[r.slug] }))}
                      className={btnMini}
                    >
                      Bulk Paste (S{activeSeason})
                    </button>
                  </div>
                </div>

                {/* Season Generator */}
                <div className="flex flex-wrap items-center gap-1.5 rounded bg-secondary/40 p-2 text-xs">
                  <span className="font-semibold text-muted-foreground">Generate:</span>
                  <label className="flex items-center gap-1">
                    S
                    <input
                      type="number"
                      min={1}
                      value={gen.s}
                      onChange={(e) => setGenState((p) => ({ ...p, [r.slug]: { ...gen, s: Number(e.target.value) || 1 } }))}
                      className="w-12 rounded border border-border bg-background px-1.5 py-1 text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    Ep
                    <input
                      type="number"
                      min={1}
                      value={gen.from}
                      onChange={(e) => setGenState((p) => ({ ...p, [r.slug]: { ...gen, from: Number(e.target.value) || 1 } }))}
                      className="w-12 rounded border border-border bg-background px-1.5 py-1 text-xs"
                    />
                  </label>
                  <span>–</span>
                  <input
                    type="number"
                    min={1}
                    value={gen.to}
                    onChange={(e) => setGenState((p) => ({ ...p, [r.slug]: { ...gen, to: Number(e.target.value) || 1 } }))}
                    className="w-12 rounded border border-border bg-background px-1.5 py-1 text-xs"
                  />
                  <button type="button" onClick={generateEpisodes} className={btnMini}>
                    + Boxes Banao
                  </button>
                </div>

                {/* Season tabs */}
                {seasonNumbers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {seasonNumbers.map((sn) => {
                      const sList = draft.episodes.filter((e) => (Number(e.s) || 1) === sn);
                      const miss = sList.filter((e) => !hasUrl(e.url)).length;
                      return (
                        <button
                          key={sn}
                          type="button"
                          onClick={() => setOpenSeasons((p) => ({ ...p, [r.slug]: sn }))}
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                            activeSeason === sn
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-foreground"
                          }`}
                        >
                          S{sn} ({sList.length}
                          {miss > 0 ? ` · ${miss} miss` : ""})
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Bulk Paste Box */}
                {bulkEpOpen[r.slug] && (
                  <div className="space-y-1.5 rounded border border-primary/40 bg-primary/5 p-2">
                    <p className="text-[11px] font-semibold text-foreground">
                      Season {activeSeason} ke episode links ek-ek line mein paste karein:
                    </p>
                    <textarea
                      rows={4}
                      value={bulkEpText[r.slug] ?? ""}
                      onChange={(e) => setBulkEpText((p) => ({ ...p, [r.slug]: e.target.value }))}
                      placeholder={"https://.../ep1\nhttps://.../ep2\nhttps://.../ep3"}
                      className="w-full rounded border border-border bg-background p-2 font-mono text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={applyBulkEpisodes}
                        className="rounded bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                      >
                        Apply Links
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkEpOpen((p) => ({ ...p, [r.slug]: false }))}
                        className={btnMini}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Episode list for active season */}
                <div className="space-y-2">
                  {seasonEps.map(({ ep, idx }) => {
                    const dup = dupInfoForUrl(r.slug, ep.url ?? "", localCounts);
                    return (
                      <div
                        key={`${r.slug}-ep-${idx}`}
                        className={`rounded border p-2 ${
                          dup.sharedOther > 0 || dup.localDup
                            ? "border-destructive bg-destructive/5"
                            : !hasUrl(ep.url)
                              ? "border-border bg-secondary/30"
                              : "border-border bg-background/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-bold">
                            S{ep.s}E{ep.e}
                          </span>
                          <input
                            value={ep.title}
                            onChange={(e) =>
                              updateDraft(r, (d) => {
                                const copy = [...d.episodes];
                                const cur = copy[idx];
                                if (cur) copy[idx] = { ...cur, title: e.target.value };
                                return { ...d, episodes: copy };
                              })
                            }
                            className="min-w-[120px] flex-1 rounded border border-border bg-background px-2 py-1 text-xs"
                            placeholder="Episode name"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              pasteFromClipboard((text) =>
                                updateDraft(r, (d) => {
                                  const copy = [...d.episodes];
                                  const cur = copy[idx];
                                  if (cur) copy[idx] = { ...cur, url: text };
                                  return { ...d, episodes: copy, upcoming: false };
                                }),
                              )
                            }
                            className={btnMini}
                          >
                            Paste
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(r, (d) => {
                                const copy = [...d.episodes];
                                const cur = copy[idx];
                                if (cur) copy[idx] = { ...cur, url: "" };
                                return { ...d, episodes: copy };
                              })
                            }
                            className={btnMini}
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(r, (d) => ({
                                ...d,
                                episodes: d.episodes.filter((_, i) => i !== idx),
                              }))
                            }
                            className="rounded border border-destructive/40 bg-destructive/10 px-2 py-1 text-[11px] font-semibold text-destructive"
                          >
                            Del
                          </button>
                        </div>
                        <input
                          value={ep.url ?? ""}
                          onChange={(e) =>
                            updateDraft(r, (d) => {
                              const copy = [...d.episodes];
                              const cur = copy[idx];
                              if (cur) copy[idx] = { ...cur, url: e.target.value };
                              return { ...d, episodes: copy, ...(e.target.value.trim() ? { upcoming: false } : {}) };
                            })
                          }
                          placeholder={`S${ep.s}E${ep.e} download link paste karein`}
                          className="mt-1.5 w-full rounded border border-border bg-background px-2 py-1.5 font-mono text-xs"
                        />
                        {renderUrlPreview(ep.url ?? "", `S${ep.s}E${ep.e}`, dup)}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Save Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={draft.upcoming}
                  onChange={(e) => updateDraft(r, (d) => ({ ...d, upcoming: e.target.checked }))}
                />
                Coming Soon rakho (uncheck = off)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {isDirty && (
                  <button
                    type="button"
                    onClick={() => resetDraft(r.slug)}
                    className="rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-semibold"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  disabled={!isDirty || isSaving}
                  onClick={async () => {
                    const ok = await saveOne(r);
                    if (ok && opts?.onSavedNext) opts.onSavedNext();
                  }}
                  className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {isSaving
                    ? "Saving…"
                    : opts?.isFocus
                      ? "Save & Next →"
                      : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (error) return <p className="text-destructive">Error: {(error as Error).message}</p>;

  return (
    <div className="space-y-4">
      {/* Top Stats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
        {(["Movie", "Series", "Anime"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab("missing");
              setType(type === t ? "all" : t);
            }}
            className={`rounded-lg border p-3 text-left ${
              tab === "missing" && type === t ? "border-primary bg-primary/10" : "border-border bg-card"
            }`}
          >
            <p className="text-2xl font-bold">{missingCountByType(t)}</p>
            <p className="text-xs text-muted-foreground">{t === "Series" ? "Web Series" : t} missing</p>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setTab("dup")}
          className={`rounded-lg border p-3 text-left ${
            tab === "dup" ? "border-destructive bg-destructive/10" : "border-border bg-card"
          }`}
        >
          <p className="text-2xl font-bold text-destructive">{dupTitlesCount}</p>
          <p className="text-xs text-muted-foreground">Duplicate titles</p>
        </button>
        <button
          type="button"
          onClick={() => setTab("groups")}
          className={`rounded-lg border p-3 text-left ${
            tab === "groups" ? "border-destructive bg-destructive/10" : "border-border bg-card"
          }`}
        >
          <p className="text-2xl font-bold text-destructive">{duplicateGroups.length}</p>
          <p className="text-xs text-muted-foreground">Same Link groups</p>
        </button>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {([
          ["missing", "Sab Missing"],
          ["dup", "Duplicate / Wrong"],
          ["none", "Koi Link Nahi"],
          ["partial", "Partial Episodes"],
          ["all", "All Titles"],
          ["groups", "Same Links Cleaner"],
        ] as [TabMode, string][]).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              if (key === "groups") setFocusMode(false);
            }}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
              tab === key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2.5">
        {dirtySlugs.length > 0 && (
          <button
            type="button"
            disabled={bulkSaving}
            onClick={saveAllDirty}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
          >
            {bulkSaving ? bulkProgress || "Saving…" : `Save All (${dirtySlugs.length})`}
          </button>
        )}
        {undoStack.length > 0 && (
          <button
            type="button"
            disabled={bulkSaving}
            onClick={handleUndo}
            className="rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-semibold"
          >
            ↶ Undo ({undoStack[0]?.label})
          </button>
        )}
        {tab !== "groups" && (
          <button
            type="button"
            onClick={() => {
              setFocusMode((v) => !v);
              setFocusIdx(0);
            }}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
              focusMode ? "border-primary bg-primary/15 text-primary" : "border-border bg-secondary"
            }`}
          >
            {focusMode ? "Exit One-by-One" : "One-by-One Fix"}
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowFindReplace((v) => !v)}
          className="rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-semibold"
        >
          Find & Replace
        </button>
        <button
          type="button"
          onClick={exportCsv}
          className="ml-auto rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-semibold"
        >
          Export CSV
        </button>
      </div>

      {/* Find & Replace Drawer */}
      {showFindReplace && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
          <input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find (e.g. old-domain.com)"
            className={`${sel} min-w-[160px] flex-1`}
          />
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with (e.g. new-domain.com)"
            className={`${sel} min-w-[160px] flex-1`}
          />
          <button
            type="button"
            disabled={bulkSaving}
            onClick={applyFindReplace}
            className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            {bulkSaving ? bulkProgress || "Working…" : "Replace in Filtered"}
          </button>
        </div>
      )}

      {/* Groups View (Duplicate Group Cleaner) */}
      {tab === "groups" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {duplicateGroups.length} duplicate URL groups mile (sabse zyada share hone wale upar).
          </p>
          {duplicateGroups.length === 0 && (
            <div className="rounded-lg border border-border bg-card p-6 text-center text-muted-foreground">
              Koi duplicate link group nahi mila 🎉
            </div>
          )}
           {duplicateGroups.map((g) => {
            const selected = groupSelected[g.url] ?? [];
            const cleaning = !!groupCleaning[g.url];
            const cardsOpen = !!groupOpen[g.url];
            const gTotalPages = Math.max(1, Math.ceil(g.slugs.length / GROUP_CARD_PAGE));
            const gPage = Math.min(groupPage[g.url] ?? 1, gTotalPages);
            const gSlice = g.slugs.slice((gPage - 1) * GROUP_CARD_PAGE, gPage * GROUP_CARD_PAGE);
            return (
              <div key={g.url} className="space-y-3 rounded-lg border border-destructive/50 bg-card p-3">
                <div className="space-y-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-destructive">
                      {g.slugs.length} titles mein same link laga hai
                    </p>
                    <p className="mt-0.5 break-all font-mono text-xs text-foreground">{g.url}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">Example: {g.sampleTitle}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <a
                      href={g.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                    >
                      Preview ↗
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setGroupOpen((p) => ({ ...p, [g.url]: !cardsOpen }))
                      }
                      className={btnMini}
                    >
                      {cardsOpen ? "Cards chhupao" : `Cards dikhao (${g.slugs.length})`}
                    </button>
                    {selected.length > 0 && (
                      <button
                        type="button"
                        disabled={cleaning}
                        onClick={() => cleanGroupUrl(g.url, selected)}
                        className="rounded bg-destructive px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
                      >
                        Clean Selected ({selected.length})
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cleaning}
                      onClick={() => cleanGroupUrl(g.url, g.slugs)}
                      className="rounded bg-destructive px-2.5 py-1 text-[11px] font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      {cleaning ? "Cleaning…" : `Clean All (${g.slugs.length})`}
                    </button>
                  </div>
                </div>
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto border-t border-border pt-2">
                  {g.slugs.map((s) => {
                    const row = rowBySlug.get(s);
                    const checked = selected.includes(s);
                    return (
                      <label
                        key={s}
                        className={`flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[11px] ${
                          checked ? "border-destructive bg-destructive/10" : "border-border bg-secondary/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setGroupSelected((p) => {
                              const cur = p[g.url] ?? [];
                              const next = checked ? cur.filter((x) => x !== s) : [...cur, s];
                              return { ...p, [g.url]: next };
                            })
                          }
                        />
                        <span className="max-w-[160px] truncate">{row ? `${row.data.t} (${row.data.y})` : s}</span>
                      </label>
                    );
                  })}
                </div>
                {cardsOpen && (
                  <div className="space-y-3 border-t border-border pt-3">
                    {gSlice.map((s) => {
                      const item = enrichedBySlug.get(s);
                      return item ? <div key={s}>{renderCard(item)}</div> : null;
                    })}
                    {gTotalPages > 1 && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={gPage <= 1}
                          onClick={() =>
                            setGroupPage((p) => ({ ...p, [g.url]: Math.max(1, gPage - 1) }))
                          }
                          className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                        >
                          ← Prev
                        </button>
                        <span className="text-xs text-muted-foreground">
                          Group Page {gPage} / {gTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={gPage >= gTotalPages}
                          onClick={() =>
                            setGroupPage((p) => ({ ...p, [g.url]: Math.min(gTotalPages, gPage + 1) }))
                          }
                          className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Title, slug ya URL search karo…"
              className={`${sel} min-w-[200px] flex-1`}
            />
            <select value={type} onChange={(e) => setType(e.target.value)} className={sel}>
              <option value="all">Sab type</option>
              <option value="Movie">Movie</option>
              <option value="Series">Web Series</option>
              <option value="Anime">Anime</option>
            </select>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={sel}>
              <option value="all">Sab industry</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
            <select value={lang} onChange={(e) => setLang(e.target.value)} className={sel}>
              <option value="all">Sab language</option>
              {langs.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <select value={year} onChange={(e) => setYear(e.target.value)} className={sel}>
              <option value="all">Sab year</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
            <select value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)} className={sel}>
              <option value="all">Sab domain</option>
              {domains.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortMode)} className={sel}>
              <option value="dup">Most Duplicate</option>
              <option value="new">Naya pehle</option>
              <option value="year">Year</option>
              <option value="az">A–Z</option>
            </select>
            <label className="flex items-center gap-1 text-xs text-muted-foreground sm:text-sm">
              <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
              Hidden bhi
            </label>
          </div>

          <p className="text-sm text-muted-foreground">
            {filtered.length} titles mile {focusMode && filtered.length > 0 ? `· Card ${focusIdx + 1}/${filtered.length}` : ""}
          </p>

          {/* One-by-One Fix Mode OR Paginated Cards */}
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-6 text-center text-muted-foreground">
              Is filter mein koi title nahi mila 🎉
            </div>
          ) : focusMode && focusItem ? (
            <div className="space-y-3">
              {renderCard(focusItem, {
                isFocus: true,
                onSavedNext: () => setFocusIdx((i) => Math.min(filtered.length - 1, i + 1)),
              })}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={focusIdx <= 0}
                  onClick={() => setFocusIdx((i) => Math.max(0, i - 1))}
                  className="rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  ← Previous
                </button>
                <span className="text-xs text-muted-foreground">
                  {focusIdx + 1} / {filtered.length}
                </span>
                <button
                  type="button"
                  disabled={focusIdx >= filtered.length - 1}
                  onClick={() => setFocusIdx((i) => Math.min(filtered.length - 1, i + 1))}
                  className="rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  Skip →
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {pageItems.map((item) => renderCard(item))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    ← Prev
                  </button>
                  <span className="text-xs text-muted-foreground">
                    Page {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
