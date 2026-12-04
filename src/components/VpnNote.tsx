import { useEffect, useState } from "react";
import { ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const DISMISSED_KEY = "m4u-vpn-note-dismissed";

export function VpnNote({ floating = false, className = "" }: { floating?: boolean; className?: string }) {
  const [visible, setVisible] = useState(!floating);

  useEffect(() => {
    if (!floating) return;
    try {
      setVisible(window.sessionStorage.getItem(DISMISSED_KEY) !== "true");
    } catch {
      setVisible(true);
    }
  }, [floating]);

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISSED_KEY, "true");
    } catch {
      // The note still closes for this page when browser storage is unavailable.
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="VPN note"
      className={`${floating ? "fixed inset-x-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-lg sm:inset-x-auto sm:bottom-4 sm:left-1/2 sm:w-[34rem] sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2" : "my-4"} flex items-start gap-3 rounded-lg border border-accent/70 bg-card/95 p-3 pr-1 text-left shadow-lg shadow-accent/10 ring-1 ring-accent/20 backdrop-blur ${className}`}
    >
      <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent" />
      <div className="min-w-0 flex-1 text-xs leading-relaxed sm:text-sm">
        <p className="mb-0.5 font-bold text-accent">VPN Note</p>
        <p>If an official download link does not open on your network, try a VPN.</p>
        <p lang="hi" className="mt-1">अगर आधिकारिक डाउनलोड लिंक आपके नेटवर्क पर न खुले, तो VPN आज़माएँ।</p>
      </div>
      {floating && (
        <Button type="button" variant="ghost" size="icon" onClick={dismiss} aria-label="Close VPN note" title="Close VPN note" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-accent">
          <X aria-hidden="true" />
        </Button>
      )}
    </aside>
  );
}