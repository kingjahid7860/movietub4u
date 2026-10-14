import { useEffect, useRef } from "react";
import { useCatalog } from "@/lib/catalog";

// Renders admin-provided HTML and re-creates <script> tags so ad network codes actually run.
export function HtmlCode({ html, className }: { html: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = html;
    el.querySelectorAll("script").forEach((old) => {
      const s = document.createElement("script");
      [...old.attributes].forEach((a) => s.setAttribute(a.name, a.value));
      s.text = old.text;
      old.replaceWith(s);
    });
  }, [html]);
  return <div ref={ref} className={className} />;
}

export function AdSlot({ slot = "middle" }: { slot?: "top" | "middle" | "download" }) {
  const { settings } = useCatalog();
  const cfg = settings.ads.slots[slot];
  if (!cfg?.on || !cfg.code.trim()) return null;
  return (
    <div className="my-6 flex justify-center overflow-hidden" aria-label="Advertisement">
      <HtmlCode html={cfg.code} className="w-full max-w-full text-center" />
    </div>
  );
}
