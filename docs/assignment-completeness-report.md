# Shopify Technical Assignment: Development Completeness Audit

**Date of Audit:** 28 November 2026  
**Auditor:** Antigravity Engineering  
**Scope:** Complete repository audit of **Part 1**, **Part 2**, and **Part 3** against the candidate brief requirements (`SWD_Assignment.pdf`).

---

## 1. Executive Summary

This audit assesses the code, architecture, and deliverables for the three-part Shopify Technical Assignment:
1. **Part 1 — Shopify Theme Development & Frontend**: A genuine Online Store 2.0 multipurpose listing section supporting Products, Collections, Blog Articles, and Pages with responsive horizontal scroll snap, scoped Vanilla JS/CSS, accessible controls, metafield integration, and standalone browser preview.
2. **Part 2 — Backend, GraphQL & Shopify APIs**: Node.js/Express service integrating with Shopify Admin GraphQL API (version `2026-10`), cursor-based pagination, location-aware inventory mutations (`inventorySetQuantities`), timing-safe raw-body HMAC webhook verification, and Postman test collection.
3. **Part 3 — Centralized Multi-Store Master Logs**: MongoDB-backed multi-store audit ingestion, event normalization (`products/*`, `collections/*`, `discounts/*`), honest actor attribution, UTC persistence, retrieval APIs (`GET /api/logs`, `GET /api/logs/:id`), React 18 operations dashboard with client-side IST localization, simulated CI/CD deployment event source, system architecture diagram, and comprehensive technical walkthrough.

---

## 2. Requirement-to-Implementation Checklist

### Classification Statuses
- **Implemented**: Fully implemented in code, passing tests, and production-ready within prototype scope.
- **Partially implemented**: Core logic implemented, with enterprise extensions (e.g. distributed workers or OAuth UI) designed and documented.
- **Missing**: Not included in prototype scope, explicitly documented for production roadmap.
- **Simulated**: Purposefully built as a clearly labeled development simulation in accordance with candidate brief instructions.
- **Requires Shopify Admin configuration or manual verification**: Depends on manual store setup (metafields, theme publishing, ngrok tunnel).

---

### Part 1: Shopify Theme Development & Frontend

| Requirement / Deliverable | Classification Status | Implementing Files / Artifacts | Verification Notes |
| :--- | :---: | :--- | :--- |
| **Reusable OS 2.0 Section** | **Implemented** | `theme/sections/multipurpose-listing.liquid` | Valid Liquid syntax, OS 2.0 schema, no hardcoded content. |
| **Product Card Rendering** | **Implemented** | `multipurpose-listing.liquid` (Lines 102–175) | Renders image, title, price, compare-at price, sale/sold-out badges, product URL. |
| **Collection Card Rendering**| **Implemented** | `multipurpose-listing.liquid` (Lines 177–228) | Renders collection image, title, product count fallback, collection URL. |
| **Article Card Rendering** | **Implemented** | `multipurpose-listing.liquid` (Lines 230–270) | Renders featured image, title, published date (`date: format: 'date'`), excerpt, article URL. |
| **Page Card Rendering** | **Implemented** | `multipurpose-listing.liquid` (Lines 272–314) | Renders title, page URL, excerpt fallback, and image via `custom.featured_image` metafield. |
| **Theme Editor Settings** | **Implemented** | `multipurpose-listing.liquid` (Schema Lines 325–557) | Configurable heading, subheading, max items, desktop columns (2–5), mobile width (`82%`, `90%`, `100%`), card spacing, colors, CTA text/URL, toggles. |
| **Responsive Scroll & Snapping**| **Implemented** | `theme/assets/multipurpose-listing.css` | Native CSS scroll snap (`scroll-snap-type: x mandatory`), touch momentum scrolling, page-level overflow prevention. |
| **Multi-Instance Vanilla JS** | **Implemented** | `theme/assets/multipurpose-listing.js` | ES6 class initialized per `[data-section-id]`, boundary disabled states, arrow key navigation, Shopify lifecycle events (`shopify:section:load`). |
| **Accessibility (a11y)** | **Implemented** | `multipurpose-listing.liquid`, `.css`, `.js` | `role="region"`, `role="list"`, `aria-label`, meaningful alt text, focus styles, keyboard navigation. |
| **Image Optimization** | **Implemented** | `multipurpose-listing.liquid` | `image_url` filter, responsive `srcset` (`300w`, `600w`, `900w`), viewport `sizes`, `loading="lazy"`, width/height attributes preventing CLS. |
| **Product Metafield Integration** | **Implemented** | `multipurpose-listing.liquid` (Lines 141–146) | Reads `product.metafields.custom.featured_label.value`; renders accessible highlight badge. |
| **Collection Metafield Integration** | **Implemented** | `multipurpose-listing.liquid` (Lines 207–214) | Reads `collection.metafields.custom.featured_description.value`; falls back to description. |
| **Product Metafield Definition** | **Requires Shopify Admin configuration or manual verification** | `docs/shopify-setup.md` (Section 2.1) | Must be defined in Admin under Settings $\to$ Custom Data $\to$ Products (`custom.featured_label`). |
| **Collection Metafield Definition** | **Requires Shopify Admin configuration or manual verification** | `docs/shopify-setup.md` (Section 2.2) | Must be defined in Admin under Settings $\to$ Custom Data $\to$ Collections (`custom.featured_description`). |
| **Homepage Template** | **Implemented** | `theme/templates/index.json` | Valid OS 2.0 template referencing `multipurpose-listing` with example product settings. |
| **Standalone Browser Preview** | **Implemented** | `theme/preview/index.html` | Zero-dependency preview for desktop, tablet, and mobile with all 4 content types and independent carousels. |
| **Setup Documentation** | **Implemented** | `docs/shopify-setup.md` | Explains metafield definitions, dynamic sources, template availability, image delivery, and edge cases. |

