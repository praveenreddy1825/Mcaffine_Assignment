# Shopify Theme Setup & Metafield Configuration Guide (Part 1)

This document provides setup instructions for the **Multipurpose Listing Section** (`sections/multipurpose-listing.liquid`), including Shopify Online Store 2.0 template integration, metafield creation, dynamic sources, and handling edge cases.

---

## 1. Online Store 2.0 Template Integration

The section is implemented as a standard Online Store 2.0 section (`sections/multipurpose-listing.liquid`). It can be added to any eligible JSON template (`templates/index.json`, `templates/page.json`, `templates/collection.json`, etc.).

### Example `templates/index.json`:
```json
{
  "sections": {
    "featured_multipurpose_products": {
      "type": "multipurpose-listing",
      "settings": {
        "content_type": "products",
        "selected_collection": "",
        "subheading": "Freshly Roasted Arabica Skincare",
        "heading": "Featured Coffee Products",
        "enable_view_all": true,
        "cta_text": "View all products",
        "cta_url": "/collections/all",
        "max_items": 8,
        "desktop_columns": 4,
        "mobile_card_width": "82%",
        "card_spacing": 16,
        "enable_slider": true,
        "enable_arrows": true,
        "background_color": "#ffffff",
        "text_color": "#111827",
        "card_background": "#f9fafb"
      }
    }
  },
  "order": [
    "featured_multipurpose_products"
  ]
}
```

---

## 2. Metafield Definitions Setup in Shopify Admin

Metafields allow merchants to attach structured custom data to products, collections, pages, and blogs beyond standard Shopify attributes.

### 2.1 Product Metafield Definition (`custom.featured_label`)
Used to display custom promotional badges (e.g., "Bestseller", "New Launch", "Award Winner") on product cards.

#### Steps to Create in Shopify Admin:
1. In your Shopify Admin, navigate to **Settings** $\to$ **Custom data** (under *Metafields and metaobjects*).
2. Click **Products**.
3. Click **Add definition** (top right).
4. Fill in the fields:
   - **Name:** `Featured Label`
   - **Namespace and key:** `custom.featured_label`
   - **Type:** Select **Single line text** $\to$ **One value**.
   - **Description:** `Short highlight badge displayed on product listing cards.`
5. Click **Save**.

#### How to Populate on a Test Product:
1. Go to Shopify Admin $\to$ **Products**.
2. Select any product (e.g., *The Inventory Not Tracked Snowboard* or *mCaffeine Espresso Deep Face Mask*).
3. Scroll to the bottom to the **Metafields** card.
4. Locate **Featured Label** and type: `Bestseller`.
5. Click **Save**.

---

### 2.2 Collection Metafield Definition (`custom.featured_description`)
Used to provide marketing descriptions tailored specifically for featured listing cards without altering the collection's main SEO page description.

#### Steps to Create in Shopify Admin:
1. In your Shopify Admin, navigate to **Settings** $\to$ **Custom data**.
2. Click **Collections**.
3. Click **Add definition**.
4. Fill in the fields:
   - **Name:** `Featured Description`
   - **Namespace and key:** `custom.featured_description`
   - **Type:** Select **Multi-line text**.
   - **Description:** `Curated summary shown on homepage collection cards.`
5. Click **Save**.

#### How to Populate on a Test Collection:
1. Go to Shopify Admin $\to$ **Products** $\to$ **Collections**.
2. Select a collection (or click **Create collection** if none exist, naming it *Coffee Skincare*).
3. Scroll down to the **Metafields** section.
4. In **Featured Description**, enter:
   `Exfoliating body scrubs and energizing face washes crafted with freshly roasted Arabica coffee.`
5. Click **Save**.

---

### 2.3 Page Image Metafield (`custom.featured_image`)
Standard Shopify `page` objects lack a native `.image` property. To allow merchants to display images on Page cards:

1. In Shopify Admin $\to$ **Settings** $\to$ **Custom data** $\to$ **Pages**.
2. Click **Add definition**:
   - **Name:** `Featured Image`
   - **Namespace and key:** `custom.featured_image`
   - **Type:** Select **File** $\to$ **Images only**.
