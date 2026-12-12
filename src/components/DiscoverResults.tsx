import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { discoverSearch, hasDiscoverySession, type DiscoverHit } from "@/lib/discover.functions";
import { supabase } from "@/integrations/supabase/client";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function DiscoverResults({ q, have }: { q: string; have: string[] }) {
  const [hits, setHits] = useState<DiscoverHit[]>([]);
  const [ask, setAsk] = useState<DiscoverHit | null>(null);
  const [done, setDone] = useState(false);
  const [sent, setSent] = useState<number[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setHasSession(hasDiscoverySession(data.session?.access_token ?? null, data.session?.user.is_anonymous ?? false));
      setAuthReady(true);
    }).catch(() => {
      if (active) setAuthReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2 || !authReady || !hasSession) { setHits([]); return; }
    const id = setTimeout(() => { discoverSearch({ data: { q: t } }).then(setHits).catch(() => setHits([])); }, 350);
    return () => clearTimeout(id);
  }, [q, authReady, hasSession]);

  const owned = new Set(have.map(norm));
  const extra = hits.filter((h) => !owned.has(norm(h.title)));
    if (authReady && !hasSession && q.trim().length >= 2) {
    return (
      <div className="flex flex-col gap-2 border-t border-border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">Suggestions ke liye login karein ya seedha request karein:</p>
        <div className="flex items-center gap-3">
          <Link to="/request" search={{ title: q.trim() }} className="font-bold text-primary hover:underline">
            ✉ Request "{q.trim()}"
          </Link>
          <span className="text-muted-foreground">·</span>
          <Link to="/auth" className="font-semibold text-accent hover:underline">
            Login
          </Link>
        </div>
      </div>
    );
    }
  if (!extra.length) return null;

  const send = async () => {
    if (!ask) return;
    await supabase.from("requests").insert({ kind: "request", title: `${ask.title}${ask.year ? ` (${ask.year})` : ""}`, message: `${ask.media} · TMDB ${ask.id} · search se request`, status: "open" });
    setSent((s) => [...s, ask.id]);
    setDone(true);
    setTimeout(() => { setAsk(null); setDone(false); }, 2500);
  };

  return (
    <div>
      <p className="bg-secondary px-4 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Coming Soon · Jald aa raha hai</p>
      <ul>
        {extra.map((h) => (
          <li key={h.id} className="flex items-center gap-3 border-b border-border px-4 py-3">
            <span className="h-16 w-12 shrink-0 overflow-hidden rounded-md bg-secondary">{h.poster && <img src={h.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 text-sm font-semibold">{h.title}{h.year && ` (${h.year})`}</span>
              <span className="mt-1 inline-block rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">COMING SOON</span>
            </span>
            {sent.includes(h.id) ? <span className="text-xs font-bold text-accent">Requested ✓</span>
              : <button type="button" onClick={() => setAsk(h)} className="shrink-0 rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">Request</button>}
          </li>
        ))}
      </ul>
      {ask && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-background/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-5 text-center shadow-2xl">
            {done ? (<>
              <p className="text-lg font-bold text-accent">Thank you! Request sent ✓</p>
              <p className="mt-2 text-sm">Please check back in 30 minutes or 1 day — this title will be added.</p>
              <p className="mt-1 text-sm text-muted-foreground">30 minute ya 1 din baad aakar check karein, ye title aapko mil jayega.</p>
            </>) : (<>
              <p className="font-semibold">Do you want "{ask.title}"? Click Yes to request it.</p>
              <p className="mt-1 text-sm text-muted-foreground">Kya aapko "{ask.title}" chahiye? Request ke liye Yes dabayein.</p>
              <div className="mt-4 flex justify-center gap-3">
                <button type="button" onClick={() => setAsk(null)} className="rounded-md border border-border px-5 py-2 text-sm font-semibold">No</button>
                <button type="button" onClick={send} className="rounded-md bg-primary px-6 py-2 text-sm font-bold text-primary-foreground">Yes</button>
              </div>
            </>)}
          </div>
        </div>
      )}
    </div>
  );
}
