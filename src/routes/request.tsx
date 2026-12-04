import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Shell } from "@/components/Shell";
import { supabase } from "@/integrations/supabase/client";
import { SITE_ORIGIN } from "@/lib/site-identity";

export const Route = createFileRoute("/request")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { title?: string } => (typeof s["title"] === "string" && s["title"].trim() ? { title: s["title"].slice(0, 150) } : {}),
  head: () => ({
    meta: [
      { title: "Request a Movie, Series or Anime | movietub4u" },
      { name: "description", content: "Koi movie, web series ya anime nahi mil raha? movietub4u par request bhejein ya broken link report karein." },
      { property: "og:title", content: "Request a Movie – movietub4u" },
      { property: "og:description", content: "Apni pasand ki movie, series ya anime request karein." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_ORIGIN}/request` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/request` }],
  }),
  component: RequestPage,
});

function RequestPage() {
  const [kind, setKind] = useState<"request" | "broken">("request");
  const search = Route.useSearch();
  const [title, setTitle] = useState(search.title ?? "");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("requests").insert({ kind, title: title.trim().slice(0, 200), message: message.trim().slice(0, 1000), contact: contact.trim().slice(0, 200) });
    setBusy(false);
    if (error) { toast.error("Request nahi gayi, dobara try karein"); return; }
    toast.success("Request mil gayi! Hum jaldi add karne ki koshish karenge.");
    setTitle(""); setMessage(""); setContact("");
  };
  const inp = "w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";
  return (
    <Shell>
      <div className="mx-auto max-w-xl py-10">
        <h1 className="font-display text-5xl tracking-wide">Request a Title</h1>
        <p className="mt-2 text-muted-foreground">Koi movie, web series ya anime chahiye? Ya kisi link me problem hai? Humein batayein.</p>
        <form onSubmit={send} className="mt-6 space-y-3 rounded-2xl border border-border bg-card p-6">
          <div className="flex gap-2">
            {(["request", "broken"] as const).map((k) => (
              <button type="button" key={k} onClick={() => setKind(k)} className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold ${kind === k ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                {k === "request" ? "Request Movie" : "Report Broken Link"}
              </button>
            ))}
          </div>
          <input required maxLength={200} placeholder="Movie / Series / Anime ka naam" value={title} onChange={(e) => setTitle(e.target.value)} className={inp} />
          <textarea maxLength={1000} rows={4} placeholder="Details (language, season, quality…)" value={message} onChange={(e) => setMessage(e.target.value)} className={inp} />
          <input maxLength={200} placeholder="Email ya Telegram username (optional)" value={contact} onChange={(e) => setContact(e.target.value)} className={inp} />
          <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 font-semibold text-primary-foreground">{busy ? "Sending…" : "Send"}</button>
        </form>
      </div>
    </Shell>
  );
}
