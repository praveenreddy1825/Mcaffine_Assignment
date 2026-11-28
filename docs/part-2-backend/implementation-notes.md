# Part 2 — Backend & Shopify GraphQL API Implementation Notes

## 1. Source Code Location

All backend source files live in the [`backend/`](../../backend/) folder:

* **Shopify OAuth & Token Manager**: [`backend/src/services/shopifyAuth.js`](../../backend/src/services/shopifyAuth.js)
* **GraphQL Client & Inventory Logic**: [`backend/src/services/shopifyService.js`](../../backend/src/services/shopifyService.js)
* **Product Controllers**: [`backend/src/controllers/productController.js`](../../backend/src/controllers/productController.js)
* **Webhook Controller**: [`backend/src/controllers/webhookController.js`](../../backend/src/controllers/webhookController.js)
* **HMAC Verification Helper**: [`backend/src/utils/hmac.js`](../../backend/src/utils/hmac.js)
* **Routes**: [`backend/src/routes/productRoutes.js`](../../backend/src/routes/productRoutes.js), [`backend/src/routes/webhookRoutes.js`](../../backend/src/routes/webhookRoutes.js)
* **Environment Template**: [`backend/.env.example`](../../backend/.env.example)
* **Postman Test Collection**: [`docs/postman_collection.json`](../postman_collection.json)

---

## 2. API Version, Authentication & Scopes

* **Shopify Admin GraphQL API Version**: `2026-10`
* **Required Scopes**: `read_products`, `write_products`, `read_inventory`, `write_inventory`
* **Authentication Flow**: Uses Shopify's Client Credentials Grant in `shopifyAuth.js`, caches the active access token in memory, and refreshes it proactively 5 minutes before expiration.

---

## 3. Endpoints & Key Decisions

| Endpoint | Behavior |
| :--- | :--- |
| `GET /api/products` | Fetches products via GraphQL with cursor pagination (`first`, `after`, `pageInfo`) and status filtering (`ACTIVE`, `DRAFT`, `ARCHIVED`). |
| `POST /api/products` | Creates a product (`productCreate`) and configures variant pricing/SKUs (`productVariantsBulkUpdate`). |
| `PUT /api/products/:id` | Updates product details, variant pricing, and inventory quantities. |
| `POST /api/webhooks/products-update` | Verifies Shopify's `X-Shopify-Hmac-Sha256` signature against the unparsed raw buffer (`req.rawBody`), prevents duplicate deliveries via `deliveryId`, and logs the event. |

### Why Inventory Is Updated Separately from Products
In Shopify's GraphQL Admin API, a product variant does not hold inventory counts directly—it links to an `InventoryItem`, and physical stock belongs to an `InventoryLevel` at a specific store `Location`. Therefore, `PUT /api/products/:id` looks up the store's primary `locationId` and updates stock through the dedicated `inventorySetQuantities` mutation rather than passing stock fields inside `productUpdate`.

### Rate Limiting & Security
* **Throttling**: `shopifyService.js` inspects GraphQL cost metadata and retries `HTTP 429` / `THROTTLED` responses using exponential backoff.
* **HMAC Timing-Safe Check**: Express preserves `req.rawBody` before JSON parsing, and `hmac.js` validates signatures with `crypto.timingSafeEqual`.

---

## 4. How to Test

1. Copy `backend/.env.example` to `backend/.env` and add your development store credentials.
2. Start the backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. Import [`docs/postman_collection.json`](../postman_collection.json) into Postman and run the Product CRUD and Webhook HMAC requests.
