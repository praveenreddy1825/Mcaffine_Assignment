# Part 2 Report — Backend Development, GraphQL and Shopify APIs

**Stack:** Node.js 20+, Express 5, MongoDB (for webhook records)
**Shopify Admin API:** GraphQL, version 2026-10

---

## 1. Objective

Build a Node.js backend that manages products in a Shopify development store through the Admin GraphQL API: list products with pagination and filtering, create products with variants and inventory, update products including prices, status and stock, and receive product-update webhooks securely without recording duplicates.

---

## 2. Project structure

```
part-2-backend/
  src/
    config/        environment loading and MongoDB connection
    controllers/   request handling and input validation
    routes/        URL definitions
    services/      Shopify authentication and all GraphQL calls
    models/        MongoDB model for recorded webhooks
    utils/         webhook signature check
    app.js         Express app setup
    server.js      starts the server
  .env.example     configuration template (placeholders only)
reports/postman_collection.json test requests
```

---

## 3. Authentication and configuration

- The backend uses a Shopify Dev Dashboard app installed on the development store.
- It obtains an access token with the **client credentials grant**. The token is kept in memory only and renewed automatically five minutes before it expires.
- Store domain, client ID, client secret and API version are read from environment variables. Nothing is hardcoded and the real `.env` file is not committed.
- Tokens and secrets are never written to the logs.

### Required scopes

| Scope | Used for |
| :--- | :--- |
| `read_products`, `write_products` | Reading, creating and updating products and variants |
| `read_inventory`, `write_inventory` | Turning on inventory tracking and changing stock levels |
| `read_locations` | Finding the location where stock is held |

---

## 4. Endpoints

| Endpoint | What it does |
| :--- | :--- |
| `GET /api/products` | Returns products with ID, title, description, status, vendor, type, tags and variants (price, compare-at price, SKU, stock). Supports `first` (page size, 1–250), `after` (cursor for the next page) and `status` (`ACTIVE`, `DRAFT`, `ARCHIVED`). |
| `POST /api/products` | Creates a product. Accepts title (required), description, vendor, product type, tags, status, price, compare-at price, SKU, starting stock and an optional location. |
| `PUT /api/products/:id` | Updates title, description, vendor, type, tags, status, price, compare-at price, SKU and stock quantity. |
| `POST /api/webhooks/products-update` | Receives Shopify's product-update notification, checks that it really comes from Shopify, validates it and records it once. |

### Response codes

