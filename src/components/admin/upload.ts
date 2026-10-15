import { supabase } from "@/integrations/supabase/client";

// Bucket is private (workspace blocks public buckets), so we store long-lived signed URLs.
const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Sirf photo upload karein");
  if (file.size > 10 * 1024 * 1024) throw new Error("Photo 10MB se chhoti honi chahiye");
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error(up.error.message);
  const s = await supabase.storage.from("media").createSignedUrl(path, TEN_YEARS);
  if (s.error || !s.data) throw new Error(s.error?.message ?? "URL nahi bana");
  return s.data.signedUrl;
}