---

### Part 2: Backend Development, GraphQL & Shopify APIs

| Requirement / Deliverable | Classification Status | Implementing Files / Artifacts | Verification Notes |
| :--- | :---: | :--- | :--- |
| **Shopify OAuth Authentication**| **Implemented** | `backend/src/services/shopifyAuth.js` | Client Credentials Grant, token caching, proactive renewal 5 minutes prior to expiry. |
| **API Version & Scopes** | **Implemented** | `backend/src/config/env.js`, `README.md` | API version `2026-10`. Scopes: `read_products,write_products,read_inventory,write_inventory`. |
| **`GET /api/products`** | **Implemented** | `backend/src/controllers/productController.js` | GraphQL query with cursor pagination (`first`, `after`, `pageInfo`) and status filtering (`ACTIVE`, `DRAFT`, `ARCHIVED`). |
| **`POST /api/products`** | **Implemented** | `productController.js`, `shopifyService.js` | `productCreate` mutation + `productVariantsBulkUpdate` for variant pricing and SKUs. |
| **`PUT /api/products/:id`** | **Implemented** | `productController.js`, `shopifyService.js` | `productUpdate` + `productVariantsBulkUpdate` + decoupled `inventorySetQuantities` with location lookup. |
| **Decoupled Inventory Location** | **Implemented** | `backend/src/services/shopifyService.js` | Queries `locations(first: 1)` to fetch `locationId` and adjusts quantities via `inventorySetQuantities`. |
| **`POST /api/webhooks/products-update`** | **Implemented** | `backend/src/controllers/webhookController.js` | Dedicated Part 2 endpoint verifying HMAC over raw body, validating payload, records in `webhookevents`. |
| **Timing-Safe HMAC Verification**| **Implemented** | `backend/src/utils/hmac.js`, `backend/src/app.js` | `req.rawBody` preserved in Express; verified with `crypto.timingSafeEqual`. |
| **Idempotency Protection** | **Implemented** | `webhookController.js`, `WebhookEvent.js` | Unique index on `deliveryId`; duplicate webhook deliveries return HTTP 200 without duplicate records. |
| **Rate Limit / Retry Backoff**| **Implemented** | `backend/src/services/shopifyService.js` | Monitors GraphQL cost budget; retries on HTTP 429 (`THROTTLED`) with exponential backoff and jitter. |
| **Live Webhook Delivery from Shopify** | **Requires Shopify Admin configuration or manual verification** | `docs/part3-architecture-walkthrough.md` | Requires public HTTPS endpoint (`ngrok http 5000`) configured in Shopify App Partner dashboard. |
| **Postman Test Collection** | **Implemented** | `docs/postman_collection.json` | 13 requests covering product CRUD, cursor pagination, status filtering, and HMAC security rejection tests. |

---

### Part 3: Centralized Master Logs System

