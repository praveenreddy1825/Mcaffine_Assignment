# Centralized Master Logs API & Event Reference

API reference and event schema guide for the Centralized Multi-Store Master Logs system, covering query endpoints, webhook ingestion, and the simulated deployment event source.

---

## 1. Normalized Event Schema & Indexes

All audit events are stored in the MongoDB `masterlogs` collection using the following schema:

| Field Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `storeDomain` | `String` | Yes | Store identifier (e.g. `praveen-1kdgsjem.myshopify.com`). Normalized to lowercase. Indexed. |
| `eventCategory`| `String` | Yes | Enum: `'product'`, `'collection'`, `'discount'`, `'theme'`, `'settings'`, `'other'`. Indexed. |
| `action` | `String` | Yes | Enum: `'created'`, `'updated'`, `'deleted'`. Indexed. |
| `resourceId` | `String` | Yes | Global resource ID (e.g. `gid://shopify/Product/15516728098929` or `gid://shopify/Theme/191018106993`). Indexed. |
| `resourceTitle`| `String` | No | Human-readable title or label of the resource. |
| `actor` | `String` | No | Staff/app who initiated event. Set to `'Unknown'` when not provided by Shopify webhooks. |
| `source` | `String` | Yes | Enum: `'webhook'`, `'simulated'`, `'external'`. |
| `occurredAt` | `Date` | Yes | ISO 8601 UTC timestamp of when the event originated on Shopify or CI/CD. Indexed. |
| `receivedAt` | `Date` | Yes | ISO 8601 UTC timestamp when the event was ingested by our server. |
| `deliveryId` | `String` | No | Unique webhook/event ID (`X-Shopify-Webhook-Id`) used for deduplication. Unique Sparse Index. |
| `payload` | `Object` | No | Raw source payload snapshot or deployment metadata. |

### Database Indexes
1. `{ deliveryId: 1 }` (Unique, Sparse) — Enforces idempotency and prevents duplicate ingestion.
2. `{ storeDomain: 1, occurredAt: -1 }` — Optimizes multi-store chronological queries.
3. `{ eventCategory: 1, occurredAt: -1 }` — Optimizes category filtering.
4. `{ action: 1, occurredAt: -1 }` — Optimizes action filtering.
5. `{ source: 1, occurredAt: -1 }` — Optimizes source origin filtering.
6. `{ occurredAt: -1 }` — Default chronological sorting.

---

## 2. API Endpoints Reference

### A. `GET /api/logs`
Returns a paginated list of normalized audit events matching query filters, sorted newest first (`occurredAt: -1, _id: -1`).

#### Query Parameters
| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `page` | Integer | No | `1` | Page number ($\ge 1$). |
| `limit` | Integer | No | `20` | Items per page (min 1, max 100). |
| `storeDomain` | String | No | — | Filter by exact store domain (case-insensitive). |
| `eventCategory`| String | No | — | One of: `product`, `collection`, `discount`, `theme`, `settings`, `other`. |
| `action` | String | No | — | One of: `created`, `updated`, `deleted`. |
| `source` | String | No | — | One of: `webhook`, `simulated`, `external`. |
| `startDate` | ISO Date | No | — | Filter events where `occurredAt >= startDate`. |
| `endDate` | ISO Date | No | — | Filter events where `occurredAt <= endDate`. |
| `search` | String | No | — | Case-insensitive regex search matching `resourceTitle` or `resourceId`. |

#### Example Request
```http
GET /api/logs?page=1&limit=20&eventCategory=product&storeDomain=praveen-1kdgsjem.myshopify.com HTTP/1.1
Host: localhost:5000
Accept: application/json
```

