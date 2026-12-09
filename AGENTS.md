<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Architecture rules
- Admin title search uses cancellable parallel provider queries, bounded season expansion, exact IMDb-to-TMDB ID resolution and shared season metadata/badges; why: stale results and cross-season publication errors must not leak into saved posts.
- Agent access uses OAuth-verified MCP read tools with caller-scoped database clients; browser tools share visible search actions and never expose privileged mutations or keys.
- Catalog (titles + site_settings) is loaded once via the public `getCatalog` server fn in the root loader and read with `useCatalog()`; why: SSR content for SEO and one source for all pages.
- Each title is stored as a `Movie` JSON in `titles.data`; why: admin can add fields without migrations.
- Normalize title JSON at public, admin, and MCP read boundaries, and guard genre access; why: bot-written incomplete records must not crash screens or tools.
- Admin panel talks to the database from the browser; database policies (`has_role`) are the security boundary; why: no server secrets needed.
- Keep `has_role` executable only by signed-in users and trusted server roles, and exclude anonymous sessions from authenticated-table policies; why: guests must not inherit signed-in privileges or enumerate role membership.
- Require a signed-in session for external movie discovery while keeping manual title requests public; why: protect the saved provider key without closing the request form.
- Scope public settings reads to the singleton settings row; why: only the intended site configuration should be public.
- Store private media paths instead of reusable signed URLs, use signed-in previews, and serve visible-title images per request; why: hiding titles or removing staff access blocks future reads without exposing bearer links.
- Keep saved provider keys admin-readable only; staff provider actions must verify staff access and return results, never keys; why: workers can use approved lookup features without copying service credentials.
- Admin role is granted by a signup trigger for the owner email; workers get limited add/edit/upload rights via admin-managed `staff_emails` + `is_staff()` policies (confirmed email only); why: no hardcoded passwords and no open edit access for public sign-ups.
- Trailer playback uses validated YouTube video IDs and a click-to-load privacy-enhanced iframe; why: no API credentials or third-party player requests before visitor consent.
- Home and Browse share a 10-item paging helper and numbered controls; why: bound visible catalog cards consistently while keeping every title reachable.
- Store optional watch URLs separately from download URLs on each link and episode; why: public Watch Online actions must appear only for independently entered watch links.
- Keep public site identity and canonical origin in `src/lib/site-identity.ts`; why: metadata, sitemaps, and generated links must point to the same official site.
