import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Shell } from "@/components/Shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Set New Password – movietub4u" },
      { name: "description", content: "Apne movietub4u account ka naya password set karein." },
      { property: "og:title", content: "Set New Password – movietub4u" },
      { property: "og:description", content: "movietub4u account password reset." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password badal gaya!");
    nav({ to: "/", search: { page: undefined } });
  };
  return (
    <Shell>
      <form onSubmit={save} className="mx-auto my-12 max-w-sm space-y-3 rounded-2xl border border-border bg-card p-6">
        <h1 className="font-display text-4xl tracking-wide">New Password</h1>
        <input type="password" required minLength={6} placeholder="Naya password" value={pw} onChange={(e) => setPw(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm" autoComplete="new-password" />
        <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">{busy ? "Saving…" : "Save password"}</button>
      </form>
    </Shell>
  );
}
