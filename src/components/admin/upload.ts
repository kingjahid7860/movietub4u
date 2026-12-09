import { supabase } from "@/integrations/supabase/client";
import { getPrivateMediaPath, privateMediaReference } from "@/lib/media-links";

export type UploadedImage = { storedUrl: string; previewUrl: string };

export async function uploadImage(file: File, folder: string): Promise<UploadedImage> {
  if (!file.type.startsWith("image/")) throw new Error("Sirf photo upload karein");
  if (file.size > 10 * 1024 * 1024) throw new Error("Photo 10MB se chhoti honi chahiye");
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error(up.error.message);
  const downloaded = await supabase.storage.from("media").download(path);
  if (downloaded.error || !downloaded.data) {
    await supabase.storage.from("media").remove([path]);
    throw new Error(downloaded.error?.message ?? "Photo preview nahi bana");
  }
  return { storedUrl: privateMediaReference(path), previewUrl: URL.createObjectURL(downloaded.data) };
}

export async function refreshImageUrl(url: string): Promise<string> {
  const path = getPrivateMediaPath(url);
  if (!path) return url;
  const downloaded = await supabase.storage.from("media").download(path);
  if (downloaded.error || !downloaded.data) return "";
  return URL.createObjectURL(downloaded.data);
}
