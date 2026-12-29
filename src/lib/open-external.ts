import { Browser } from "@capacitor/browser";

/**
 * Safely opens external https/http links inside the device's default browser
 * (Chrome on Android) instead of inside the Capacitor WebView, preventing
 * "API server / host not found" errors caused by relative local routes.
 */
export async function openExternalUrl(rawUrl: string): Promise<void> {
  const url = (rawUrl || "").trim();
  if (!url) return;

  // Skip broken relative /api/ proxy routes inside standalone APK builds
  if (url.startsWith("/api/")) {
    console.warn("Skipped relative /api/ route in standalone app:", url);
    return;
  }

  const safeUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;

  try {
    await Browser.open({ url: safeUrl });
  } catch {
    window.open(safeUrl, "_blank", "noopener,noreferrer");
  }
}