| Code | When |
| :--- | :--- |
| 200 / 201 | Success |
| 400 | Invalid input (for example missing title, invalid status, unknown field, invalid product ID) |
| 401 | Webhook signature missing or wrong |
| 404 | Product not found |
| 422 | Shopify rejected the change (Shopify's error message is returned) |
| 429 / 502 / 503 | Shopify still rate-limiting after retries, or Shopify unavailable |

---

## 5. How inventory is handled

In Shopify, stock is not stored on the product or the variant. Each variant has an **inventory item**, and the actual quantity is stored per **location**. Changing a product field cannot change stock, so the backend uses Shopify's dedicated inventory operations:

1. Find the location — the one given in the request, or the store's primary location.
2. Read the variant's inventory item and its current quantity at that location.
3. If inventory tracking is off, turn it on.
4. If the item is not yet stocked at that location, activate it there.
5. Set the new "available" quantity. The current quantity is sent along with the new one, so if someone else changed the stock in the meantime, Shopify rejects the update instead of silently overwriting it.

---

## 6. API version decisions (2026-10)

These were confirmed against the live store before implementation:

| Decision | Reason |
| :--- | :--- |
| Products are created and updated with the `product:` argument | The older `input:` argument does not exist in 2026-10. The original code used it and failed; this was corrected. |
| Variant price, compare-at price and SKU are set after creation | In this version a product is created with one default variant, which is then updated with `productVariantsBulkUpdate`. |
| Inventory mutations send an idempotency key | Required by Shopify in this version for `inventorySetQuantities` and `inventoryActivate`; it also makes retries safe. |

---

## 7. GraphQL operations used

| Operation | Purpose |
| :--- | :--- |
| `products` query | Product list with pagination and status filter |
| `product` query | Load one product before updating it |
| `productCreate` mutation | Create a product |
| `productUpdate` mutation | Update product fields and status |
| `productVariantsBulkUpdate` mutation | Update variant price, compare-at price and SKU |
| `locations` query | Find the primary location |
| `inventoryItem` query | Read tracking status and current stock at a location |
| `inventoryItemUpdate` mutation | Turn on inventory tracking |
| `inventoryActivate` mutation | Stock an item at a location |
| `inventorySetQuantities` mutation | Set the available quantity |

All operations are in `part-2-backend/src/services/shopifyService.js`.

---

## 8. Error handling and reliability

- **Input validation:** every endpoint checks its input and returns a clear error code and message.
- **Rate limits:** if Shopify responds with HTTP 429 or a "throttled" GraphQL error, the backend waits and tries again. For throttling it calculates how long to wait from Shopify's own cost information.
- **Temporary failures:** network errors and Shopify server errors are retried up to four times with increasing delays. Requests time out after 20 seconds.
- **No retry when it would not help:** authentication errors and invalid requests are returned immediately.
- **Partial success:** if a product is created but a follow-up step (price or stock) fails, the API still returns the product with a list of warnings, because the product does exist in Shopify.

---

## 9. Webhook security and duplicate protection

- The raw request body is kept before it is parsed, because Shopify signs the exact bytes it sends.
- The backend calculates an HMAC-SHA256 of the raw body with the app's client secret and compares it with the `X-Shopify-Hmac-Sha256` header using a timing-safe comparison. Requests that don't match are rejected with 401.
- The payload is checked for a product ID and title.
- Each event is recorded with a unique key based on Shopify's event ID, protected by a unique database index. When Shopify sends the same event again, the backend replies 200 without creating a second record.
- If the database is unavailable, the endpoint replies 500 so that Shopify retries later instead of the event being lost.

---

## 10. Workflow

**Product request (create or update)**

```
Client (Postman / app)
   │  POST /api/products  or  PUT /api/products/:id
   ▼
Controller validates input ──invalid──▶ 400 with reason
   │ valid
   ▼
Service gets a valid access token (cached, renewed if needed)
   ▼
GraphQL: create / update product
   ▼
GraphQL: update variant price, compare-at price, SKU
   ▼
Inventory: find location → enable tracking → activate at location → set quantity
   ▼
Response with the updated product (and warnings if a follow-up step failed)

On 429 / throttling / network error at any step → wait and retry (up to 4 attempts)
```

**Product webhook**

```
Shopify ──POST /api/webhooks/products-update──▶ backend
   ▼
Signature check on raw body ──fail──▶ 401
   ▼
Payload check ──fail──▶ 400
   ▼
Save with unique event key ──already exists──▶ 200 (duplicate, nothing new saved)
   │                       ──database error──▶ 500 (Shopify will retry)
   ▼
200 OK
```

---

## 11. Testing

| Test | Result |
| :--- | :--- |
| Connection check (`npm run verify`) | Confirms the store, API version 2026-10 and granted scopes |
| List products against the development store | Pagination with cursor and status filter working |
| Create product (draft, price 299, compare-at 399, SKU, stock 5) | Created in Shopify; stock 5 |
| Update product (price 319, stock 11) | Values read back from Shopify match |
| Error cases | Invalid status → 400, empty title → 400, invalid ID → 400, unknown product → 404 |
| Webhook tests (automated) | Valid signature accepted, duplicate ignored, tampered signature rejected |
| Postman collection | Requests for all endpoints, error cases and signed webhooks |

---

## 12. Setup

```bash
cd backend
cp .env.example .env     # add store domain, client ID and client secret
npm install
npm run verify           # check connection and scopes
npm start                # http://localhost:5000
```

Import `reports/postman_collection.json` into Postman and set the `baseUrl`, `shopDomain` and `webhookSecret` variables.

---

## 13. Known limitations

- Updates apply to the product's first variant; adding extra variants or options is not implemented.
- Stock is changed at one location per request.
- Optional bonus items (bulk operations, bulk import, caching) were not implemented.
- To receive real webhooks from Shopify, the backend must be reachable on a public HTTPS address (for example through ngrok).

---

## 14. Summary

The backend meets the Part 2 requirements. All four required endpoints work against a real development store using the Admin GraphQL API version 2026-10. Inventory is handled the correct way for this version — through inventory items and locations, not product fields — and stock changes are protected against overwriting concurrent changes. Errors, rate limits and network failures are handled with clear responses and sensible retries. Webhooks are verified with Shopify's HMAC signature and recorded only once, and no credentials are stored in the code or logs. A Postman collection, an `.env.example` file and setup instructions are included.