#### Example Response (HTTP 200 OK)
```json
{
  "success": true,
  "logs": [
    {
      "_id": "67475f8a9e21b83a1b0284e1",
      "storeDomain": "praveen-1kdgsjem.myshopify.com",
      "eventCategory": "product",
      "action": "updated",
      "resourceId": "gid://shopify/Product/15516728098929",
      "resourceTitle": "The Inventory Not Tracked Snowboard",
      "actor": "Unknown",
      "source": "webhook",
      "occurredAt": "2026-11-20T10:00:00.000Z",
      "receivedAt": "2026-11-20T10:00:02.150Z",
      "deliveryId": "c5f891b0-a23e-4b6e-8d12-9c3f12a87b01",
      "payload": {
        "id": 15516728098929,
        "title": "The Inventory Not Tracked Snowboard",
        "vendor": "Snowboard Vendor",
        "product_type": "Snowboards",
        "status": "active"
      }
    }
  ],
  "pagination": {
    "currentPage": 1,
    "pageSize": 20,
    "totalRecords": 45,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

---

### B. `GET /api/logs/:id`
Retrieves a single master log document by its 24-character hexadecimal MongoDB ObjectId.

#### Path Parameter
- `id` (String, required): Valid MongoDB ObjectId.

#### Example Request
```http
GET /api/logs/67475f8a9e21b83a1b0284e1 HTTP/1.1
Host: localhost:5000
Accept: application/json
```

#### Example Response (HTTP 200 OK)
```json
{
  "success": true,
  "log": {
    "_id": "67475f8a9e21b83a1b0284e1",
    "storeDomain": "praveen-1kdgsjem.myshopify.com",
    "eventCategory": "product",
    "action": "updated",
    "resourceId": "gid://shopify/Product/15516728098929",
    "resourceTitle": "The Inventory Not Tracked Snowboard",
    "actor": "Unknown",
    "source": "webhook",
    "occurredAt": "2026-11-20T10:00:00.000Z",
    "receivedAt": "2026-11-20T10:00:02.150Z",
    "deliveryId": "c5f891b0-a23e-4b6e-8d12-9c3f12a87b01",
    "payload": {
      "id": 15516728098929,
      "title": "The Inventory Not Tracked Snowboard",
      "variants": [
        {
          "id": 48291048109823,
          "price": "785.00"
        }
      ]
    }
  }
}
```

#### Error Responses
- `400 Bad Request` (`INVALID_ID`): Provided `id` is not a valid 24-char hex MongoDB ObjectId.
- `404 Not Found` (`LOG_NOT_FOUND`): No log exists with the provided ID.

---

### C. `POST /api/webhooks/shopify`
Universal multi-topic Shopify webhook ingestion endpoint.

#### Headers Required
- `X-Shopify-Hmac-Sha256`: Base64 HMAC-SHA256 signature calculated over raw body using Client Secret.
- `X-Shopify-Topic`: Webhook topic (e.g. `products/update`, `collections/create`, `discounts/update`).
- `X-Shopify-Shop-Domain`: Store domain (e.g. `praveen-1kdgsjem.myshopify.com`).
- `X-Shopify-Webhook-Id`: Unique delivery UUID.

#### Supported Real Shopify Webhook Topics
- **API Version**: `2026-10`
- `products/create`, `products/update`, `products/delete`
- `collections/create`, `collections/update`, `collections/delete`
- `discounts/create`, `discounts/update`, `discounts/delete`

---

### D. `POST /api/webhooks/simulate-deployment` (Simulated Source)
Development-only endpoint for injecting simulated theme or CI/CD deployment events.

#### Security Guard
- Blocked in production (`NODE_ENV === 'production'`) unless `ALLOW_SIMULATION=true`.

#### Request Body
```json
{
  "storeDomain": "praveen-1kdgsjem.myshopify.com",
  "themeId": "191018106993",
  "themeName": "Production Theme (OS 2.0 - Multipurpose Listing Section)",
  "action": "updated",
  "actor": "github-actions[bot]",
  "commitHash": "c8cf29e",
  "branch": "main",
  "description": "Deployed multipurpose-listing.liquid, assets, and index.json template"
}
```

#### Response (HTTP 201 Created)
```json
{
  "success": true,
  "message": "Simulated theme deployment event recorded successfully.",
  "event": {
    "id": "674760a19e21b83a1b0284ff",
    "storeDomain": "praveen-1kdgsjem.myshopify.com",
    "eventCategory": "theme",
    "action": "updated",
    "resourceId": "gid://shopify/Theme/191018106993",
    "resourceTitle": "Production Theme (OS 2.0 - Multipurpose Listing Section)",
    "actor": "github-actions[bot]",
    "source": "simulated",
    "occurredAt": "2026-11-27T18:40:00.000Z",
    "deliveryId": "sim-deploy-1764268800000-a1b2c3d4"
  }
}
```

---

## 3. CLI Script: Simulated Deployment Generator

You can also trigger simulated deployment events directly from the command line without sending an HTTP request:

```bash
# Default simulated release
node part-2-backend/scripts/simulateDeployment.js

# Custom options
node part-2-backend/scripts/simulateDeployment.js --store praveen-1kdgsjem.myshopify.com --actor "dev:praveen" --desc "Hotfix multipurpose-listing.css"
```

---

## 4. Redacted Sample Payloads for Representative Events

### Product Update Event (`products/update`)
```json
{
  "id": 15516728098929,
  "title": "The Inventory Not Tracked Snowboard",
  "body_html": "<p>Premium all-mountain snowboard with arabica wax finish.</p>",
  "vendor": "Snowboard Vendor",
  "product_type": "Snowboards",
  "created_at": "2026-11-15T12:00:00+00:00",
  "updated_at": "2026-11-27T18:30:00+00:00",
  "status": "active",
  "variants": [
    {
      "id": 48291048109823,
      "product_id": 15516728098929,
      "title": "Default Title",
      "price": "785.00",
      "sku": "SNOW-001",
      "inventory_quantity": 42
    }
  ]
}
```

### Collection Update Event (`collections/update`)
```json
{
  "id": 89201928301,
  "title": "Arabica Body Care",
  "body_html": "<p>Exfoliating and hydrating caffeine skincare.</p>",
  "handle": "arabica-body-care",
  "updated_at": "2026-11-27T18:31:00+00:00",
  "published_at": "2026-11-20T08:00:00+00:00",
  "sort_order": "best-selling"
}
```

### Discount Code Update Event (`discounts/update`)
```json
{
  "id": 98120391209,
  "title": "BLACKFRIDAY2026",
  "code": "BLACKFRIDAY2026",
  "value_type": "percentage",
  "value": "-20.0",
  "starts_at": "2026-11-27T00:00:00+00:00",
  "ends_at": "2026-11-30T23:59:59+00:00",
  "status": "enabled"
}
```

### Simulated Theme Deployment Event (`theme/deployment`)
```json
{
  "themeId": "191018106993",
  "themeName": "Production Theme (OS 2.0 - Multipurpose Listing Section)",
  "commitHash": "c8cf29e",
  "branch": "main",
  "description": "Automated deployment of multipurpose-listing.liquid, assets, and index.json template",
  "filesChanged": [
    "sections/multipurpose-listing.liquid",
    "assets/multipurpose-listing.css",
    "assets/multipurpose-listing.js",
    "templates/index.json"
  ],
  "pipeline": "GitHub Actions / Shopify CLI Theme Push",
  "simulationNotice": "Simulated prototype deployment event. Not an authentic Shopify webhook."
}
```
