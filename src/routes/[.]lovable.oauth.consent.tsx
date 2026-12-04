import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Connect your account | movietub4u" },
    { name: "description", content: "Approve or cancel assistant access to your Movietub4u account." },
    { property: "og:title", content: "Connect your account – Movietub4u" },
    { property: "og:description", content: "Manage assistant access to your Movietub4u account." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "" }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("Connection request missing. Start again from your assistant.");
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) throw redirect({ to: "/auth", search: { next: location.pathname + location.searchStr + location.hash } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.searchStr).get("authorization_id");
    if (!id) throw new Error("Connection request missing.");
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
    if (error) throw new Error("This connection request expired or could not be loaded. Start again from your assistant.");
    if (!data) throw new Error("Connection request unavailable.");
    if ("redirect_url" in data && data.redirect_url) throw redirect({ href: data.redirect_url });
    const { data: account } = await supabase.auth.getUser();
    return { details: data, email: account.user?.email };
  },
  pendingComponent: () => <main className="mx-auto max-w-lg px-6 py-16 text-muted-foreground">Loading connection…</main>,
  errorComponent: ({ error }) => <main className="mx-auto max-w-lg space-y-4 px-6 py-16"><h1 className="font-display text-3xl">Connection unavailable</h1><p role="alert" className="text-muted-foreground">{error instanceof Error ? error.message : "Something went wrong"}</p><Button onClick={() => window.location.reload()}>Retry</Button></main>,
  component: Consent,
});

function Consent() {
  const { details, email } = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!("client" in details)) return null;
  const name = details.client.name || "Your assistant";
  async function decide(approve: boolean) {
    setBusy(true); setError("");
    try {
      const { data, error: failure } = approve
        ? await supabase.auth.oauth.approveAuthorization(authorization_id, { skipBrowserRedirect: true })
        : await supabase.auth.oauth.denyAuthorization(authorization_id, { skipBrowserRedirect: true });
      if (failure) throw failure;
      if (!data?.redirect_url) throw new Error("Connection response unavailable. Please retry.");
      window.location.assign(data.redirect_url);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Connection failed. Please retry."); setBusy(false); }
  }
  return <main className="mx-auto max-w-lg space-y-5 px-6 py-16">
    <p className="font-display text-2xl text-primary">movietub4u</p>
    <h1 className="font-display text-4xl">Connect {name} to M4U</h1>
    <p className="text-sm text-muted-foreground">{email}</p>
    <p>This lets {name} use M4U as you.</p>
    <p className="break-all text-sm text-muted-foreground">Return address: {details.redirect_uri}</p>
    <ul className="list-disc space-y-2 pl-5 text-sm">
      {details.scope.split(" ").filter(Boolean).map((scope) => <li key={scope}>{scope === "openid" ? "Verify your identity" : scope === "email" ? "Share your email address" : scope === "profile" ? "Share your basic profile" : `Additional permission: ${scope}`}</li>)}
      <li>Search published movies, series and anime, and read title details.</li>
    </ul>
    <p className="text-sm text-muted-foreground">Publishing, deleting and API keys are not available. Your M4U account permissions still apply.</p>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="flex gap-3"><Button disabled={busy} onClick={() => decide(true)}>{busy ? "Please wait…" : "Approve connection"}</Button><Button variant="outline" disabled={busy} onClick={() => decide(false)}>Cancel connection</Button></div>
    <Button variant="link" disabled={busy} onClick={async () => { await supabase.auth.signOut(); window.location.reload(); }}>Use another account</Button>
  </main>;
}