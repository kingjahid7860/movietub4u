import { supabase } from "@/integrations/supabase/client";
import { getPrivateMediaPath } from "@/lib/media-links";

// Short-lived URLs are only for staff previews; public pages use a checked media route.
const PREVIEW_TTL_SECONDS = 60 * 15;

export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Sirf photo upload karein");
  if (file.size > 10 * 1024 * 1024) throw new Error("Photo 10MB se chhoti honi chahiye");
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error(up.error.message);
  const s = await supabase.storage.from("media").createSignedUrl(path, PREVIEW_TTL_SECONDS);
  if (s.error || !s.data) throw new Error(s.error?.message ?? "URL nahi bana");
  return s.data.signedUrl;
}

export async function refreshImageUrl(url: string): Promise<string> {
  const path = getPrivateMediaPath(url);
  if (!path) return url;
  const signed = await supabase.storage.from("media").createSignedUrl(path, PREVIEW_TTL_SECONDS);
  if (signed.error || !signed.data) return url;
  return signed.data.signedUrl;
}
