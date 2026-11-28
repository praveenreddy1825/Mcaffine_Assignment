# Shopify Technical Assignment: Developer Overview & Deliverables

This document summarizes the full implementation of the 3-part Shopify Technical Assignment, written in plain, clear language.

---

## 1. Quick Summary of What Was Built

### Part 1: Reusable Shopify Theme Section (`theme/`)
* **What it does**: A single, flexible Online Store 2.0 theme section (`multipurpose-listing.liquid`) that can display **Products**, **Collections**, **Blog Articles**, or **Pages** in a responsive carousel/grid.
* **Key Features**:
  * Configurable in the Shopify Theme Editor (change headings, number of items per row, card spacing, colors, buttons).
  * Smooth horizontal scroll on mobile with touch swiping (no horizontal page overflow).
  * Custom metafield support (`custom.featured_label` on products and `custom.featured_description` on collections).
  * Includes a standalone local preview in `theme/preview/index.html` that can be tested in any browser without needing Shopify CLI.

### Part 2: Backend & Shopify GraphQL API (`backend/`)
* **What it does**: A Node.js and Express backend that connects to Shopify using the Admin GraphQL API (version `2026-10`).
* **Key Features**:
  * **Authentication**: Uses Shopify's Client Credentials Grant, caching the access token and refreshing it before it expires.
  * **Product Management APIs**: Fetch products with cursor pagination, create new products, and update product details.
  * **Decoupled Inventory**: Updates inventory quantities using the dedicated `inventorySetQuantities` GraphQL mutation and location ID (rather than attempting to edit inventory directly on the product variant).
  * **Webhook Security**: Verifies Shopify's HMAC SHA-256 signature against the raw, unparsed request body before processing.
  * **Testing**: Includes a pre-configured Postman collection (`docs/postman_collection.json`).

### Part 3: Centralized Multi-Store Audit & Activity Logs (`backend/` & `frontend/`)
* **What it does**: Ingests, normalizes, and displays events across multiple Shopify stores and CI/CD code deployments in one centralized dashboard.
* **Key Features**:
  * **Webhook Ingestion**: Catches events for products, collections, discounts, and theme updates.
  * **Honest Attribution**: If Shopify's webhook doesn't include the staff user's name/email, it transparently records `"Unknown"` instead of guessing or faking a user.
  * **Idempotency**: Uses Shopify's delivery ID as a unique index in MongoDB so duplicate webhook retries are ignored.
  * **Theme Deployment Simulator**: Includes a simple CLI script (`backend/scripts/simulateDeployment.js`) to simulate theme releases from GitHub Actions or Shopify CLI.
  * **React Dashboard (`frontend/`)**: Displays KPI metric cards, searchable/filterable logs table formatted in **Indian Standard Time (IST)**, and a slide-over drawer showing the full raw JSON payload.

---

## 2. Deliverables Checklist

| Requirement | Where It Lives in the Code | How to Verify |
| :--- | :--- | :--- |
| **Part 1 Liquid Section** | `theme/sections/multipurpose-listing.liquid` | Add to home template in theme editor, or open `theme/preview/index.html`. |
| **Part 1 Scoped CSS & JS** | `theme/assets/multipurpose-listing.css` & `.js` | Self-contained, works cleanly even when multiple sections are on the same page. |
| **Part 2 GraphQL Service** | `backend/src/services/shopifyService.js` | Uses GraphQL Admin API with cursor pagination. |
| **Part 2 Inventory Handling** | `backend/src/controllers/productController.js` | Uses `inventorySetQuantities` with location context. |
| **Part 2 HMAC Verification** | `backend/src/utils/hmac.js` | Validates raw buffer against `X-Shopify-Hmac-Sha256`. |
| **Part 2 Postman Tests** | `docs/postman_collection.json` | Import into Postman and test GET, POST, PUT, and Webhooks. |
| **Part 3 Master Log Model** | `backend/src/models/MasterLog.js` | MongoDB Mongoose schema with `deliveryId` unique index. |
| **Part 3 Normalized Pipeline** | `backend/src/services/eventNormalizer.js` | Unifies product, collection, discount, and theme events. |
| **Part 3 React Dashboard** | `frontend/src/` | Run `npm run dev` in `frontend/` and visit `http://localhost:3000`. |
| **Part 3 Deployment Script** | `backend/scripts/simulateDeployment.js` | Run `node backend/scripts/simulateDeployment.js` to insert a simulated release. |
| **Architecture Diagram** | `docs/architecture.md` | Mermaid diagram showing end-to-end data flow. |
| **Walkthrough Q&A** | `docs/part3-architecture-walkthrough.md` | Answers the 7 required interview questions in plain English. |

---

## 3. How to Run the Entire Project Locally

1. **Backend**:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   Runs on `http://localhost:5000`.

2. **Frontend Dashboard**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Runs on `http://localhost:3000`.

3. **Theme Preview**:
   * Open `theme/preview/index.html` directly in your browser, or run a local static server.

---

## 4. Key Decisions & Platform Limitations Explained Simply

* **Why separate inventory from product updates?**
  In Shopify GraphQL, product variants only hold the reference to an inventory item. The actual physical quantity belongs to an `InventoryLevel` at a specific physical `Location`. Trying to update inventory inside `productUpdate` fails or is deprecated. We use `inventorySetQuantities` to specify the location properly.
* **Why does actor say "Unknown" on some webhooks?**
  Shopify resource webhooks (like `products/update`) notify you that data changed, but Shopify rarely includes who clicked the button in the admin. Rather than making up a fake username, our system honestly logs `"Unknown"`. Richer audit apps would query Shopify's GraphQL `events` query to supplement this.
* **How are duplicates prevented?**
  Shopify often sends the same webhook more than once (at-least-once delivery). We store Shopify's `X-Shopify-Webhook-Id` as `deliveryId` in MongoDB with a unique constraint. If a duplicate arrives, MongoDB rejects it, and our server responds with HTTP 200 so Shopify stops retrying.
* **How is code deployment tracked?**
  Shopify's Theme API only tells you when a theme file changes, not the Git commit message or branch. Our system includes a simulated deployment pipeline (`simulateDeployment.js`) to record GitHub Actions releases alongside regular Shopify webhooks.

---

## 5. Next Steps for Testing & Walkthrough

1. **Part 1 (Theme)**: View `theme/preview/index.html` in your browser to test desktop, tablet, and mobile carousels with all 4 content types (Products, Collections, Articles, Pages).
2. **Part 2 (Backend)**: Import `docs/postman_collection.json` into Postman to test `GET /api/products`, `POST /api/products`, and `PUT /api/products/:id`.
3. **Part 3 (Dashboard)**: Run `npm run dev` in `backend/` and `frontend/`, open `http://localhost:3000`, and trigger a simulated release via `node backend/scripts/simulateDeployment.js` to watch the live event appear in the dashboard activity stream in IST.
4. **Architecture Q&A**: Refer to [`docs/part3-architecture-walkthrough.md`](docs/part3-architecture-walkthrough.md) for scaling, event ordering, and tenant authorization discussions.
