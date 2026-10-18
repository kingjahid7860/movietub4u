import { auth, defineMcp } from "@lovable.dev/mcp-js";
import searchCatalog from "./tools/search-catalog";
import getTitle from "./tools/get-title";

const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";
export default defineMcp({
  name: "movietub4u", title: "Movietub4u", version: "0.1.0",
  instructions: "Search published M4U movies, series and anime, then read title details. Only official viewing sources are supported. These tools are read-only and never publish, delete or reveal API keys.",
  auth: auth.oauth.issuer({ issuer: `https://${projectRef}.supabase.co/auth/v1`, acceptedAudiences: "authenticated", requireOAuthClientClaim: true }),
  tools: [searchCatalog, getTitle],
});