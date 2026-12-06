import { useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useCatalog } from "@/lib/catalog";

// Har 24 ghante (din badalne par) list ko automatically shuffle karne ka seed
function getDailySeed(): number {
  const d = new Date();
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

function pseudoShuffle<T>(arr: T[], seed: number): T[] {
  const list = [...arr];
  let s = seed;
  for (let i = list.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    const temp = list[i]!;
    list[i] = list[j]!;
    list[j] = temp;
  }
  return list;
}

export function TrendingBar({ onSelect }: { onSelect?: (term: string) => void }) {
  const { titles } = useCatalog();
  const nav = useNavigate();
  const [showAll, setShowAll] = useState(false);

  // 24H automatic rotation list: Titles + Top Genres se 50 Trending terms
  const trendingList = useMemo(() => {
    const rawTerms: string[] = [];
    // 1. Catalog ke trending aur top titles
    titles.forEach((m) => {
      const clean = m.t.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();
      if (clean && clean.length <= 25 && !rawTerms.includes(clean)) {
        rawTerms.push(clean);
      }
    });

    // 2. Extra popular search keywords
    const keywords = [
      "horror movie", "comedy", "action", "romantic", "panchayat",
      "dark", "ramayan", "anime hindi", "web series", "hollywood hindi",
      "south hindi dubbed", "k-drama", "thriller", "mirzapur", "avengers"
    ];
    keywords.forEach((k) => {
      if (!rawTerms.includes(k)) rawTerms.push(k);
    });

    const seed = getDailySeed();
    return pseudoShuffle(rawTerms, seed).slice(0, 50);
  }, [titles]);

  const handleClick = (term: string) => {
    if (onSelect) {
      onSelect(term);
    } else {
      void nav({ to: "/browse", search: { q: term } });
    }
    setShowAll(false);
  };

  return (
    <div className="w-full my-3">
      {/* Header: TRENDING (24H) 🔥  aur  View All ⊕ */}
      <div className="flex items-center justify-between px-1 mb-2 text-xs font-bold uppercase tracking-wider">
        <span className="flex items-center gap-1.5 text-foreground/90">
          TRENDING (24H) <span className="text-sm">🔥</span>
        </span>
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold lowercase first-letter:uppercase"
        >
          View All <span className="text-sm font-bold">⊕</span>
        </button>
      </div>

      {/* Side-by-side horizontal scrollable chips */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 scroll-smooth">
        {trendingList.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => handleClick(term)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border/80 bg-card/90 px-3.5 py-1.5 text-xs font-medium text-foreground transition-all hover:border-primary hover:text-primary active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-3 w-3 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <span className="truncate max-w-[160px]">{term}</span>
          </button>
        ))}
      </div>

      {/* Top 50 Trending Popup Modal */}
      {showAll && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border p-4">
              <h3 className="flex items-center gap-1.5 font-display text-xl tracking-wide text-foreground">
                Top 50 Trending <span className="text-lg">🔥</span>
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowAll(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                ✕
              </button>
            </div>

            {/* 2-Column Grid */}
            <div className="no-scrollbar grid grid-cols-2 gap-2 overflow-y-auto p-4 sm:gap-2.5">
              {trendingList.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => handleClick(term)}
                  className="flex items-center gap-2 rounded-xl border border-border/70 bg-secondary/50 px-3 py-2 text-left text-xs font-medium text-foreground transition hover:border-primary hover:text-primary"
                >
                  <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                  </svg>
                  <span className="truncate">{term}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
              }
