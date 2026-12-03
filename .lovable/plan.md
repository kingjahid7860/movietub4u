# Compact content detail pages

## What will change
- On every movie, series, anime, and other catalog detail page, show the full title with a smaller, wrapping style on mobile.
- Remove the long synopsis directly above the Watch/Download and Watchlist actions.
- Add a short English-then-Hindi notice below the download links explaining that a link may be unavailable on a network and can be reported.
- Preserve the poster, badges, and existing action buttons.

## Limitation
No page can guarantee that an arbitrary new or ISP-blocked domain will open. Do not rewrite unknown domains or claim a mirror resolver works; the admin-entered link remains the destination.

## Technical details
- Make the presentation-only changes in the shared `/movie/$slug` detail route, used by all catalog content types.
- Verify the changed page in the mobile preview and check the project's build diagnostics.