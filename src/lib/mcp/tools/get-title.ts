import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { readCatalog, titleSummary } from "../catalog";

export default defineTool({
  name: "get_title", title: "Read M4U title",
  description: "Read a published M4U title's synopsis, rating and official viewing platform.",
  inputSchema: { slug: z.string().min(1).max(200).describe("Exact slug returned by search_catalog.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ slug }, ctx) => {
    const row = (await readCatalog(ctx)).find((item) => item.slug === slug);
    if (!row) throw new ToolError("Published title not found.");
    const title = titleSummary(row);
    return { content: [{ type: "text", text: `${title.title} (${title.year})\n${title.synopsis}\nPlatform: ${title.platform}\n${title.page}` }], structuredContent: { title } };
  },
});