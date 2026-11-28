# Shopify Technical Assignment — Complete Project Overview

**Submission date:** 28 November 2026\
**Shopify Admin API version:** 2026-10\
**Test environment:** Shopify development store, Node.js 24, MongoDB 9.0, Shopify CLI 5.1

## 1. Introduction

This document gives a complete overview of the Shopify technical assignment. The assignment has three parts:

1. **Shopify Theme and Frontend** — a reusable theme section that displays different types of store content.
2. **Backend and Shopify APIs** — a Node.js API that manages products through the Shopify Admin GraphQL API.
3. **Centralized Master Logs** — a prototype system that records and displays activity from multiple Shopify stores.

Parts 1 and 2 were required implementation tasks. Part 3 was an advanced task, delivered as a working prototype together with an architecture design. Each part also has its own detailed report. This document explains the project as a whole: what was built, how the parts fit together, how to run and test it, and what its limitations are.

## 2. Project goals

The assignment brief set out the following goals:

- Build reusable storefront components that merchants can configure without code.
- Integrate securely with the Shopify Admin API, using a documented API version and only the required permissions.
- Handle real-world conditions: missing data, API rate limits, network failures, duplicate and late webhook deliveries.
- Design a multi-store monitoring system that is honest about what Shopify can and cannot report.
- Keep credentials out of source code and provide clear documentation for setup and testing.

## 3. Summary of deliverables

| Part | What was delivered | Status |
| :--- | :--- | :--- |
| 1. Theme and Frontend | "Multipurpose Listing" section for products, collections, blog articles and pages; scoped CSS and JavaScript; metafield and template configuration notes | Complete |
| 2. Backend and Shopify APIs | Product list, create and update endpoints using GraphQL; inventory handled through locations; secure product-update webhook; Postman collection | Complete, tested on the development store |
| 3. Master Logs | Multi-store webhook ingestion, activity classification, before/after values, actor identification, React dashboard, architecture documentation | Working prototype; production items documented as proposals |

## 4. Part 1 — Theme section

**What it is.** One Online Store 2.0 section, "Multipurpose Listing", that a merchant can add to any page from the Theme Editor.

**Main features:**
- **Content types.** The merchant can choose products, collections, blog articles or pages, and all content is loaded from the store with Liquid.
- **Card information:**
  - products show image, title, price and compare-at price
  - collections show image, title and description
  - articles show image, date and excerpt
  - pages show title, image and excerpt
- **Settings.** Heading, subheading, number of items, items per row on desktop, card width on mobile, spacing, colours and a "View all" link. On/off switches for the slider, arrows and "View all" link.
- **Layout.**
  - The slider can be swiped on mobile without the page scrolling sideways.
  - Previous/next buttons are disabled at the start and end of the list.
  - The slider can also be scrolled with the keyboard.
  - With the slider switched off, cards are shown as a grid.
- **Several sections on one page.** Each copy of the section works independently.
- **Accessibility.** Proper list structure, labelled buttons, alt text and screen-reader labels for prices.
- **Missing content.** Missing images are replaced by placeholders, empty fields are hidden, and unpublished items are never shown.

**Shopify Admin configuration:**
- **Product metafield** `custom.featured_label`, shown as a badge on product cards.
- **Collection metafield** `custom.featured_description`, shown on collection cards.
- **Dynamic sources.** These can connect section text settings to metafields.

The section can be added to any JSON template. Shopify's theme checker reports no errors or warnings.

## 5. Part 2 — Product management API

**What it is.** A Node.js/Express backend that manages products in the development store through the Shopify Admin GraphQL API.

