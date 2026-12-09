import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { readCatalog, titleSummary } from "../catalog";

export default defineTool({
  name: "search_catalog", title: "Search M4U catalog",
  description: "Find published movies, series and anime in M4U by title, genre or story keywords.",
  inputSchema: { query: z.string().max(200).default("").describe("Title, genre or story keywords; empty lists recent titles."), limit: z.number().int().min(1).max(20).default(10).describe("Maximum matching titles.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ query, limit }, ctx) => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = await readCatalog(ctx);
    const titles = rows.filter(({ movie: m }) => {
      const genres = Array.isArray(m.genres) ? m.genres : [];
      return terms.every((term) => `${m.t} ${genres.join(" ")} ${m.desc} ${m.type}`.toLowerCase().includes(term));
    }).slice(0, limit).map(titleSummary);
    return { content: [{ type: "text", text: titles.length ? titles.map((m) => `${m.title} (${m.year}) · ${m.type} · ${m.slug}`).join("\n") : "No published titles match." }], structuredContent: { titles } };
  },
});