| Requirement / Deliverable | Classification Status | Implementing Files / Artifacts | Verification Notes |
| :--- | :---: | :--- | :--- |
| **Multi-Store Audit Model** | **Implemented** | `backend/src/models/MasterLog.js` | Mongoose schema with `storeDomain`, `eventCategory`, `action`, `resourceId`, `actor`, `source`, `occurredAt`, `receivedAt`, `payload`, `deliveryId`. |
| **Compound & Sparse Indexes** | **Implemented** | `MasterLog.js` (Lines 66–75) | Indexes on `{ deliveryId: 1 }` (unique, sparse), `{ storeDomain: 1, occurredAt: -1 }`, `{ eventCategory: 1, occurredAt: -1 }`, `{ action: 1, occurredAt: -1 }`. |
| **Multi-Topic Ingestion** | **Implemented** | `POST /api/webhooks/shopify` | Ingests `products/*`, `collections/*`, and `discounts/*` with HMAC verification and idempotency protection. |
| **Event Normalization Engine** | **Implemented** | `backend/src/services/eventNormalizer.js` | Normalizes Shopify webhooks into unified schema without fabricating actor or before/after diffs. |
| **Honest Actor Attribution** | **Implemented** | `eventNormalizer.js`, `MasterLog.js` | Defaults to `"Unknown"` when actor is omitted by Shopify webhooks; avoids fabricating staff identities. |
| **`GET /api/logs` (Query API)** | **Implemented** | `backend/src/controllers/logController.js` | Server-side pagination (`page`, `limit`), filtering (`storeDomain`, `eventCategory`, `action`, `source`, `startDate`, `endDate`), and regex search. |
| **`GET /api/logs/:id` (Detail API)**| **Implemented** | `logController.js` (Lines 178–213) | Retrieves single event by 24-char hex MongoDB ObjectId with 400/404 validation. |
| **Simulated Deployment Source**| **Simulated** | `backend/src/controllers/simulationController.js`, `backend/scripts/simulateDeployment.js` | CLI tool & dev-only endpoint (`POST /api/webhooks/simulate-deployment`); strictly labels `source: 'simulated'`, category `theme`. |
| **React Operations Dashboard**| **Implemented** | `frontend/src/App.jsx`, `frontend/src/components/*` | React 18 + Vite dashboard with responsive CSS; 0 build errors. |
| **Accurate Summary KPI Cards**| **Implemented** | `frontend/src/components/SummaryCards.jsx`, `api.js` | True global totals for Total, Product, Collection, Discount, and Theme events derived via server-side `limit=1` metadata queries. |
| **Activity Stream with IST Times**| **Implemented** | `frontend/src/components/LogsTable.jsx`, `dateFormatter.js` | Converts UTC to IST (`Asia/Kolkata`) via `Intl.DateTimeFormat`; shows relative time (*"3m ago"*) and loading skeletons. |
| **Slide-Over Detail Drawer** | **Implemented** | `frontend/src/components/LogDetailModal.jsx` | Fetches `GET /api/logs/:id`; displays technical metadata, audit timestamps, latency (ms), and raw JSON payload with copy button. |
| **Multi-Store Onboarding UI** | **Partially implemented** | `docs/part3-architecture-walkthrough.md` | Data model and APIs support multi-store domain filtering; full merchant OAuth UI is documented for production. |
| **Asynchronous Queue / Worker (BullMQ/Kafka)** | **Missing** | `docs/architecture.md`, `docs/part3-architecture-walkthrough.md` | Ingestion is synchronous in prototype; asynchronous queue is documented in architecture for high-volume scaling. |
| **Architecture Diagram** | **Implemented** | `docs/architecture.md` | Mermaid diagram separating Implemented Flow from Proposed Production Components (Queue, DLQ, Worker Pool, RBAC). |
| **Architecture Walkthrough** | **Implemented** | `docs/part3-architecture-walkthrough.md` | Complete technical answers to the 7 evaluation walkthrough questions. |
| **Master Logs API Reference** | **Implemented** | `docs/master-logs-api.md` | Endpoint query parameters, schema, indexes, supported webhook topics, redacted sample payloads. |
| **Automated Log API Tests** | **Implemented** | `backend/tests/logApi.test.js` | 37 automated test assertions covering pagination, filters, search, invalid IDs, and date ranges. |

---

## 3. Gaps Fixed During Completeness Audit