3. Save the definition.
4. In Shopify Admin $\to$ **Online Store** $\to$ **Pages**, open a page and upload an image into the **Featured Image** metafield.
5. In `sections/multipurpose-listing.liquid` (Line 279), the section automatically renders this image with an SVG fallback:
   ```liquid
   {%- assign page_img = single_page.metafields.custom.featured_image.value -%}
   {%- if page_img != blank -%}
     <img src="{{ page_img | image_url: width: 600 }}" ... >
   {%- else -%}
     <div class="mpl-image-placeholder mpl-placeholder-page">...</div>
   {%- endif -%}
   ```

---

## 3. Dynamic Sources & Theme Editor Connections

### How Dynamic Sources Work
In Shopify Online Store 2.0, settings that support text, images, or URLs display a "Connect dynamic source" icon (three stacked discs `[(+)]`) in the Theme Editor sidebar. Clicking this icon binds the section setting directly to a product, collection, or page metafield.

### How Merchants Connect Settings
1. In Shopify Admin $\to$ **Online Store** $\to$ **Themes** $\to$ click **Customize**.
2. Add or select the **Multipurpose Listing** section.
3. For text fields like **Subheading** or **Heading**, clicking the dynamic source icon allows selecting a global or template metafield (e.g., `{{ collection.metafields.custom.featured_label.value }}`).
4. If a dynamic source is connected, Shopify automatically resolves its value at render time.

---

## 4. Handling Empty or Unavailable Metafields

When designing resilient Liquid sections, code must never assume a metafield has been populated:
- **Conditionals**: Always use `{% if metafield_variable != blank %}` before rendering markup or wrappers.
- **Graceful Fallbacks**:
  - If `page.metafields.custom.featured_image` is empty, the section renders an SVG placeholder icon instead of a broken `<img>` tag or empty white space.
  - If a collection description is blank, the section renders the product count (`collection.all_products_count products`) so the card layout remains balanced.
  - If a product has no compare-at price or is not on sale, the strikethrough price element is omitted cleanly without leaving blank gaps.

---

## 5. Adding the Section to Templates in Shopify Admin

1. Open **Shopify Admin** $\to$ **Online Store** $\to$ **Themes**.
2. Click **Customize** on your active theme.
3. In the top template selector, choose **Home page** (or any page/collection template).
4. In the left sidebar, click **Add section**.
5. Scroll or search for **Multipurpose Listing**.
6. Select your **Content Type** (Products, Collections, Blog articles, or Pages).
7. Configure columns (2–5), item limit, and slider toggles.
8. Click **Save** (top right).

---

## 6. Image Optimization, Storefront Performance & Maintainability

### A. Responsive Image Delivery (`srcset` and `sizes`)
The section adheres to modern Shopify storefront performance standards:
- **Liquid `image_url` Filter**: Replaces legacy `img_url`. Images are dynamically transformed and compressed by Shopify's CDN into modern WebP/AVIF formats.
- **Responsive `srcset`**: Delivers multi-density variations (`300w`, `600w`, `900w`), ensuring mobile devices do not download oversized desktop assets:
  ```liquid
  srcset="{{ product.featured_image | image_url: width: 300 }} 300w,
          {{ product.featured_image | image_url: width: 600 }} 600w,
          {{ product.featured_image | image_url: width: 900 }} 900w"
  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 80vw"
  ```
- **Cumulative Layout Shift (CLS) Prevention**: Native `width` and `height` attributes are declared on every image tag, allowing the browser to reserve the aspect-ratio box before the image finishes downloading.
- **Lazy Loading**: `loading="lazy"` is applied across all media cards, deferring offscreen card image downloads until the user scrolls toward the carousel.

### B. Handling Non-Renderable, Unavailable or Unpublished Content
- **Unpublished / Archived Products**: The Liquid `collections.all.products` and `collection.products` drops automatically filter out draft or archived products; only published, storefront-visible items are looped.
- **Empty Collections**: If a selected collection has 0 products, the section gracefully falls back to `collections.all.products` rather than rendering an empty white box.
- **Missing Images**: When resources lack a featured image (common in pages and draft collections), a scoped vector SVG placeholder (`mpl-image-placeholder`) is displayed with consistent card dimensions.
- **Theme Maintainability & Scoping**:
  - CSS uses BEM-like prefixing (`.mpl-`) to eliminate CSS collisions with global theme stylesheets.
  - JavaScript is encapsulated in an ES6 class (`MultipurposeListing`) instantiated independently per section container (`[data-section-id]`), avoiding global `document.querySelector` collisions when multiple instances are mounted on the same page.
