import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { refresh, saveSettings } from "./data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";
import type { Movie } from "@/lib/movies";

type TitleRow = {
  slug: string;
  data: Movie;
};

type LinkEntry = {
  kind: "Main" | "Link" | "Episode";
  label: string;
  url: string;
  host: string;
  season?: number;
};

const CARDS_PER_PAGE = 20;

const cleanDomain = (d: string) =>
  d
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();

const hostOf = (u?: string): string => {
  if (!u || !/^https?:\/\//i.test(u.trim())) return "";
  try {
    return new URL(u.trim()).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
};

function collectLinks(m: Movie): LinkEntry[] {
  const out: LinkEntry[] = [];
  if (typeof m.dl === "string" && m.dl.trim()) {
    out.push({
      kind: "Main",
      label: "Main Download",
      url: m.dl.trim(),
      host: hostOf(m.dl),
    });
  }
  for (const l of m.links ?? []) {
    if (typeof l.url === "string" && l.url.trim()) {
      out.push({
        kind: "Link",
        label: l.label?.trim() || l.quality?.trim() || "Download",
        url: l.url.trim(),
        host: hostOf(l.url),
      });
    }
  }
  for (const e of m.episodes ?? []) {
    if (typeof e.url === "string" && e.url.trim()) {
      const s = Number(e.s) || 1;
      const ep = Number(e.e) || 1;
      out.push({
        kind: "Episode",
        label: `S${String(s).padStart(2, "0")}E${String(ep).padStart(2, "0")}${e.title ? ` · ${e.title}` : ""}`,
        url: e.url.trim(),
        host: hostOf(e.url),
        season: s,
      });
    }
  }
  return out;
}

function replaceHostInUrl(url: string, oldHost: string, newHost: string): string {
  const trimmed = url.trim();
  if (!trimmed || !oldHost || !newHost) return url;
  try {
    const parsed = new URL(trimmed);
    const cur = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    if (cur === oldHost) {
      parsed.hostname = newHost;
      return parsed.toString();
    }
    return url;
  } catch {
    return trimmed.toLowerCase().includes(oldHost) ? trimmed.split(oldHost).join(newHost) : url;
  }
}

export function DomainSwitcherPanel() {
  const qc = useQueryClient();
  const { settings } = useCatalog();
  const current = settings?.domainSwitcher ?? {
    oldDomain: "hubcloud.pw",
    newDomain: "hubcloud.mov",
    enabled: true,
  };

  // Live Switcher settings
  const [oldDomain, setOldDomain] = useState<string>(current.oldDomain || "");
  const [newDomain, setNewDomain] = useState<string>(current.newDomain || "");
  const [enabled, setEnabled] = useState<boolean>(current.enabled ?? true);
  const [saving, setSaving] = useState(false);

  // Scanned live titles & domain browser
  const [rows, setRows] = useState<TitleRow[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scannedOnce, setScannedOnce] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [linkQuery, setLinkQuery] = useState<string>("");
  const [page, setPage] = useState(1);

  // Replace state
  const [replaceTarget, setReplaceTarget] = useState<string>("");
  const [replacing, setReplacing] = useState(false);
  const [replaceProgress, setReplaceProgress] = useState<string | null>(null);

  const handleSave = async () => {
    const o = cleanDomain(oldDomain);
    const n = cleanDomain(newDomain);
    if (enabled && (!o || !n)) {
      toast.error("Purana aur naya dono domain likhna zaroori hai!");
      return;
    }
    setSaving(true);
    try {
      const nextSettings = {
        ...settings,
        domainSwitcher: { oldDomain: o, newDomain: n, enabled },
      };
      await saveSettings(nextSettings);
      await refresh(qc);
      toast.success("Domain Switcher settings live save ho gayi!");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Settings save karne mein error aaya");
    } finally {
      setSaving(false);
    }
  };

  const scanDomains = async () => {
    setScanning(true);
    setReplaceProgress("Database se titles scan ho rahi hain…");
    try {
      const fetched = await fetchAllPages<TitleRow>(async (from, to) => {
        const { data, error } = await supabase
          .from("titles")
          .select("slug, data")
          .order("created_at", { ascending: false })
          .range(from, to);
        if (error) throw error;
        return (data ?? []) as unknown as TitleRow[];
      }, 1000);

      setRows(fetched);
      setScannedOnce(true);
      setPage(1);
      setReplaceProgress(null);
      toast.success(`${fetched.length} titles scan ho gayi!`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Scan failed");
      setReplaceProgress(null);
    } finally {
      setScanning(false);
    }
  };

  // Real active domains (only domains actually used on >= 1 title)
  const domainStats = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of rows) {
      if (!r.data) continue;
      for (const entry of collectLinks(r.data)) {
        if (!entry.host) continue;
        let set = map.get(entry.host);
        if (!set) {
          set = new Set<string>();
          map.set(entry.host, set);
        }
        set.add(r.slug);
      }
    }
    return [...map.entries()]
      .map(([domain, slugs]) => ({ domain, count: slugs.size }))
      .sort((a, b) => b.count - a.count);
  }, [rows]);

  // Filtered titles by selected domain and/or download link search
  const matchedTitles = useMemo(() => {
    const needle = linkQuery.trim().toLowerCase();
    if (!selectedDomain && !needle) return [];

    const out: { row: TitleRow; entries: LinkEntry[]; matchedCount: number }[] = [];
    for (const row of rows) {
      if (!row.data) continue;
      const entries = collectLinks(row.data);
      if (entries.length === 0) continue;

      const byDomain = selectedDomain
        ? entries.some((e) => e.host === selectedDomain)
        : true;
      const byQuery = needle
        ? entries.some((e) => e.url.toLowerCase().includes(needle)) ||
          (row.data.t ?? "").toLowerCase().includes(needle)
        : true;

      if (byDomain && byQuery) {
        const matchedCount = entries.filter(
          (e) =>
            (selectedDomain && e.host === selectedDomain) ||
            (needle && e.url.toLowerCase().includes(needle))
        ).length;
        out.push({ row, entries, matchedCount });
      }
    }
    return out;
  }, [rows, selectedDomain, linkQuery]);

  const totalPages = Math.max(1, Math.ceil(matchedTitles.length / CARDS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = matchedTitles.slice(
    (safePage - 1) * CARDS_PER_PAGE,
    safePage * CARDS_PER_PAGE
  );

  // Permanent batch replace for selected domain (or typed oldDomain)
  const handleReplaceDomain = async (fromRaw: string, toRaw: string) => {
    const o = cleanDomain(fromRaw);
    const n = cleanDomain(toRaw);
    if (!o || !n) {
      toast.error("Purana aur naya dono domain likhein!");
      return;
    }
    if (o === n) {
      toast.error("Purana aur naya domain same hai!");
      return;
    }

    const targets = rows.filter(
      (r) => r.data && collectLinks(r.data).some((e) => e.host === o)
    );
    const countLabel = scannedOnce ? `${targets.length} titles` : "matching titles";
    const ok = window.confirm(
      `Kya aap sach mein ${countLabel} mein "${o}" ko "${n}" se permanently replace karna chahte hain?`
    );
    if (!ok) return;

    setReplacing(true);
    setReplaceProgress(`"${o}" → "${n}" replace shuru ho raha hai…`);

    try {
      const sourceRows = scannedOnce
        ? targets
        : (
            await fetchAllPages<TitleRow>(async (from, to) => {
              const { data, error } = await supabase
                .from("titles")
                .select("slug, data")
                .order("created_at", { ascending: false })
                .range(from, to);
              if (error) throw error;
              return (data ?? []) as unknown as TitleRow[];
            }, 1000)
          ).filter((r) => r.data && collectLinks(r.data).some((e) => e.host === o));

      if (sourceRows.length === 0) {
        toast.info(`"${o}" kisi bhi title par nahi mila.`);
        setReplaceProgress(null);
        return;
      }

      const updatedLocal = new Map<string, Movie>();
      let done = 0;
      let failed = 0;
      const BATCH = 20;

      for (let i = 0; i < sourceRows.length; i += BATCH) {
        const chunk = sourceRows.slice(i, i + BATCH);
        await Promise.all(
          chunk.map(async (item) => {
            const m = item.data;
            let changed = false;

            const nextDl =
              typeof m.dl === "string" && hostOf(m.dl) === o
                ? ((changed = true), replaceHostInUrl(m.dl, o, n))
                : m.dl;

            const nextLinks = (m.links ?? []).map((l) => {
              if (hostOf(l.url) === o) {
                changed = true;
                return { ...l, url: replaceHostInUrl(l.url, o, n) };
              }
              return l;
            });

            const nextEpisodes = (m.episodes ?? []).map((e) => {
              if (hostOf(e.url) === o) {
                changed = true;
                return { ...e, url: replaceHostInUrl(e.url, o, n) };
              }
              return e;
            });

            if (!changed) return;
            const nextMovie: Movie = {
              ...m,
              ...(nextDl !== undefined ? { dl: nextDl } : {}),
              links: nextLinks,
              episodes: nextEpisodes,
            };

            const { error } = await supabase
              .from("titles")
              .update({ data: nextMovie as unknown as NonNullable<Json> })
              .eq("slug", item.slug);

            if (error) {
              failed++;
            } else {
              updatedLocal.set(item.slug, nextMovie);
              done++;
            }
          })
        );
        setReplaceProgress(
          `${Math.min(i + BATCH, sourceRows.length)} / ${sourceRows.length} processed (${done} updated)…`
        );
      }

      if (updatedLocal.size > 0) {
        setRows((prev) =>
          prev.map((r) => {
            const next = updatedLocal.get(r.slug);
            return next ? { ...r, data: next } : r;
          })
        );
      }

      if (selectedDomain === o && failed === 0) {
        setSelectedDomain("");
        setReplaceTarget("");
      }

      setReplaceProgress(null);
      await refresh(qc);
      if (failed > 0) {
        toast.warning(`${done} update hui, ${failed} fail hui. Dubara scan karke check karein.`);
      } else {
        toast.success(`Done! ${done} titles mein "${o}" → "${n}" permanently update ho gaya!`);
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Replace mein error aaya");
      setReplaceProgress(null);
    } finally {
      setReplacing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 1. Live Redirect Switcher */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <span>🔗</span> One-Click Live Domain Switcher
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Purane blocked domain ko naye domain se turant switch karein (database untouched).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {enabled ? "ACTIVE (ON)" : "OFF"}
            </span>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Purana Domain (Blocked):
            </label>
            <Input
              placeholder="hubcloud.pw"
              value={oldDomain}
              onChange={(e) => setOldDomain(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Naya Active Domain:
            </label>
            <Input
              placeholder="hubcloud.mov"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save & Live Apply"}
          </Button>
          <Button
            variant="outline"
            onClick={() => handleReplaceDomain(oldDomain, newDomain)}
            disabled={replacing}
          >
            {replacing ? "Replacing..." : "Permanent Replace in DB"}
          </Button>
        </div>
      </div>

      {/* 2. Real Active Domains & Reverse Link Search */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Active Domains & Link Search
            </h3>
            <p className="text-xs text-muted-foreground">
              Sirf wahi domains dikhenge jo kam se kam 1 title par sach mein lage hain.
            </p>
          </div>
          <Button onClick={scanDomains} disabled={scanning} variant="default">
            {scanning
              ? "Scanning..."
              : scannedOnce
              ? "Re-scan Domains"
              : "Scan Live Domains"}
          </Button>
        </div>

        {replaceProgress && (
          <div className="rounded-lg border border-border bg-secondary px-3 py-2 text-xs font-mono text-foreground">
            {replaceProgress}
          </div>
        )}

        {scannedOnce && (
          <>
            {/* Domain Chips */}
            <div className="flex flex-wrap gap-2">
              {domainStats.length === 0 ? (
                <p className="text-xs text-muted-foreground">Koi HTTP download link nahi mila.</p>
              ) : (
                domainStats.map((d) => {
                  const active = selectedDomain === d.domain;
                  return (
                    <button
                      key={d.domain}
                      type="button"
                      onClick={() => {
                        const next = active ? "" : d.domain;
                        setSelectedDomain(next);
                        setPage(1);
                        if (next) setOldDomain(next);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:border-primary"
                      }`}
                    >
                      {d.domain}{" "}
                      <span className={active ? "opacity-90" : "text-muted-foreground"}>
                        ({d.count})
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Download Link Search */}
            <div className="flex flex-wrap gap-2">
              <Input
                value={linkQuery}
                onChange={(e) => {
                  setLinkQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Download link ya ID paste karke search karein (e.g. k8cquqrvqvfk81x)…"
                className="flex-1 min-w-[220px]"
              />
              {(selectedDomain || linkQuery) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedDomain("");
                    setLinkQuery("");
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
            </div>

            {/* Replace Selected Domain Box */}
            {selectedDomain && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  Selected domain:{" "}
                  <span className="text-primary">{selectedDomain}</span> (
                  {domainStats.find((x) => x.domain === selectedDomain)?.count ?? 0}{" "}
                  titles)
                </p>
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={replaceTarget}
                    onChange={(e) => setReplaceTarget(e.target.value)}
                    placeholder="Naya domain daalo (jaise hubcloud.mov ya hubcloud.com)"
                    className="flex-1 min-w-[220px]"
                  />
                  <Button
                    disabled={replacing || !cleanDomain(replaceTarget)}
                    onClick={() => handleReplaceDomain(selectedDomain, replaceTarget)}
                  >
                    {replacing
                      ? "Replacing…"
                      : `Replace ${selectedDomain} → ${cleanDomain(replaceTarget) || "new"}`}
                  </Button>
                </div>
              </div>
            )}

            {/* Matched Titles List */}
            {(selectedDomain || linkQuery.trim()) && (
              <div className="space-y-3 pt-1">
                <p className="text-xs font-semibold text-muted-foreground">
                  {matchedTitles.length} titles mile
                </p>

                {pageItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Koi matching title nahi mili.</p>
                ) : (
                  <div className="space-y-3">
                    {pageItems.map(({ row, entries }) => {
                      const needle = linkQuery.trim().toLowerCase();
                      const m = row.data;
                      const isMatch = (e: LinkEntry) =>
                        (selectedDomain && e.host === selectedDomain) ||
                        (needle && e.url.toLowerCase().includes(needle));

                      const mainAndPack = entries.filter((e) => e.kind !== "Episode");
                      const epEntries = entries.filter((e) => e.kind === "Episode");
                      const seasons = [
                        ...new Set(epEntries.map((e) => e.season ?? 1)),
                      ].sort((a, b) => a - b);

                      return (
                        <div
                          key={row.slug}
                          className="rounded-xl border border-border bg-background p-3.5 space-y-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="h-16 w-11 flex-none overflow-hidden rounded bg-secondary">
                              {m.poster && (
                                <img
                                  src={m.poster}
                                  alt={m.t}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-sm text-foreground break-words">
                                {m.t}{" "}
                                {m.y ? (
                                  <span className="text-muted-foreground">({m.y})</span>
                                ) : null}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {m.type} · {m.lang || "—"}
                                {seasons.length > 0
                                  ? ` · Season ${seasons.join(", ")}`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          {/* Main & ZIP/Pack Links */}
                          {mainAndPack.length > 0 && (
                            <div className="space-y-1.5">
                              {mainAndPack.map((e, i) => {
                                const hit = isMatch(e);
                                return (
                                  <div
                                    key={`${e.kind}-${i}`}
                                    className={`flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
                                      hit
                                        ? "border-primary bg-primary/10"
                                        : "border-border bg-card"
                                    }`}
                                  >
                                    <span className="font-semibold text-foreground">
                                      {e.label}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">
                                      {e.url}
                                    </span>
                                    <a
                                      href={e.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="rounded bg-primary/15 px-2 py-0.5 font-semibold text-primary hover:bg-primary/25"
                                    >
                                      Preview ↗
                                    </a>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Episodes grouped by Season */}
                          {seasons.map((sNum) => {
                            const sEps = epEntries.filter((e) => (e.season ?? 1) === sNum);
                            return (
                              <div key={sNum} className="space-y-1.5">
                                <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                                  Season {sNum} ({sEps.length} episodes)
                                </p>
                                <div className="space-y-1">
                                  {sEps.map((e, idx) => {
                                    const hit = isMatch(e);
                                    return (
                                      <div
                                        key={`${sNum}-${idx}`}
                                        className={`flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
                                          hit
                                            ? "border-primary bg-primary/10"
                                            : "border-border bg-card"
                                        }`}
                                      >
                                        <span className="font-semibold text-foreground">
                                          {e.label}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">
                                          {e.url}
                                        </span>
                                        <a
                                          href={e.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="rounded bg-primary/15 px-2 py-0.5 font-semibold text-primary hover:bg-primary/25"
                                        >
                                          Preview ↗
                                        </a>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}

                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <span className="text-muted-foreground">
                      Page {safePage} / {totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        ← Prev
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next →
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
