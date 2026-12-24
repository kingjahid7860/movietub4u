import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import logo from "@/assets/m4u-logo.png";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { TitleEditor } from "@/components/admin/TitleEditor";
import { Ads, ApiKeys, Backup, Dashboard, Requests, SiteSettings, StorageClean, TitlesList, Workers } from "@/components/admin/Panels";
import { DomainSwitcherPanel } from "@/components/admin/DomainSwitcherPanel";
import { WatchPanel } from "@/components/admin/WatchPanel";
import { MissingLinks } from "@/components/admin/MissingLinks";
import type { Row } from "@/components/admin/data";

type O = string | undefined;
export const Route = createFileRoute("/_authenticated/m4u-admin")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { tab?: O } => ({ tab: typeof s["tab"] === "string" ? s["tab"] : undefined }),
  head: () => ({
    meta: [
      { title: "Admin Panel | movietub4u" },
      { name: "description", content: "movietub4u control panel." },
      { property: "og:title", content: "Admin – movietub4u" },
      { property: "og:description", content: "movietub4u control panel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Admin,
});

const TABS: [string, string, string][] = [
        ["dashboard", "Dashboard", "◧"], ["titles", "Movies & Anime", "▤"], ["watch", "Watch", "▶"], ["missing", "Missing Links", "⚠"], ["domains", "Domain Switcher", "🔗"], ["requests", "Requests", "✉"],
  ["ads", "Ads & Earning", "₹"], ["settings", "Site Settings", "⚙"], ["keys", "API Keys", "⚿"], ["team", "Workers", "☺"], ["backup", "Backup & Storage", "⛁"],
];

function Admin() {
  const { user, isAdmin, ready } = useAuth();
  const { tab = "dashboard" } = Route.useSearch();
  const nav = Route.useNavigate();
  const [edit, setEdit] = useState<Row | null | undefined>(undefined);
  const [req, setReq] = useState<{ q: string; id: string; tmdbId?: number; media?: "movie" | "tv" } | null>(null);
  const [fresh, setFresh] = useState(0);
  const go = (t: string) => { setReq(null); if (t === "new") { setEdit(null); nav({ search: { tab: "titles" } }); } else { setEdit(undefined); nav({ search: { tab: t } }); } };
  const autoAdd = (q: string, id: string, tmdbId?: number, media?: "movie" | "tv") => { setReq({ q, id, tmdbId, media }); setEdit(null); nav({ search: { tab: "titles" } }); };

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="font-display text-2xl">Staff Only</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Your account is logged in as <b>{user?.email}</b>, but you haven't been granted admin permissions yet. Please ask the site owner to add you under Staff Emails.
        </p>
        <Link to="/" search={{ page: undefined }} className="text-sm text-primary hover:underline">← Back to website</Link>
      </div>
    );
  }

  const label = TABS.find(([k]) => k === tab)?.[1] ?? "Dashboard";

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="border-b border-border bg-card/60 backdrop-blur lg:w-64 lg:flex-none lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 p-4">
          <img src={logo} alt="" className="h-8 w-8 rounded-md" />
          <div className="flex-1"><p className="font-display text-xl leading-none tracking-wider">movie<span className="text-primary">tub</span><span className="text-accent">4u</span></p><p className="text-[10px] uppercase tracking-widest text-muted-foreground">Control Panel</p></div>
          <Link to="/" search={{ page: undefined }} className="text-xs text-muted-foreground hover:text-foreground lg:hidden">View site ↗</Link>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-2 pb-2 lg:flex-col lg:px-3">
          {TABS.map(([k, l, i]) => (
            <button key={k} onClick={() => go(k)} className={`flex flex-none items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
              <span className="w-4 text-center">{i}</span>{l}
            </button>
          ))}
        </nav>
        <div className="hidden space-y-2 px-4 pt-6 text-xs text-muted-foreground lg:block">
          <p className="truncate">{user?.email}</p>
          <Link to="/" search={{ page: undefined }} className="block hover:text-foreground">View website ↗</Link>
          <button onClick={() => supabase.auth.signOut()} className="hover:text-foreground">Logout</button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl p-4 sm:p-6">
        {!(tab === "titles" && edit !== undefined) && <h1 className="mb-5 font-display text-4xl tracking-wide">{label}</h1>}
        {tab === "dashboard" && <Dashboard go={go} />}
        {tab === "titles" && (edit !== undefined ? <TitleEditor key={edit?.slug ?? `new-${req?.id ?? ""}-${fresh}`} row={edit} initialQuery={req?.q} requestId={req?.id} initialTmdb={req?.tmdbId ? { id: req.tmdbId, media: req.media ?? "movie" } : undefined} onDone={() => { setEdit(undefined); setReq(null); }} onSavedNew={() => { setReq(null); setFresh((n) => n + 1); }} /> : <TitlesList onEdit={(r) => { setReq(null); setEdit(r); }} />)}
        {tab === "watch" && <WatchPanel />}
        {tab === "domains" && <DomainSwitcherPanel />}
        {tab === "missing" && <MissingLinks onEdit={(r) => { setReq(null); setEdit(r); nav({ search: { tab: "titles" } }); }} />}
        {tab === "requests" && <Requests onAdd={autoAdd} />}
        {tab === "ads" && <Ads />}
        {tab === "settings" && <SiteSettings />}
        {tab === "keys" && <ApiKeys />}
        {tab === "team" && <Workers />}
        {tab === "backup" && <div className="space-y-5"><StorageClean /><Backup /></div>}
      </main>
    </div>
  );
}
