import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { SeasonTab } from "@/lib/movies";

type Props = { tabs: SeasonTab[]; current?: number; fallbackPoster?: string; onPick: (t: SeasonTab) => void };

// Seasons heading + photo wale season boxes + "All Seasons" list + dots
export function SeasonPicker({ tabs, current, fallbackPoster, onPick }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  // Dots: kitna scroll hua hai
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = () => {
      const total = Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth));
      const max = el.scrollWidth - el.clientWidth;
      setPages(total);
      setPage(max > 0 ? Math.round((el.scrollLeft / max) * (total - 1)) : 0);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { el.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [tabs.length]);

  // Khula hua season box beech mein aa jaaye (page upar-neeche nahi hilega)
  useEffect(() => {
    const el = row.current;
    const active = el?.querySelector<HTMLElement>("[data-active='true']");
    if (el && active) el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.clientWidth) / 2, behavior: "smooth" });
  }, [current]);

  // List ke bahar click karne par list band
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const epText = (n: number) => (n === 1 ? "1 Episode" : `${n} Episodes`);
  const next = () => row.current?.scrollBy({ left: row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div className="mb-4 mt-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-2xl tracking-wide">
          <span className="h-6 w-1 rounded-full bg-primary" aria-hidden="true" />SEASONS
        </h2>
        <div className="flex items-center gap-3">
          <div ref={menu} className="relative">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold">
              All {tabs.length} Seasons <ChevronDown aria-hidden="true" className={`size-3.5 transition ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
              <ul className="absolute right-0 z-30 mt-2 max-h-72 w-48 overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-xl">
                {tabs.map((t) => (
                  <li key={t.s}>
                    <button type="button" onClick={() => { setOpen(false); onPick(t); }} className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-secondary ${t.s === current ? "font-semibold text-primary" : ""}`}>
                      <span>Season {t.s}</span><span className="text-xs text-muted-foreground">{t.eps.length} ep</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {pages > 1 && <span className="hidden text-xs text-muted-foreground min-[380px]:inline">Swipe →</span>}
        </div>
      </div>

      <div className="relative">
        <div ref={row} className="no-scrollbar relative flex snap-x gap-3 overflow-x-auto px-0.5 py-2">
          {tabs.map((t) => {
            const active = t.s === current;
            const poster = t.poster || fallbackPoster;
            return (
              <button key={t.s} type="button" data-active={active} aria-pressed={active} onClick={() => onPick(t)}
                className={`relative h-[5.5rem] w-44 shrink-0 snap-start overflow-hidden rounded-xl border-2 text-left transition ${active ? "border-primary shadow-lg shadow-primary/50" : "border-border hover:border-muted-foreground"}`}>
                {poster && <img src={poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />}
                <span className="absolute inset-0 bg-gradient-to-r from-card via-card/85 to-card/10" aria-hidden="true" />
                <span className="relative flex h-full flex-col justify-center gap-0.5 px-3">
                  <b className="font-display text-xl leading-none">Season {t.s}</b>
                  <span className="text-xs text-muted-foreground">{epText(t.eps.length)}</span>
                  {t.audio && <span className="mt-1 w-fit rounded bg-background/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t.audio}</span>}
                </span>
              </button>
            );
          })}
        </div>
        {pages > 1 && page < pages - 1 && (
          <button type="button" onClick={next} aria-label="Next seasons" className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-primary/60 bg-background/80 text-foreground shadow-lg">
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: Math.min(pages, 8) }, (_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === Math.min(page, 7) ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/40"}`} />
          ))}
        </div>
      )}
    </div>
  );
      }
