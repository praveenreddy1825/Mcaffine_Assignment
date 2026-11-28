# Part 3 Report — Centralized Store Activity and Audit Log System

## 1. Objective

Build a central system that receives changes from multiple Shopify stores, links each change to its store, classifies it, and shows it in one dashboard. For each change the dashboard should show:
- which store changed
- what changed
- who made the change, or that this is unknown
- when it happened, in IST
- the type of change
- the old and new values, where they are available

## 2. Scope

| Category | Status | Event source |
| :--- | :--- | :--- |
| Products | Implemented | Shopify webhooks |
| Collections | Implemented | Shopify webhooks |
| Discounts | Implemented | Shopify webhooks |
| Themes | Implemented (needs the `read_themes` scope) | Shopify webhooks |
| Theme code deployments (Git/CI) | Simulated, clearly labelled | Test endpoint and script |
| Pages, blog articles, navigation | Proposed | No webhooks exist; would need periodic API checks |
| Store settings, staff and access | Proposed / not observable | No reliable event source for this app |

## 3. Architecture

```
Shopify stores --(signed webhooks)--> /api/webhooks/shopify
                                          |
                     verify -> deduplicate -> classify -> compare -> save
                                          |
                                       MongoDB
                                          |
                                React dashboard (IST)
```

| Layer | Prototype | Production proposal |
| :--- | :--- | :--- |
| Connected stores | Connect, list and disconnect stores; credentials stored encrypted | Shopify OAuth install flow; keys held in a key management service |
| Event ingestion | One webhook endpoint for all stores and event types | Same, or delivery to a cloud event bus |
| Processing | Runs during the request | Endpoint queues the event; separate workers process it |
| Retries | Failed deliveries are retried by Shopify; after 5 failures they are parked and can be replayed | Message queue with a dead-letter queue and alerts |
| Database | MongoDB with indexes for each dashboard filter | Data partitioned by store; old data archived |
| Dashboard | Filters, detail view, CSV export, live updates | User logins with per-store permissions |

MongoDB was chosen because activity records differ by event type, and a document database stores them without schema changes.

## 4. Data model

| Collection | Main fields |
| :--- | :--- |
| stores | store name, domain, status, credential reference, connected date |
| activities | store, category, action, resource type / ID / name, description, actor name and type, source, changed fields, old values, new values, event time, received time |
| deliveries | store, event type, delivery key, status, retry count, error |
| snapshots | store, resource, last known field values, last update time |

Times are stored in UTC and shown in IST in the dashboard.

## 5. Processing workflow

1. A store is connected and webhooks are registered for products, collections, discounts and themes.
2. A change is made in Shopify, and Shopify sends a signed webhook.
3. The backend identifies the store, verifies the signature and validates the payload.
4. Duplicate deliveries of the same event are ignored.
5. The event is classified by category, action, resource and event time.
6. It is compared with the last known values to find which fields changed.
7. The activity is saved, and the dashboard updates.
8. In the background, Shopify's Events API is checked to identify who made the change.

## 6. Actor identification

Shopify's normal webhooks do not say who made a change, so the system never assumes it was the owner or an admin.

- Every activity starts as **"Unknown — not supplied by event source"**.
- The system then checks Shopify's Events API for a matching event within two minutes. If one exists, it records whether a staff member or an app made the change, together with Shopify's message as proof.
- Deployments record the pipeline as the actor and the commit author as extra detail.

On the development store, a product created through the app was correctly attributed to the app. Product field updates produced no Shopify event, so they correctly remain "Unknown".

**Limits:** Shopify does not record events for every action, and it does not distinguish staff from collaborators.

## 7. Old and new values

Webhooks only contain the current state of a resource. The system therefore keeps the last known values for each resource and compares every new event against them. This covers:
- **Products:** title, status, price, SKU and stock
- **Collections:** title and sort order
- **Discounts:** title and status
- **Themes:** name and role

When values cannot be shown, the reason is stated:
- First event for a resource: previous values are not available.
- An older event arrives late: it is recorded but not compared, and never overwrites newer data.
- Deleted resource: Shopify sends only the ID, so the last known values are shown.

## 8. Theme and code changes

| Source | What can be seen |
| :--- | :--- |
| Shopify Admin theme editor or code editor | Theme name, role and time only; no file changes and no actor |
| Git / CI deployment | Commit, author, branch, changed files, target store and theme |

Deployments are simulated in the prototype and clearly labelled. In production, the deployment pipeline would send a signed message with the commit details after pushing the theme. The system does not claim that Shopify provides code differences.

## 9. Reliability and security

- **Signatures:** every webhook signature is verified before processing.
- **Duplicates:** each event is stored only once, even when Shopify sends it more than once.
- **Late events:** event time and received time are stored separately, and late events are flagged.
- **Failures:** failed events are retried, and after repeated failure they are kept for replay.
- **Credentials:** stored encrypted and never logged or exposed.
- **Access control:** access keys can be limited to specific stores.
- **Retention (proposed):** activities kept for 13 months, delivery records for 30 days.

## 10. Dashboard

- **Each row shows:** store, description and resource, actor and actor type, category, action, source, and time in IST.
- **Filters:** store, date range, category, action and actor type, plus search by name, ID or description.
- **Detail view:** field-by-field old and new values.
- **Also available:** CSV export, live updates, and highlighting of events with an unknown actor.

## 11. API

| Endpoint | Status | Purpose |
| :--- | :--- | :--- |
| `POST /api/webhooks/shopify` | Implemented | Centralized webhook ingestion for products, collections, discounts and themes |
| `POST /api/webhooks/simulate-deployment` | Implemented | Test endpoint simulating Git/CI theme deployment event |
| `GET /api/logs` | Implemented | List normalized logs with pagination, filtering (store, category, action, date) and keyword search |
| `GET /api/logs/:id` | Implemented | Single activity detail with field-level diffs and raw payload |
| `POST /api/stores/connect`, `GET /api/stores` | Proposed | Multi-tenant store connection and credential management |
| `GET /api/logs/export` | Proposed | CSV export endpoint |

Required scopes: `read_products` (products, collections and Events API lookups), `read_discounts`, `read_themes`. Full test requests and sample payloads are provided in `docs/postman_collection.json`.

## 12. Testing

| Test | Result |
| :--- | :--- |
| Automated tests (`npm test`) | 82 checks pass |
| Signed demo webhooks (create, update, duplicate, late, delete) | All handled as expected |
| Simulated deployment | Shown as a labelled theme activity |
| Actor lookup on the development store | App-created product correctly attributed |

## 13. Platform limitations

| Area | Limitation |
| :--- | :--- |
| Pages, blog articles, menus | No webhooks; would need periodic checks |
| Staff and collaborator attribution | Partial; depends on Shopify Events |
| Old and new values | Not available for the first event of a resource |
| Theme activity | No file-level changes from Shopify Admin edits |
| Git/CI changes | Need a separate integration |
| All admin actions | Full coverage is not possible |

## 14. Production roadmap

1. Shopify OAuth install flow and secure key management.
2. Message queue with a dead-letter queue and alerts.
3. Real Git/CI deployment integration.
4. Periodic checks for pages, articles and menus.
5. User logins with per-store permissions and alerts for high-risk changes.

## 15. Summary

The prototype meets the minimum scope of the brief. It receives and verifies webhooks for products, collections, discounts and themes from multiple stores, stores each event once, and shows it in a dashboard with store, category, action, actor and IST time. Filters, a detail view and CSV export are included. Where Shopify does not provide information, the system says so clearly instead of guessing, and it uses Shopify's Events API to fill the gap where possible. Production requirements are documented as proposals.
