import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Shell } from "@/components/Shell";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { oauthReturnPath } from "@/lib/oauth-return-path";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({ next: oauthReturnPath(s["next"]) }),
  head: () => ({
    meta: [
      { title: "Login or Sign up | movietub4u" },
      { name: "description", content: "movietub4u account me login karein ya naya account banayein — Google ya email se." },
      { property: "og:title", content: "Login – movietub4u" },
      { property: "og:description", content: "Google ya email se movietub4u me login karein." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const next = Route.useSearch().next ?? "/";
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
        toast.success("Welcome back!");
        await nav({ href: next });
      } else if (mode === "up") {
        const { error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: new URL(next, window.location.origin).href } });
        if (error) throw error;
        toast.success("Account ban gaya! Apna email check karke confirm link par click karein.");
        setMode("in");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        toast.success("Password reset link aapke email par bhej diya gaya hai.");
        setMode("in");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kuch galat ho gaya");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: new URL(next, window.location.origin).href });
    if (r.error) { toast.error("Google login nahi ho paaya"); return; }
    if (r.redirected) return;
    await nav({ href: next });
  };

  const inp = "w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";
  return (
    <Shell>
      <div className="mx-auto my-12 max-w-sm rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h1 className="font-display text-4xl tracking-wide">{mode === "in" ? "Login" : mode === "up" ? "Create Account" : "Reset Password"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Login optional hai — bina login ke bhi poori site use kar sakte hain.</p>
        {mode !== "forgot" && (
          <>
            <button onClick={google} className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90">
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3zM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22zM6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9zM12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5L6.4 10C7.2 7.8 9.4 6 12 6z"/></svg>
              Continue with Google
            </button>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ya email se<span className="h-px flex-1 bg-border" /></div>
          </>
        )}
        <form onSubmit={submit} className={`space-y-3 ${mode === "forgot" ? "mt-6" : ""}`}>
          <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inp} autoComplete="email" />
          {mode !== "forgot" && <input type="password" required minLength={6} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} className={inp} autoComplete={mode === "up" ? "new-password" : "current-password"} />}
          <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? "Please wait…" : mode === "in" ? "Login" : mode === "up" ? "Sign up" : "Send reset link"}
          </button>
        </form>
        <div className="mt-4 flex justify-between text-sm">
          {mode === "in" ? <button onClick={() => setMode("up")} className="text-primary">Naya account banayein</button> : <button onClick={() => setMode("in")} className="text-primary">Login par wapas</button>}
          {mode === "in" && <button onClick={() => setMode("forgot")} className="text-muted-foreground hover:text-foreground">Password bhool gaye?</button>}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground"><Link to="/" search={{ page: undefined }} className="hover:text-foreground">← Home par jaayein</Link></p>
      </div>
    </Shell>
  );
}
