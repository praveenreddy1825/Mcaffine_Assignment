# Part 1 Report — Shopify Theme Development and Frontend

## 1. Objective

Build a reusable Shopify theme section that displays products, collections, blog articles or pages in a responsive, horizontally scrollable layout, configurable from the Theme Editor. Also demonstrate Shopify Admin configuration: metafields, dynamic sources and templates.

## 2. Files

| File | Purpose |
| :--- | :--- |
| `part-1-theme/sections/multipurpose-listing.liquid` | Section markup, Liquid logic and schema |
| `part-1-theme/assets/multipurpose-listing.css` | Section styles |
| `part-1-theme/assets/multipurpose-listing.js` | Slider controls |
| `part-1-theme/templates/index.json` | Example template using the section |
| `reports/shopify-setup.md` | Shopify Admin setup steps |

## 3. Implementation

### 3.1 Content types

The merchant selects a content type in the Theme Editor, and the section renders it from real store data using Liquid. No data is hardcoded.

| Content type | Source | Card shows |
| :--- | :--- | :--- |
| Products | Selected collection, or all products | Image, title, price, compare-at price, link |
| Collections | Selected collections, or all collections | Image, title, description, link |
| Blog articles | Selected blog | Featured image, title, published date, excerpt, link |
| Pages | Selected pages | Title, image (optional metafield), excerpt, link |

### 3.2 Settings

The section provides:
- heading and subheading
- maximum items
- items per row on desktop
- card width on mobile
- card spacing
- background, text and card colours
- CTA text and URL

It also has on/off toggles for the slider, the navigation arrows and the "View all" link.

### 3.3 Layout and behaviour

- **Desktop:** shows several cards per row. **Tablet and mobile:** fewer, wider cards.
- **Swiping:** on mobile, users swipe horizontally, using the browser's native scrolling with snap points.
- **No page overflow:** horizontal scrolling stays inside the section, so the page itself never scrolls sideways.
- **Grid mode:** when the slider is turned off, cards are shown as a grid.
- **Previous/next buttons:** scroll smoothly and are disabled at the start and end of the list.
- **Keyboard:** the list can be scrolled with the arrow keys.

### 3.4 Multiple instances

Each section on a page has its own controller that works only inside that section, so the buttons of one section never affect another. The script registers its page-level listeners only once, even when the section is added several times.

### 3.5 Accessibility

- Semantic list and article markup.
- Labelled buttons.
- Alt text, falling back to the item title.
- Screen-reader text for sale and sold-out prices.
- Visible focus outlines.
- Reduced motion for users who prefer it.

### 3.6 Missing or unavailable content

- **Unpublished items:** not shown, because Shopify's storefront only returns published items.
- **Sold-out products:** marked "Sold out".
- **Missing images:** replaced by a placeholder of the same size.
- **Empty optional fields:** simply not displayed.
- **Example cards:** shown only in the Theme Editor when no content is available, never to shoppers.

## 4. Shopify Admin configuration

**Product metafield.** `custom.featured_label`, single-line text, shown as a badge on product cards. Created under Settings > Custom data > Products and filled in on a test product.

**Collection metafield.** `custom.featured_description`, multi-line text, shown on collection cards. Created under Settings > Custom data > Collections and filled in on a test collection.

**Dynamic sources.** Text settings such as the heading can be connected to a metafield in the Theme Editor, so the content comes from the store without code changes.

**Templates.** The section includes a preset, so it can be added to any JSON template through "Add section". A JSON template lists each section under `sections` (with its `type` and saved settings) and its display position under `order`. Adding the section twice creates two independent entries.

**Images and performance.**
- Images use Shopify's `image_url` filter with several widths and a `sizes` rule, so each device downloads a suitable size.
- Images have a fixed width and height and are lazy-loaded.
- The CSS and JavaScript are small, used only by this section, and need no external libraries.

## 5. Workflow

1. The merchant adds the "Multipurpose Listing" section in the Theme Editor.
2. The merchant chooses a content type and its source.
3. The merchant adjusts layout and style settings.
4. Shopify renders the cards from store data with Liquid.
5. The section's JavaScript sets up the navigation for each instance on the page.
6. Shoppers browse by swiping on mobile, or with the arrows or keyboard on desktop.

## 6. Testing

| Test | Result |
| :--- | :--- |
| `shopify theme check` | No errors or warnings |
| Section in the Theme Editor on the development store | Renders with live store data |
| All four content types | Each renders with its own card layout |
| Several sections on one page | Each slider works independently |
| Desktop, tablet and mobile | Layout adapts; swipe works; no page overflow |
| Missing images and empty fields | Placeholders and fallbacks shown |

## 7. Known limitations

- Pages have no built-in image, so page cards show an image only when the optional page metafield is set.
- Products are taken from one collection; picking individual products is not supported.

## 8. Summary

The section meets the Part 1 requirements. It displays all four content types from store data, provides every setting and toggle listed in the brief, works as a swipeable slider or a grid, and supports multiple instances on the same page. It is accessible, handles missing content without breaking the layout, and loads images efficiently. The Shopify Admin configuration (metafields, dynamic sources and templates) is documented in `reports/shopify-setup.md`.
