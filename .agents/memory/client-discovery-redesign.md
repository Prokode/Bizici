---
name: Client discovery redesign
description: User-approved design constraint for BizIci client discovery.
---

Keep the native map as the primary BizIci discovery view, extending it behind the floating top controls; preserve the bottom tab menu. Put a subtle distance selector at the upper left, then a white search field and terracotta product/service filters directly below it; use the same terracotta token for filters and the map/list toggle, and keep a clear selected chip. A nearby list is a complementary way to browse, not a replacement for the map. The approved mobile identity is the “Marché solaire” palette: accessible orange actions, navy structure, and green local/status accents, shared with BizIci Pro.

**Why:** The user explicitly asked for the map to fill the top and keep the bottom menu visible. They later clarified that the search field should be white, the filters terracotta with no perceptible mismatch, and the distance selector subtle at the upper left. They approved the compact, tappable selector after confirming it still opens the distance choices.

**How to apply:** Preserve map availability, real location, markers, filters, shop navigation, and bottom tabs. Keep the map full-bleed behind top controls, place the distance selector subtly above-left, the white search field below it, and terracotta product/service filters directly below search using one shared token; keep both apps on the same orange/navy/green tokens.

The first map view should show a neighborhood-scale area with local place labels and nearby shop markers, matching the user's second map reference rather than a broad regional overview. Keep this visual framing separate from the selected search radius.

**Why:** The user clarified that a broad map view did not match the intended first impression; the desired reference shows local streets, nearby shops, and place labels together.

**How to apply:** Set the initial camera framing to favor street-level context and nearby markers while preserving the user's chosen search radius and manual pan/zoom behavior.