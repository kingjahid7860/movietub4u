import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { titlesQ, type Row } from "@/components/admin/data";
import { INDUSTRIES } from "@/lib/movies";

type Status = "none" | "partial" | "ok";
const has = (u?: string) => !!u && u.trim().length > 0;

function linkStatus(r: Row): { status: Status; missingEp: number; totalEp: number } {
  const m = r.data;
  const movieLinks = (m.links ?? []).some((l) => has(l.url));
  const eps = m.episodes ?? [];
  const epWith = eps.filter((e) => has(e.url)).length;
  if (m.type === "Movie" || eps.length === 0) {
    return { status: movieLinks ? "ok" : "none", missingEp: 0, totalEp: 0 };
  }
  const missingEp = eps.length - epWith;
  if (epWith === 0 && !movieLinks) return { status: "none", missingEp, totalEp: eps.length };
  if (missingEp > 0) return { status: "partial", missingEp, totalEp: eps.length };
  return { status: "ok", missingEp: 0, totalEp: eps.length };
}

export function MissingLinks({ onEdit }: { onEdit: (r: Row) => void }) {
  const { data: rows = [], isLoading, error } = useQuery(titlesQ);
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [industry, setIndustry] = useState("all");
  const [lang, setLang] = useState("all");
  const [year, setYear] = useState("all");
  const [status, setStatus] = useState<"missing" | "none" | "partial">("missing");
  const [hidden, setHidden] = useState(false);
  const [sort, setSort] = useState<"new" | "year" | "az">("new");

  const withStatus = useMemo(() => rows.map((r) => ({ r, ...linkStatus(r) })), [rows]);
  const langs = useMemo(() => [...new Set(rows.map((r) => r.data.lang).filter(Boolean))].sort(), [rows]);
  const years = useMemo(() => [...new Set(rows.map((r) => r.data.y).filter(Boolean))].sort((a, b) => b - a), [rows]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const out = withStatus.filter(({ r, status: st }) => {
      if (st === "ok") return false;
      if (status !== "missing" && st !== status) return false;
      if (!hidden && r.hidden) return false;
      if (type !== "all" && r.data.type !== type) return false;
      if (industry !== "all" && r.data.industry !== industry) return false;
      if (lang !== "all" && r.data.lang !== lang) return false;
      if (year !== "all" && String(r.data.y) !== year) return false;
      if (s && !r.data.t.toLowerCase().includes(s) && !r.slug.includes(s)) return false;
      return true;
    });
    out.sort((a, b) =>
      sort === "az" ? a.r.data.t.localeCompare(b.r.data.t)
      : sort === "year" ? (b.r.data.y ?? 0) - (a.r.data.y ?? 0)
      : b.r.created_at.localeCompare(a.r.created_at));
    return out;
  }, [withStatus, q, type, industry, lang, year, status, hidden, sort]);

  const count = (t: string) => withStatus.filter((x) => x.status !== "ok" && x.r.data.type === t).length;
  const sel = "rounded-md border border-border bg-background px-2 py-2 text-sm";

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (error) return <p className="text-destructive">Error: {(error as Error).message}</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {(["Movie", "Series", "Anime"] as const).map((t) => (
          <button key={t} onClick={() => setType(type === t ? "all" : t)}
            className={`rounded-lg border p-3 text-left ${type === t ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
            <p className="text-2xl font-bold">{count(t)}</p>
            <p className="text-xs text-muted-foreground">{t === "Series" ? "Web Series" : t} bina link</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title search karo…" className={`${sel} min-w-[200px] flex-1`} />
        <select value={type} onChange={(e) => setType(e.target.value)} className={sel}>
          <option value="all">Sab type</option><option value="Movie">Movie</option>
          <option value="Series">Web Series</option><option value="Anime">Anime</option>
        </select>
        <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={sel}>
          <option value="all">Sab industry</option>
          {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
        <select value={lang} onChange={(e) => setLang(e.target.value)} className={sel}>
          <option value="all">Sab language</option>
          {langs.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={year} onChange={(e) => setYear(e.target.value)} className={sel}>
          <option value="all">Sab year</option>
          {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={sel}>
          <option value="missing">Sab missing</option>
          <option value="none">Koi link nahi</option>
          <option value="partial">Kuch episode missing</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={sel}>
          <option value="new">Naya pehle</option><option value="year">Year</option><option value="az">A–Z</option>
        </select>
        <label className="flex items-center gap-1 text-sm text-muted-foreground">
          <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Hidden bhi
        </label>
      </div>

      <p className="text-sm text-muted-foreground">{list.length} titles mile</p>

      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {list.length === 0 && <p className="p-6 text-center text-muted-foreground">Sab titles mein link laga hua hai 🎉</p>}
        {list.map(({ r, status: st, missingEp, totalEp }) => (
          <div key={r.slug} className="flex items-center gap-3 p-3">
            {r.data.poster
              ? <img src={r.data.poster} alt="" className="h-16 w-11 flex-none rounded object-cover" loading="lazy" />
              : <div className="h-16 w-11 flex-none rounded bg-secondary" />}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{r.data.t} <span className="text-muted-foreground">({r.data.y})</span></p>
              <p className="text-xs text-muted-foreground">
                {r.data.type} · {r.data.lang}{r.data.industry ? ` · ${r.data.industry}` : ""}{r.hidden ? " · Hidden" : ""}
              </p>
              <span className={`mt-1 inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${st === "none" ? "bg-destructive/15 text-destructive" : "bg-yellow-500/15 text-yellow-600"}`}>
                {st === "none" ? "Koi download link nahi" : `${missingEp}/${totalEp} episode mein link nahi`}
              </span>
            </div>
            <button onClick={() => onEdit(r)} className="flex-none rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
              Link lagao
            </button>
          </div>
        ))}
      </div>
      </div>
  );
}
    