1. **Root `.gitignore` Hardening**:
   - *Gap*: `frontend/.env`, `frontend/.env.*`, `dist/`, and `theme/.shopify/dev/` were not comprehensively ignored in the root `.gitignore`.
   - *Fix*: Updated `.gitignore` with pattern matching for all `.env` files while preserving `*.example`, and added build/CLI state artifacts.
2. **Part 1 Setup Documentation Enrichment**:
   - *Gap*: `docs/shopify-setup.md` focused on metafields and templates, but lacked explicit documentation on image optimization (`image_url`, `srcset`, `sizes`, `loading="lazy"`), CLS prevention, and handling unavailable/unpublished content.
   - *Fix*: Added Section 6 to `docs/shopify-setup.md` explaining responsive image delivery, storefront performance, and theme maintainability.
3. **Part 2 Documentation Expansion in README**:
   - *Gap*: The `README.md` listed product endpoints as bullet points without documenting GraphQL operations, decoupled inventory location mutations, rate-limiting backoff, and required scopes.
   - *Fix*: Rewrote Section 6 in `README.md` with complete GraphQL queries, inventory mutation mechanics (`inventorySetQuantities`), HMAC verification, and throttle handling.
4. **Theme Deployment Metric in Frontend**:
   - *Gap*: The dashboard summary cards only tracked Product, Collection, and Discount events, omitting simulated Theme Deployment events.
   - *Fix*: Added a 5th KPI card (*Theme Deployments*) to `SummaryCards.jsx`, updated `getCategoryTotals` in `api.js` to query `'theme'`, and adjusted CSS grid breakpoints.

---

## 4. Remaining Manual Configuration Tasks (Shopify Admin & External)

These tasks require active Shopify Admin permissions, live store interaction, or external tunnel infrastructure:

1. **Metafield Definitions in Shopify Admin**:
   - In **Settings $\to$ Custom data**, create `custom.featured_label` (Products, Single line text) and `custom.featured_description` (Collections, Multi-line text).
   - Populate test values on at least one product and one collection.
2. **Shopify Admin Theme Publishing (Optional)**:
   - To make the multipurpose listing section appear directly on `https://praveen-1kdgsjem.myshopify.com/` (without `?preview_theme_id=...`), click **Publish** on the uploaded theme in **Online Store $\to$ Themes**.
3. **Public Webhook Tunnel (For Live Webhooks)**:
   - Shopify cannot deliver live webhooks to `localhost:5000`. To receive genuine live webhooks from Shopify Admin actions, run `ngrok http 5000` and register the public HTTPS URL in the app's webhook configuration.

---

## 5. Platform Limitations & Design Decisions to Acknowledge

1. **Actor Attribution in Standard Webhooks**:
   - Standard Shopify resource webhooks (`products/update`, `collections/update`) omit the staff user ID. In accordance with enterprise audit integrity, the system marks the actor as **`Unknown`** rather than fabricating staff identities.
   - *Production Solution*: Supplement webhooks by querying the Shopify Admin GraphQL `events` connection or Shopify Plus Organization Audit Log APIs.
2. **Before/After Values**:
   - Shopify webhooks transmit current resource snapshots, not field-level deltas. Storing and displaying the authentic payload snapshot is implemented; calculating deltas requires maintaining prior resource state snapshots.
3. **Theme & Code Change Tracking**:
   - Shopify does not provide automatic webhooks for Git commits. The prototype provides a safe, clearly labeled simulated deployment event source (`source: 'simulated'`) to model CI/CD pipelines.

---

## 6. Items Reserved for Final Testing / Candidate Interview

1. **GraphQL API Live Run**: Execute Postman requests against `http://localhost:5000` with active Shopify development store credentials to demonstrate product creation and decoupled inventory adjustments.
2. **React Dashboard Walkthrough**: Run `npm run dev` in `frontend/` to demonstrate responsive layouts, server-side filtering, category summary counts, and the slide-over raw JSON drawer.
3. **Simulated Deployment CLI Demonstration**: Run `node backend/scripts/simulateDeployment.js` and show the new deployment event appearing in the dashboard activity stream in IST.
4. **Architecture Q&A**: Refer to [`docs/part3-architecture-walkthrough.md`](file:///c:/Users/prave/pravee/Projects/Mcaffine_Shopify_/docs/part3-architecture-walkthrough.md) for scaling, event ordering, and tenant authorization discussions.