**Endpoints:**

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/products` | List products with cursor pagination and status filter |
| `POST /api/products` | Create a product with price, compare-at price, SKU and starting stock |
| `PUT /api/products/:id` | Update product fields, status, variant price and stock |
| `POST /api/webhooks/products-update` | Receive product updates from Shopify, verify them and record each one once |

**Key points:**
- **Inventory.** Stock is changed through Shopify's inventory items and locations, not through product fields, as required by the brief. Stock updates are protected against overwriting a change someone else made at the same time.
- **API version 2026-10.** Products are created and updated with the new `product:` argument, and inventory mutations send the idempotency key this version requires. Both were confirmed against the live store.
- **Errors.** Invalid input returns a clear 400 error with a reason. Rate limits, throttling and network failures are retried automatically with increasing waits.
- **Webhooks.** Each webhook is verified with Shopify's HMAC signature on the raw request body. Duplicate deliveries are recognised and not recorded twice.
- **Credentials.** All credentials come from environment variables and are never logged.

**Testing.** All endpoints were run against the development store. A product was created and updated, and the price and stock values were read back from Shopify to confirm them. A Postman collection covers all endpoints, the error cases and signed webhooks.

## 6. Part 3 — Centralized Master Logs

**What it is.** A system that receives change events from connected Shopify stores, stores them as activities, and shows them in a central dashboard.

**What the dashboard answers:**
- which store changed and which resource was affected
- what changed, including old and new values where they can be determined
- who made the change, or a clear "Unknown — not supplied by event source"
- when it happened, shown in Indian Standard Time
- what type of change it was (category and action)

**Implemented event types.** Products, collections, discounts and themes, received through Shopify webhooks. Theme code deployments from Git/CI are simulated and clearly labelled as such.

**Key design points:**
- **Multiple stores.** Every event is linked to its store. Stores can be connected and disconnected, and their credentials are stored encrypted.
- **Reliability.**
  - Each delivery is verified, and duplicates are ignored.
  - Late or out-of-order events are detected and never overwrite newer data.
  - Failed events are retried and then kept for replay.
- **Before and after values.** Webhooks only contain the current state, so the system keeps the last known values of each resource and compares new events against them. When values cannot be determined, the reason is shown.
- **Actor identification.** Shopify's webhooks do not say who made a change. The system checks Shopify's Events API and records the staff member or app only when a matching event exists. Otherwise the actor stays "Unknown".
- **Dashboard.**
  - Filters by store, date, category, action and actor type, plus search.
  - A detail view with field-level changes.
  - CSV export and live updates.

## 7. Overall architecture

```
              +----------------------------+
              | Shopify development store  |
              +----------------------------+
                |            ^           |
    theme files |    GraphQL |           | signed webhooks
                v   requests |           v
  +----------------+     +------------------------------------+
  | Part 1 section |     | Node.js / Express backend          |
  | (in the theme) |     |                                    |
  +----------------+     | Part 2: /api/products              |
                         |         /api/webhooks/             |
                         |           products-update          |
                         | Part 3: /api/webhooks/shopify      |
                         |         /api/logs                  |
                         |         /api/webhooks/             |
                         |           simulate-deployment      |
                         +------------------------------------+
                                          |
                                          v
                         +------------------------------------+
                         | MongoDB                            |
                         | stores, activities, deliveries,    |
                         | snapshots, webhook events          |
                         +------------------------------------+
                                          |
                                          v
                         +------------------------------------+
                         | React dashboard (Part 3)           |
                         +------------------------------------+
```

**How the parts work together:**
- Part 1 runs inside the Shopify theme and has no dependency on the backend.
- Parts 2 and 3 share one backend. Part 2 sends requests to Shopify; Part 3 receives events from Shopify.
- Both use the same Shopify app. Its client secret is used both to obtain access tokens and to verify webhook signatures.
- The dashboard reads only from the backend and never connects to Shopify directly.

## 8. Technology stack

| Area | Technology | Reason |
| :--- | :--- | :--- |
| Theme | Shopify Liquid, CSS, vanilla JavaScript | Native to Shopify; no extra libraries |
| Backend | Node.js 20+, Express 5 | Required by the brief; simple and widely used |
| Shopify API | Admin GraphQL API, version 2026-10 | Required by the brief; latest stable version |
| Authentication | Client credentials grant (Dev Dashboard app) | Suitable for an authorized development store |
| Database | MongoDB 9.0 | Activity records vary by event type; a document database handles this without schema changes |
| Dashboard | React 18 with Vite | Lightweight and fast |
| Tools | Shopify CLI, Postman | Theme checking and upload; API testing |

## 9. Project structure

```
backend/      Node.js API (Part 2 and Part 3)
  src/          configuration, controllers, routes, services, models, middleware
  scripts/      webhook registration, demo webhooks, simulated deployments
  tests/        automated tests
frontend/     React dashboard (Part 3)
theme/        Shopify theme files (Part 1)
docs/         reports, setup guide, API reference, architecture,
              Postman collection, sample payloads
