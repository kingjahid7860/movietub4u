import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { refresh, saveSettings } from "./data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

export function DomainSwitcherPanel() {
  const qc = useQueryClient();
  const { settings } = useCatalog();
  const current = settings?.domainSwitcher ?? { oldDomain: "hubcloud.pw", newDomain: "hubcloud.mov", enabled: true };

  const [oldDomain, setOldDomain] = useState<string>(current.oldDomain || "");
  const [newDomain, setNewDomain] = useState<string>(current.newDomain || "");
  const [enabled, setEnabled] = useState<boolean>(current.enabled ?? true);
  const [saving, setSaving] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [replaceProgress, setReplaceProgress] = useState<string | null>(null);

  const cleanDomain = (d: string) => d.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();

  // 1. Live Switcher Save (1 second mein site ke sabhi links live badal jayenge)
  const handleSave = async () => {
    const o = cleanDomain(oldDomain);
    const n = cleanDomain(newDomain);
    if (enabled && (!o || !n)) {
      toast.error("Purana aur naya dono domain likhna zaroori hai!");
      return;
    }
    setSaving(true);
    try {
      const nextSettings = {
        ...settings,
        domainSwitcher: { oldDomain: o, newDomain: n, enabled },
      };
      await saveSettings(nextSettings);
      await refresh(qc);
      toast.success("Domain Switcher settings live save ho gayi!");
    } catch (e: any) {
      toast.error(e?.message || "Settings save karne mein error aaya");
    } finally {
      setSaving(false);
    }
  };

  // 2. Permanent Database Replace (Database ki sabhi 1,000+ movies mein permanently replace karein)
  const handlePermanentReplace = async () => {
    const o = cleanDomain(oldDomain);
    const n = cleanDomain(newDomain);
    if (!o || !n) {
      toast.error("Pehle purana aur naya domain likhein!");
      return;
    }
    const ok = window.confirm(`Kya aap sach mein database ke saare links mein "${o}" ko "${n}" se permanently badalna chahte hain?`);
    if (!ok) return;

    setReplacing(true);
    setReplaceProgress("Movies fetch ho rahi hain…");
    try {
      const titles = await fetchAllPages<{ slug: string; data: any }>(
        (from, to) =>
          supabase
            .from("titles")
            .select("slug, data")
            .order("created_at", { ascending: false })
            .range(from, to)
            .then(({ data, error }) => {
              if (error) throw error;
              return (data ?? []) as { slug: string; data: any }[];
            }),
        1000
      );

      let updatedCount = 0;
      setReplaceProgress(`Total ${titles.length} movies scan ho rahi hain…`);

      for (let i = 0; i < titles.length; i++) {
        const item = titles[i];
        if (!item?.data) continue;
        const str = JSON.stringify(item.data);
        if (str.includes(o)) {
          const newStr = str.split(o).join(n);
          const updatedData = JSON.parse(newStr) as Json;
          const { error } = await supabase.from("titles").update({ data: updatedData }).eq("slug", item.slug);
          if (!error) updatedCount++;
        }
        if (i % 50 === 0) {
          setReplaceProgress(`${i + 1}/${titles.length} movies check ho chuki hain…`);
        }
      }

      toast.success(`Success! Total ${updatedCount} movies ke links permanently update ho gaye!`);
      setReplaceProgress(null);
      await refresh(qc);
    } catch (e: any) {
      toast.error(e?.message || "Permanent replace mein error aaya");
      setReplaceProgress(null);
    } finally {
      setReplacing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="rounded-xl border border-border/50 bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <span>🔗</span> One-Click Domain Switcher
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Purane blocked domain (.pw, .ist) ko naye domain (.mov) se 1-second mein badlein. Path same rahega.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{enabled ? "ACTIVE (ON)" : "OFF"}</span>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Purana Domain (Jo block hai):
            </label>
            <Input
              placeholder="hubcloud.pw"
              value={oldDomain}
              onChange={(e) => setOldDomain(e.target.value)}
              className="bg-background/50"
            />
            <span className="text-[11px] text-muted-foreground mt-1 block">e.g. hubcloud.pw ya hubcloud.ist</span>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1.5">
              Naya Active Domain:
            </label>
            <Input
              placeholder="hubcloud.mov"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              className="bg-background/50"
            />
            <span className="text-[11px] text-muted-foreground mt-1 block">e.g. hubcloud.mov</span>
          </div>
        </div>

        <div className="pt-2">
          <Button onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90">
            {saving ? "Saving..." : "Save & Live Apply"}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3">
        <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
          <span>⚡</span> Permanent Database Replace (Optional)
        </h3>
        <p className="text-xs text-muted-foreground">
          Yeh button database ke andar jaakar saari 1,000+ movies ke purane links ko hamesha ke liye naye domain mein replace kar dega.
        </p>
        {replaceProgress && (
          <div className="text-xs text-amber-300 font-mono bg-black/40 p-2.5 rounded-lg border border-amber-500/20">
            {replaceProgress}
          </div>
        )}
        <Button
          onClick={handlePermanentReplace}
          disabled={replacing}
          variant="outline"
          className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
        >
          {replacing ? "Replacing Links..." : `Replace "${oldDomain || 'Old'}" with "${newDomain || 'New'}" in All Movies`}
        </Button>
      </div>
    </div>
  );
            }
