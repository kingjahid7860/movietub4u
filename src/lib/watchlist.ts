import { useEffect, useState } from "react";

const KEY = "mt4u-watchlist";
const read = (): string[] => {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
};

export function useWatchlist() {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    setList(read());
    const on = () => setList(read());
    window.addEventListener("mt4u-wl", on);
    return () => window.removeEventListener("mt4u-wl", on);
  }, []);
  const toggle = (slug: string) => {
    const cur = read();
    const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : [slug, ...cur];
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("mt4u-wl"));
  };
  return { list, has: (s: string) => list.includes(s), toggle };
}
