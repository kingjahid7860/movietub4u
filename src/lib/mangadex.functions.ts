import { createServerFn } from "@tanstack/react-start";
import { mdDetails, mdSearch } from "./mangadex";

// MangaDex blocks browser (CORS) calls, so admin search goes through the server.
export const mdSearchFn = createServerFn({ method: "POST" })
  .inputValidator((d: { q: string }) => ({ q: String(d.q ?? "").slice(0, 120) }))
  .handler(async ({ data }) => {
    try { return await mdSearch(data.q); } catch (e) { console.error("mangadex search", e); return []; }
  });

export const mdDetailsFn = createServerFn({ method: "POST" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id ?? "").replace(/[^a-f0-9-]/gi, "") }))
  .handler(async ({ data }) => mdDetails(data.id));
