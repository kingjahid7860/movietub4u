# Roadmap
- [x] Restrict title publishing and editing to admins and approved staff
- [ ] Protect paid public AI chat with sign-in — waiting for approval because anonymous access will change
- [x] Add a dismissible bilingual VPN notice above mobile navigation and a matching note on movie details
- [x] Use movietub4u and the Vercel primary domain across public SEO, canonicals, robots.txt, sitemap, and generated title links
- [x] Make every detail-page title compact without truncation, remove the synopsis block, and show a bilingual link-availability note; do not promise arbitrary blocked domains can be opened or redirected
- [ ] Premium title/episode link cards; show Watch Online only when an admin adds a separate watch URL; keep home pagination at the Latest Releases list
- [x] Fix admin 350ms live search, typo matching, complete TMDB season cards, IMDb exact-ID season matching and public badges; verified real search, selection, save and public search readback
- [ ] Native IMDb-only seasons when TMDB has no matching show — imdb236 season/episode endpoint documentation required; unavailable data is explicitly labeled
- [x] Professional website redesign
- [x] m4u logo + phone home-screen icon
- [x] Login (Google + Email, optional)
- [x] Admin panel /m4u-admin
- [x] Agent integrations (MCP) — connected in Claude
- [x] Mobile bottom bar (Home, Search, My Stuff, Updates, Profile)
- [x] Clean hero (photo + name only), Download Link button replaces trailer
- [x] Worker access (admin adds worker Gmail in Workers tab)
- [x] Auto Fetch & Clean Storage button (Backup & Storage tab)
- [ ] AdSense live — waiting on Google review
- [ ] In-page YouTube trailer below download links, without an API key
- [ ] Visitor opt-in notifications and admin sender — Firebase web push connection required
- [ ] Verify existing badges, watchlist, collections and request flow
- [ ] Home aur Browse mein 10 items per page ke numbered controls; Home ke baaki sections bhi 10 tak seemit
- [ ] Google site-name ke liye application-name aur Apple title metadata

## Selected security fixes
- [x] Serve public title images without reusable signed links
- [x] Keep provider keys admin-only; staff provider lookups return results without keys
- [x] Use access-checked staff image previews instead of signed preview links
- [ ] Restrict executable ad snippets after owner approval
