# Part 1 — Shopify Theme & Frontend Implementation Notes

## 1. Source Code Location

All theme source files live in the [`theme/`](../../theme/) folder:

* **Liquid Section**: [`theme/sections/multipurpose-listing.liquid`](../../theme/sections/multipurpose-listing.liquid)
* **Scoped Stylesheet**: [`theme/assets/multipurpose-listing.css`](../../theme/assets/multipurpose-listing.css)
* **Vanilla JavaScript**: [`theme/assets/multipurpose-listing.js`](../../theme/assets/multipurpose-listing.js)
* **Homepage Template**: [`theme/templates/index.json`](../../theme/templates/index.json)
* **Standalone Browser Preview**: [`theme/preview/index.html`](../../theme/preview/index.html)

*(See [`../shopify-setup.md`](../shopify-setup.md) for step-by-step Shopify Admin metafield and Theme Editor setup instructions.)*

---

## 2. What Was Built

1. **Single Reusable Section for 4 Content Types**:
   Merchants can choose **Products**, **Collections**, **Blog Articles**, or **Pages** from a dropdown in the Shopify Theme Editor:
   * **Products**: Image, title, price, compare-at price, sale/sold-out badges, and product link.
   * **Collections**: Image, title, product count fallback, custom description, and collection link.
   * **Blog Articles**: Featured image, title, published date, excerpt, and article link.
   * **Pages**: Title, excerpt, page link, and optional featured image via `custom.featured_image` metafield (with a clean SVG placeholder fallback).

2. **Theme Editor Configurability**:
   * Heading, subheading, "View all" CTA text and URL.
   * Maximum items to display, desktop columns per row (`2`–`5`), mobile card width (`82%`, `90%`, `100%`), and card spacing.
   * Background color, text color, and card background color.
   * Toggles to enable/disable the slider, navigation arrows, and View All link.

3. **Responsive Layout & Mobile Swiping**:
   * **Desktop**: Multi-column horizontal row with previous/next arrow controls and smooth scrolling.
   * **Mobile / Tablet**: Native CSS scroll-snap (`scroll-snap-type: x mandatory`) for smooth touch swiping without causing page-level horizontal overflow.

4. **Multi-Instance Safe JavaScript**:
   * Encapsulated in a `MultipurposeListing` ES6 class scoped to `[data-section-id]`.
   * Multiple instances of the section on the same page operate independently with zero selector collisions.
   * Supports Shopify Theme Editor lifecycle events (`shopify:section:load`).

5. **Metafield Integration & Storefront Performance**:
   * Reads `product.metafields.custom.featured_label.value` (highlight badge) and `collection.metafields.custom.featured_description.value` (custom summary).
   * Uses Shopify's `image_url` filter with responsive `srcset` (`300w`, `600w`, `900w`), `sizes`, `loading="lazy"`, and explicit width/height attributes to prevent layout shifts (CLS).

---

## 3. Screenshots

* **Live Shopify Theme Editor (Products)**: [`screenshots/shopify-theme-editor-products.png`](screenshots/shopify-theme-editor-products.png)
* **Demo Preview — All 4 Content Types (Desktop)**: [`screenshots/demo-desktop-all-sections.png`](screenshots/demo-desktop-all-sections.png)
* **Demo Preview — Mobile Swipe View**: [`screenshots/demo-mobile-swipe.png`](screenshots/demo-mobile-swipe.png)