```

## 10. Shopify configuration

| Item | Value |
| :--- | :--- |
| Store | Shopify development store (no production store used) |
| App type | Dev Dashboard app installed on the development store |
| API version | 2026-10 |
| Scopes for Part 2 | `read_products`, `write_products`, `read_inventory`, `write_inventory`, `read_locations` |
| Scopes for Part 3 | `read_products`, `read_discounts`, `read_themes` |
| Webhook topics | products, collections, discounts, themes (create, update, delete, publish) |
| Metafields | `custom.featured_label` (product), `custom.featured_description` (collection) |

## 11. Security and data handling

- No credentials are stored in source code. Secrets are kept in `backend/.env`, which is not committed; `backend/.env.example` contains placeholders only.
- Access tokens and secrets are never logged or returned by any API.
- Webhooks are only accepted with a valid Shopify HMAC signature on the raw request body.
- Store credentials saved by Part 3 are encrypted.
- Access to activity logs can be limited per store.
- No customer personal data is stored. Retention periods are proposed for activity and delivery records.

## 12. Setup and running

1. Install Node.js 20 or later and MongoDB (local or cloud).
2. Backend:
   - In `backend/`, copy `.env.example` to `.env`.
   - Fill in the store domain, client ID and client secret.
   - Run `npm install`.
   - Run `npm run verify` to check the connection and scopes.
   - Run `npm start`. The API runs on port 5000.
3. Dashboard: in `frontend/`, run `npm install` and `npm run dev`. It runs on port 3000.
4. Theme: upload the `theme/` folder with `shopify theme push --unpublished`, then add the section in the Theme Editor. Alternatively, open `theme/preview/index.html` for a local preview with sample data.
5. Live webhooks: expose the backend through a public HTTPS address (for example ngrok), then run `npm run webhooks:register -- --address <url>`.

## 13. Testing summary

| Area | How it was tested | Result |
| :--- | :--- | :--- |
| Theme section | Shopify theme checker; Theme Editor on the development store; local preview | No errors; renders correctly |
| Product API | Live requests against the development store; Postman collection | All endpoints work; values confirmed in Shopify |
| Webhooks | Automated tests with signed requests | Valid accepted, invalid rejected, duplicates ignored |
| Master Logs | 82 automated checks; signed demo events; live actor lookup | All checks pass |

## 14. Assumptions

- A Shopify development store and a Dev Dashboard app with the required scopes are available.
- The client credentials grant is acceptable for a single authorized development store. A public multi-store app would use the full OAuth install flow.
- Webhooks from Shopify need a public HTTPS address. For local testing, signed test requests are used.
- Git/CI deployment events are simulated, as the brief allows for the prototype.

## 15. Known limitations

- **Pages** have no built-in image, so the page card image depends on an optional metafield.
- **Product updates** apply to the first variant only, at one stock location per request.
- **Untracked areas.** Shopify has no webhooks for pages, blog articles, navigation, store settings or staff permissions, so these are not tracked.
- **Actor information** is only available when Shopify records a matching event. Staff and collaborators cannot be distinguished.
- **Old and new values** are not available for the first event received for a resource.
- **Theme edits in Shopify Admin** do not show which files changed or who changed them.
- **Ingestion** runs synchronously in the prototype; production would use a message queue.

## 16. Future improvements

1. Full Shopify OAuth install flow, with encryption keys in a key management service.
2. A message queue with a dead-letter queue and alerts for webhook processing.
3. A real Git/CI integration for theme deployments.
4. Periodic API checks for pages, blog articles and menus.
5. User logins with per-store permissions, and alerts for high-risk changes.
6. Bulk product operations and caching for the product API.

## 17. Conclusion

All three parts of the assignment were completed.

- **Part 1** provides a flexible, accessible theme section that merchants can configure entirely from the Theme Editor.
- **Part 2** provides a secure product API that follows Shopify's current GraphQL model, including correct inventory handling, and was verified against a real development store.
- **Part 3** provides a working multi-store activity log prototype with a clear architecture for production.

Throughout the project, Shopify's limitations are stated openly rather than hidden. Missing actor information and unavailable before/after values are labelled clearly, and proposed features are kept separate from what was actually built and tested.
