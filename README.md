# Shopify Product Management & Multi-Store Activity Monitoring

A production-grade full-stack engineering implementation spanning:
1. **Part 1 — Shopify Theme Development**: Reusable Online Store 2.0 section (`multipurpose-listing.liquid`) supporting Products, Collections, Articles, and Pages with native responsive scroll snapping and metafield integration.
2. **Part 2 — Backend & Shopify GraphQL API**: Node.js/Express service integrating with Shopify Admin GraphQL API (version `2026-10`), cursor-based pagination, location-aware inventory mutations, and timing-safe raw-body HMAC webhook verification.
3. **Part 3 — Centralized Master Logs System**: Multi-store event ingestion, normalization pipeline, and robust retrieval APIs (`GET /api/logs`, `GET /api/logs/:id`) with MongoDB audit trails, idempotency guards, and honest actor attribution.

---

## Table of Contents
1. [Architecture & Folder Layout](#architecture--folder-layout)
2. [Technical Documentation Index](#technical-documentation-index)
3. [Prerequisites & Installation](#prerequisites--installation)
4. [Environment Configuration](#environment-configuration)
5. [Shopify Authentication & Token Management](#shopify-authentication--token-management)
6. [API Version & Required Scopes](#api-version--required-scopes)
7. [Part 2: Product Management Endpoints](#part-2-product-management-endpoints)
8. [Part 3: Centralized Master Logs System](#part-3-centralized-master-logs-system)
   - [MasterLog Data Model](#masterlog-data-model)
   - [Event Ingestion Endpoint: POST /api/webhooks/shopify](#event-ingestion-endpoint-post-apiwebhooksshopify)
   - [Query & Retrieval Endpoints: GET /api/logs & GET /api/logs/:id](#master-logs-retrieval-endpoints)
   - [Event Normalization & Honest Actor Attribution](#event-normalization--honest-actor-attribution)
   - [Simulated Theme / Deployment Event Source](#simulated-theme--deployment-event-source)
   - [Idempotency & UTC/IST Timezone Handling](#idempotency--utcist-timezone-handling)
9. [Part 3: Operations Frontend Dashboard (React + Vite)](#part-3-operations-frontend-dashboard-react--vite)
10. [Testing Guide & Automated Verification](#testing-guide--automated-verification)
11. [Known Limitations & Production Roadmap](#known-limitations--production-roadmap)

---

## Technical Documentation Index

Detailed architectural, technical, and operational documentation is maintained in the [`reports/`](reports/) directory:
- 📑 [**Complete Overview & System Architecture**](reports/00-Overview-and-Architecture.md) ([PDF](reports/00-Overview-and-Architecture.pdf)): Full project summary, system design, multi-store architecture, and production roadmap.
- 📑 [**Part 1 Theme Report**](reports/part-1-theme/Part-1-Theme-Report.md) ([PDF](reports/part-1-theme/Part-1-Theme-Report.pdf)): Liquid section implementation, schema, CSS/JS, performance, and Theme Editor setup.
- 📑 [**Part 2 Backend Report**](reports/part-2-backend/Part-2-Backend-Report.md) ([PDF](reports/part-2-backend/Part-2-Backend-Report.pdf)): GraphQL API (2026-10), cursor pagination, location inventory mutations, and HMAC verification.
- 📑 [**Part 3 Master Logs Report**](reports/part-3-master-logs/Part-3-Master-Logs-Report.md) ([PDF](reports/part-3-master-logs/Part-3-Master-Logs-Report.pdf)): Multi-store event ingestion, honest attribution, IST dashboard, and scaling Q&A.
- 📑 [**Shopify Admin & Metafield Setup Guide**](reports/shopify-setup.md): Step-by-step instructions for metafield definitions, dynamic sources, and templates.
- 📑 [**Master Logs API & Event Reference**](reports/master-logs-api.md): Complete schema reference, query endpoints, indexes, and simulated deployment events.
- 📑 [**Postman Collection**](reports/postman_collection.json): Ready-to-import requests for Product APIs, Master Logs APIs, and Webhook HMAC security tests.

---

## Architecture & Folder Layout

```
├── part-1-theme/
│   ├── sections/
│   │   └── multipurpose-listing.liquid # Reusable OS 2.0 carousel/grid section
│   ├── assets/
│   │   ├── multipurpose-listing.css    # Scoped styles (.mpl-) with scroll-snap
│   │   └── multipurpose-listing.js     # Multi-instance safe Vanilla JS controller
│   ├── layout/
│   │   └── theme.liquid                # Base OS 2.0 layout
│   ├── templates/
│   │   └── index.json                  # Homepage JSON template referencing section
│   ├── config/
│   │   ├── settings_schema.json        # Theme settings schema
│   │   └── settings_data.json          # Theme settings default data
│   └── preview/
│       └── index.html                  # Standalone local browser preview
├── part-2-backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js                # Zero-dependency environment variable loader
│   │   │   └── db.js                 # Mongoose connection manager
│   │   ├── controllers/
│   │   │   ├── productController.js  # GET, POST, PUT product management controllers
│   │   │   ├── webhookController.js  # Webhook controllers (Part 2 & Part 3)
│   │   │   └── logController.js      # Part 3 Master Logs query, filter & pagination controller
│   │   ├── models/
│   │   │   ├── WebhookEvent.js       # Part 2 product webhook persistence model
│   │   │   └── MasterLog.js          # Part 3 normalized multi-store audit log model
│   │   ├── routes/
│   │   │   ├── productRoutes.js      # Routes for /api/products
│   │   │   ├── webhookRoutes.js      # Routes for /api/webhooks
│   │   │   └── logRoutes.js          # Routes for /api/logs
│   │   ├── services/
│   │   │   ├── shopifyAuth.js        # Client Credentials Grant OAuth manager
│   │   │   ├── shopifyService.js     # GraphQL executor & inventory location mutations
│   │   │   └── eventNormalizer.js    # Part 3 event normalization engine
│   │   ├── utils/
│   │   │   ├── hmac.js               # Timing-safe HMAC SHA-256 signature verification
│   │   │   └── index.js
│   │   ├── app.js                    # Express app with rawBody preservation
│   │   └── server.js                 # Server entry point
│   ├── tests/
│   │   └── logApi.test.js            # Automated integration test suite for /api/logs
│   ├── .env.example                  # Sanitized environment template
│   └── package.json
├── part-3-frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.jsx            # Top navbar, connection badge, live refresh
│   │   │   ├── SummaryCards.jsx      # KPI metrics (total, product, collection, discount)
│   │   │   ├── FilterToolbar.jsx     # Search, store, category, action, source, date filters
│   │   │   ├── LogsTable.jsx         # Responsive data table with IST timestamps
│   │   │   ├── Pagination.jsx        # Server-side pagination and limit controls
│   │   │   ├── LogDetailModal.jsx    # Slide-over inspector with raw payload viewer
│   │   │   └── StatusBadge.jsx       # Action, category, actor, and source badges
│   │   ├── services/
│   │   │   └── api.js                # API service (GET /api/logs, GET /api/logs/:id)
│   │   ├── utils/
│   │   │   └── dateFormatter.js      # IST (Asia/Kolkata) conversion & latency calculator
│   │   ├── styles/
│   │   │   └── dashboard.css         # Modern, high-contrast admin dashboard theme
│   │   ├── App.jsx                   # Central state orchestration
│   │   └── main.jsx                  # React application entry point
│   ├── index.html                    # Root HTML template
│   ├── vite.config.js                # Vite build configuration
│   ├── .env.example                  # Frontend environment configuration template
│   └── package.json
└── reports/
    ├── 00-Overview-and-Architecture.md # Project summary, system design & Q&A
    ├── 00-Overview-and-Architecture.pdf# Printable PDF
    ├── part-1-theme/
    │   ├── Part-1-Theme-Report.md      # Theme section, schema & CSS/JS report
    │   ├── Part-1-Theme-Report.pdf     # Printable PDF
    │   └── screenshots/                # Theme Editor & storefront screenshots
    ├── part-2-backend/
    │   ├── Part-2-Backend-Report.md    # GraphQL API, inventory & webhook report
    │   ├── Part-2-Backend-Report.pdf   # Printable PDF
    │   └── screenshots/                # Postman test screenshots
    ├── part-3-master-logs/
    │   ├── Part-3-Master-Logs-Report.md# Master Logs system & architecture report
    │   ├── Part-3-Master-Logs-Report.pdf # Printable PDF
    │   └── screenshots/                # Operations dashboard screenshots
    ├── postman_collection.json         # Postman collection for APIs & webhook security
    ├── shopify-setup.md                # Metafield & Shopify Admin setup guide
    └── master-logs-api.md              # Master Logs API reference & event schema
```

---

## Prerequisites & Installation

- **Node.js**: v18.0.0 or later
- **MongoDB**: Local MongoDB instance (`mongodb://localhost:27017`) or MongoDB Atlas URI.
- **Shopify Development Store**: With a Dev Dashboard App configured.

```bash
cd part-2-backend
npm install
npm start
```

---

## Environment Configuration

Configure `part-2-backend/.env` using the template in `part-2-backend/.env.example`:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/shopify_master_logs
SHOPIFY_SHOP_DOMAIN=your-development-store.myshopify.com
SHOPIFY_CLIENT_ID=your_client_id_here
SHOPIFY_CLIENT_SECRET=your_client_secret_here
SHOPIFY_API_VERSION=2026-10
```

---

## Part 2: Product Management Endpoints & GraphQL Architecture

The backend implements GraphQL Admin API operations using API version **`2026-10`**.

### Required Scopes
- `read_products`, `write_products` — Product querying, creation, status, and pricing updates.
- `read_inventory`, `write_inventory` — Location queries and stock adjustments.

### GraphQL Operations Implemented
1. **`GET /api/products` (Product Query & Cursor Pagination)**:
   - Uses GraphQL query `products(first: $first, after: $after, query: $query)` to retrieve product nodes, variant sub-nodes, and prices.
   - Implements **Cursor-Based Pagination**: Accepts `first` (1–250, default: 10) and `after` (cursor string). Returns `pageInfo { hasNextPage, hasPreviousPage, endCursor, startCursor }`.
   - Supports status filtering via Shopify query syntax: `query: "status:ACTIVE"`, `query: "status:DRAFT"`, etc.
2. **`POST /api/products` (Product Creation & Variant Bulk Updates)**:
   - Executes `productCreate(input: $input)` to create the core product entity.
   - Modern Shopify GraphQL versions do not allow variant definitions inside `ProductInput`. The service immediately executes `productVariantsBulkUpdate(productId: $productId, variants: $variants)` to configure pricing and SKUs.
3. **`PUT /api/products/:id` (Decoupled Inventory Location Mutations)**:
   - **Why Inventory is Decoupled**: In Shopify's architecture, inventory levels belong to an `InventoryLevel` entity tied to a specific physical fulfillment `Location`, not directly to the `Product` or `ProductVariant`.
   - The service updates core product metadata via `productUpdate` and pricing via `productVariantsBulkUpdate`.
   - To update stock, it queries `locations(first: 1)` to resolve the active fulfillment `locationId`, extracts the variant's `inventoryItem.id`, and executes the location-aware mutation:
     ```graphql
     mutation inventorySetQuantities($input: InventorySetQuantitiesInput!) {
       inventorySetQuantities(input: $input) {
         inventoryAdjustmentGroup { reason }
         userErrors { field message }
       }
     }
     ```
4. **`POST /api/webhooks/products-update` (Secure Webhook Ingestion)**:
   - Receives product update webhooks from Shopify.
   - **Timing-Safe HMAC Verification**: Compares the `X-Shopify-Hmac-Sha256` header against an HMAC-SHA256 hash computed over `req.rawBody` using `crypto.timingSafeEqual`.
   - **Idempotency Guard**: Deduplicates events based on `X-Shopify-Webhook-Id` stored in the `webhookevents` collection. Duplicate deliveries return HTTP 200 without creating duplicate business records.

### Error Handling, Throttling & Rate Limits
- The GraphQL executor inspects `extensions.cost` to monitor query cost and available throttle budget.
- Detects HTTP 429 (`THROTTLED`) and executes exponential backoff with jitter (`Math.pow(2, attempt) * 500ms`) up to 3 retries.
- Sensitive access tokens, client secrets, and headers are stripped from error logs.

---

## Part 3: Centralized Master Logs System

### MasterLog Data Model (`part-2-backend/src/models/MasterLog.js`)

| Field | Type | Description |
| :--- | :--- | :--- |
| `storeDomain` | String (Indexed) | myshopify domain of the originating store |
| `eventCategory` | String (Enum, Indexed) | `product`, `collection`, `discount`, `theme`, `settings`, `other` |
| `action` | String (Enum, Indexed) | `created`, `updated`, `deleted` |
| `resourceId` | String (Indexed) | Shopify Global ID or numeric resource ID |
| `resourceTitle` | String | Title, name, or code of the affected entity |
| `actor` | String | Actor identity (e.g., Staff Name, App ID, or `"Unknown"`) |
| `source` | String (Enum) | `webhook`, `simulated`, `external` |
| `occurredAt` | Date (Indexed) | Event timestamp at source (UTC) |
| `receivedAt` | Date (Indexed) | Timestamp when server received the event (UTC) |
| `deliveryId` | String (Unique, Indexed) | Shopify delivery UUID for idempotency protection |
| `payload` | Object | Normalized summary payload of the event |

---

### Master Logs Retrieval Endpoints

#### 1. `GET /api/logs`
Returns paginated, filtered activity logs sorted with newest events first (`occurredAt: -1`).

- **Query Parameters**:
  - `page` *(optional, integer $\ge 1$, default: `1`)*: Current page number.
  - `limit` *(optional, integer `1–100`, default: `20`)*: Records per page.
  - `storeDomain` *(optional, string)*: Filter by specific store domain.
  - `eventCategory` *(optional, enum: `product`, `collection`, `discount`, `theme`, `settings`, `other`)*.
  - `action` *(optional, enum: `created`, `updated`, `deleted`)*.
  - `source` *(optional, enum: `webhook`, `simulated`, `external`)*.
  - `startDate` *(optional, ISO 8601 UTC date string)*: Filter events occurring on or after date.
  - `endDate` *(optional, ISO 8601 UTC date string)*: Filter events occurring on or before date.
  - `search` *(optional, string)*: Case-insensitive search across `resourceTitle` and `resourceId`.
- **Response Format (200 OK)**:
  ```json
  {
    "success": true,
    "logs": [
      {
        "_id": "67475f4d1e2b3c0012a45678",
        "storeDomain": "praveen-1kdgsjem.myshopify.com",
        "eventCategory": "product",
        "action": "updated",
        "resourceId": "gid://shopify/Product/15516728098929",
        "resourceTitle": "The Inventory Not Tracked Snowboard",
        "actor": "Unknown",
        "source": "webhook",
        "occurredAt": "2026-11-27T19:50:00.000Z",
        "receivedAt": "2026-11-27T19:50:02.120Z",
        "deliveryId": "d7a5b3c2-1234-5678-90ab-cdef12345678",
        "payload": {
          "id": 15516728098929,
          "title": "The Inventory Not Tracked Snowboard",
          "status": "ACTIVE"
        }
      }
    ],
    "pagination": {
      "currentPage": 1,
      "pageSize": 20,
      "totalRecords": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  }
  ```

#### 2. `GET /api/logs/:id`
Retrieves full normalized event details for a single MongoDB ObjectId.

- **URL Parameter**: `id` *(24-character hexadecimal MongoDB ObjectId)*
- **Response Codes**:
  - `200 OK`: Event details returned in `{ success: true, log: { ... } }`.
  - `400 Bad Request`: When `id` is not a valid 24-char hexadecimal ObjectId (`INVALID_ID`).
  - `404 Not Found`: When no event exists for that ID (`LOG_NOT_FOUND`).

---

### Event Ingestion Endpoint: `POST /api/webhooks/shopify`

Universal multi-topic ingestion endpoint for Centralized Master Logs. Supports `products/*`, `collections/*`, and `discounts/*` with HMAC verification and idempotency protection.

---

### Event Normalization & Honest Actor Attribution

- **No Fabricated Actors**: Standard Shopify webhooks do **not** identify staff members. Unless explicitly supplied by the source payload (`user_name` or `app_id`), the actor field is strictly recorded as **`"Unknown"`**.
- **Timestamps**: Stored strictly in **UTC** (`occurredAt`, `receivedAt`). The dashboard converts them to **IST (UTC+05:30)** at render time.

---

### Simulated Theme / Deployment Event Source

To fulfill the prototype requirement for tracking code changes and theme releases without deploying live external CI runners:
1. **Development-Only Endpoint (`POST /api/webhooks/simulate-deployment`)**:
   - Protected against production usage (`NODE_ENV === 'production'` guard).
   - Records normalized `MasterLog` documents with `eventCategory: 'theme'` and `source: 'simulated'`.
   - Never labels simulated events as authentic Shopify webhooks.
2. **CLI Simulation Utility**:
   Run the dedicated CLI tool to inject a deployment record directly:
   ```bash
   node part-2-backend/scripts/simulateDeployment.js --store praveen-1kdgsjem.myshopify.com --actor "dev:praveen" --desc "Deployed multipurpose-listing.liquid"
   ```
   *The generated deployment event appears immediately in the React Dashboard and is retrievable via `GET /api/logs?eventCategory=theme`.*

---

## Part 3: Operations Frontend Dashboard (React + Vite)

The frontend is a dedicated, production-grade operations dashboard built with React 18, Vite, and scoped modern CSS. It connects directly to the backend Master Logs retrieval APIs (`GET /api/logs` and `GET /api/logs/:id`).

### Features
1. **Live Summary Cards**:
   - Displays global counts for Total Events, Product Events, Collection Events, Discount Events, and Theme Deployments.
   - Derived directly from live server-side database counts (`limit=1` pagination metadata queries).
2. **Server-Side Filter Toolbar**:
   - **Search**: Case-insensitive search across `resourceTitle` and `resourceId`.
   - **Store Domain**: Filter by specific Shopify store domain.
   - **Category**: Filter by `product`, `collection`, `discount`, `theme`, `settings`, `other`.
   - **Action**: Filter by `created`, `updated`, `deleted`.
   - **Source**: Filter by `webhook`, `simulated`, `external`.
   - **Date Range**: Filter between `startDate` and `endDate` (UTC).
   - **Reset Filters**: One-click restoration of all defaults with automatic return to page 1.
3. **Activity Table with IST Timestamps**:
   - Displays resource title, GID, store domain, category badge, action badge, actor status, source, and timestamps formatted in **IST (Asia/Kolkata)** with relative time indicators.
   - Loading skeleton rows, empty search state with clear tips, and error states with retry buttons.
4. **Server-Side Pagination**:
   - Navigates through pages using backend metadata (`currentPage`, `pageSize`, `totalRecords`, `totalPages`, `hasNextPage`, `hasPreviousPage`).
   - Configurable page size (10, 20, 50, 100).
5. **Slide-Over Detail Drawer (GET /api/logs/:id)**:
   - Clicking any event row opens a slide-over panel fetching the full technical event record by MongoDB ID.
   - Displays normalized fields, source delivery ID, both IST and UTC audit timestamps, ingestion latency (ms), and the full raw source JSON payload with one-click clipboard copying.

### Frontend Setup & Running

1. **Navigate to the frontend directory**:
   ```bash
   cd part-3-frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment**:
   Create `part-3-frontend/.env` (or copy from `part-3-frontend/.env.example`):
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```

4. **Start Development Server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

5. **Build for Production**:
   ```bash
   npm run build
   ```

---

## Testing Guide & Automated Verification

### Automated Integration Tests
An automated test suite is provided in [`part-2-backend/tests/logApi.test.js`](part-2-backend/tests/logApi.test.js) covering pagination, filtering, search, date ranges, error cases, and single log retrieval.

To run:
```bash
node part-2-backend/tests/logApi.test.js
```
*Result: 37 automated test assertions passed.*

### Postman Collection
Import `reports/postman_collection.json` into Postman to run:
- **Product Endpoints (1–11)**: Full CRUD, cursor pagination, status filtering, and validation.
- **Master Logs Endpoints (1–8)**: Paginated lists, category/action/domain filters, date range, search, and single log lookup.
- **Webhook Security Tests (1–2)**: Validates rejection of unsigned and tampered webhooks.

---

## Known Limitations & Production Roadmap

### Prototype Scope & Limitations
1. **Webhook Public Delivery**:
   - Webhooks sent directly from Shopify servers require a publicly accessible HTTPS endpoint (e.g. via `ngrok http 5000`). In local environments, webhooks can be verified via signed requests or local test suites.
2. **Actor Attribution Constraints**:
   - Standard Shopify resource webhooks (`products/update`, `collections/update`) do not identify human staff members. In this implementation, actor identity is strictly recorded as **`Unknown`** rather than fabricated. Production enrichment requires querying Shopify Admin `events` connections or Plus Audit Log APIs.
3. **No Fabricated Before/After Diffs**:
   - Shopify webhooks transmit full resource snapshots rather than change deltas. The prototype stores and renders the authentic raw payload without fabricating synthetic diffs.
4. **Theme Code Deployments**:
   - Shopify does not emit automated webhooks for Git commits. The prototype incorporates a safe, development-only simulated deployment source (`source: 'simulated'`) to model CI/CD pipelines.
5. **Representative Event Subset**:
   - The prototype implements representative normalization for `products/*`, `collections/*`, `discounts/*`, and `theme/*`.

---

### Production Improvement Roadmap
- [ ] **Durable Asynchronous Queue**: Integrate Redis Streams, BullMQ, or Apache Kafka to buffer webhooks immediately (HTTP 200 in < 20ms) and decouple ingestion from persistence.
- [ ] **Dead-Letter Queue (DLQ)**: Route malformed or persistently failing payloads to a DLQ after 5 retries with exponential backoff.
- [ ] **Tenant-Level Authorization (RBAC)**: Enforce JWT store-level isolation so authenticated users can only query audit logs for stores they have permission to manage.
- [ ] **KMS Credential Encryption**: Store multi-store Shopify offline access tokens encrypted at rest via AWS KMS or HashiCorp Vault.
- [ ] **Data Retention Policies**: Implement MongoDB TTL indexes (e.g. 90-day / 365-day retention) and GDPR redaction worker handlers.
- [ ] **Real Git/CI Webhook Integration**: Connect GitHub / GitLab webhook receivers (`push` event on `main` branch) to capture authentic production theme deployments automatically.
