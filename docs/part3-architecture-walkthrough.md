# Part 3: Architecture Walkthrough & System Design

This document answers the core architecture questions for the **Centralized Multi-Store Master Logs System**, providing an evaluation-grade breakdown of multi-store onboarding, security, event ordering, actor attribution, CI/CD code deployments, scaling, and data privacy.

---

## 1. Multi-Store Onboarding, Authentication & Disconnection

### A. Store Onboarding & OAuth Flow
To support multi-store enterprise monitoring:
1. **Merchant Authorization**:
   - The merchant initiates connection via the Centralized Admin Dashboard by submitting their `myshopify.com` domain.
   - The app redirects the merchant to the Shopify Authorization URL requesting required scopes (`read_products`, `read_orders`, `read_themes`, `read_discounts`):
     ```
     https://{shop}.myshopify.com/admin/oauth/authorize?client_id={CLIENT_ID}&scope={SCOPES}&redirect_uri={CALLBACK_URL}&state={NONCE}
     ```
2. **Token Exchange & Encryption**:
   - Shopify calls back with an authorization code and HMAC parameter.
   - The backend validates the HMAC, exchanges the code for a permanent offline access token via `POST https://{shop}.myshopify.com/admin/oauth/access_token`.
   - The access token is encrypted at rest using AES-256-GCM (managed via AWS KMS / HashiCorp Vault) and stored in a `Stores` collection along with the store's primary currency, timezone, and installation timestamp.
3. **Automated Webhook Subscription Registration**:
   - Upon successful token persistence, the onboarding service executes GraphQL mutations (`webhookSubscriptionCreate`) to register required topics (`products/create`, `products/update`, `products/delete`, `collections/create`, `collections/update`, `collections/delete`, `discounts/create`, `discounts/update`, `discounts/delete`) pointing to our ingestion endpoint `https://api.masterlogs.io/api/webhooks/shopify`.

### B. Store Disconnection & App Uninstallation
1. **Shopify Lifecycle Webhook**:
   - The app subscribes to the mandatory `app/uninstalled` webhook.
   - When Shopify delivers `app/uninstalled`, the backend marks the store record as `status: 'disconnected'` and invalidates cached access tokens.
2. **Data Retention & Webhook Deletion**:
   - Active webhook subscriptions are automatically removed by Shopify when an app is uninstalled.
   - Existing historical `MasterLog` records are retained in accordance with the enterprise data retention agreement (e.g. 90-day grace period) before scheduled redaction/deletion.

---

## 2. Webhook Authenticity, Validation, Deduplication & Retries

### A. Authenticity & Cryptographic Verification
- **Raw Request Body Preservation**:
  Shopify calculates HMAC-SHA256 signatures over the exact, unparsed UTF-8 raw HTTP request body. In Express, standard JSON parsers mutate spacing or key order. The app captures the raw buffer via `express.json({ verify: (req, res, buf) => { req.rawBody = buf; } })`.
- **Timing-Safe Comparison**:
  To protect against timing side-channel attacks, the signature is verified using `crypto.timingSafeEqual`:
  ```javascript
  const calculated = crypto.createHmac('sha256', secret).update(rawBody).digest();
  const provided = Buffer.from(hmacHeader, 'base64');
  return calculated.length === provided.length && crypto.timingSafeEqual(calculated, provided);
  ```

### B. Deduplication & Idempotency
- **Shopify Delivery IDs**:
  Shopify guarantees *at-least-once* delivery. Network fluctuations often result in duplicate webhook deliveries. Shopify transmits a unique webhook event identifier via `X-Shopify-Webhook-Id` (or `X-Shopify-Delivery-Id`).
- **Database Unique Constraint**:
  The `MasterLog` collection enforces a unique, sparse index on `deliveryId`:
  ```javascript
  MasterLogSchema.index({ deliveryId: 1 }, { unique: true, sparse: true });
  ```
  If a duplicate event arrives, MongoDB rejects the insert with `E11000 duplicate key error`. The controller catches this, logs a duplicate notice, and immediately returns `HTTP 200 OK` to acknowledge receipt so Shopify halts retries.

### C. Retries & Webhook Backoff
- Shopify retries failed webhooks 19 times over 48 hours with exponential backoff if our server returns 5xx or times out (> 5000ms).
- If an endpoint fails repeatedly, Shopify automatically suspends the webhook subscription.
- Therefore, our ingestion endpoint immediately acknowledges with `HTTP 200 OK` upon signature validation and offloads processing asynchronously in production.

---

## 3. Delayed and Out-of-Order Events

### The Distributed Systems Challenge
In distributed systems, an event that occurred at `10:00:00 UTC` (e.g., Product Update A: price changed to $10) might be delayed across the public internet and delivered *after* an event that occurred at `10:00:05 UTC` (e.g., Product Update B: price changed to $12).

### Mitigation Strategy in Master Logs
1. **Audit Stream vs. Current State**:
   - The Centralized Master Logs system is an **append-only audit trail**, not a state replica. Every event that occurred is captured as a distinct historical entry with its original source timestamp (`occurredAt`).
   - The query API sorts strictly by `occurredAt: -1, _id: -1`, meaning delayed events are positioned in their authentic chronological order in the activity stream regardless of arrival order (`receivedAt`).
2. **Sequence Guard for Current State (Proposed Production)**:
   - For components maintaining materialized views or cache of current resource state, an update is discarded or flagged if its `occurredAt` (or Shopify `updated_at`) is older than the `lastUpdatedAt` currently stored for that resource.

---

## 4. Actor Attribution: Why "Unknown" & Richer Supplementation

### A. Why Standard Webhooks Lack Staff Identity
- Standard Shopify resource webhooks (`products/update`, `collections/update`, `discounts/update`) deliver a snapshot representation of the resource data model.
- **Shopify API Constraint**: The resource model in Shopify does not contain a `user_id` or `staff_member` field. Therefore, webhook payloads transmitted by Shopify omit the identity of the staff member who triggered the action.
- **Honest Attribution**: Fabricating an actor identity (e.g. guessing "Admin User") violates enterprise audit compliance. The system explicitly records actor as **`"Unknown"`** whenever not provided by the payload.

### B. How Richer Shopify APIs Supplement Attribution
In an enterprise deployment, actor attribution can be enriched through:
1. **Shopify Admin GraphQL `events` Connection**:
   - Querying `Product.events` or `Shop.events`:
     ```graphql
     query getProductEvents($id: ID!) {
       product(id: $id) {
         events(first: 5, sortKey: CREATED_AT, reverse: true) {
           edges {
             node {
               action
               createdAt
               message
               author {
                 name
               }
             }
           }
         }
       }
     }
     ```
   - When an `events` record matches the timestamp of the webhook within a 2-second window, the background pipeline backfills `actor = event.author.name`.
2. **Shopify Plus Audit Log API**:
   - For Shopify Plus merchants, the Organization Audit Log API (`/admin/api/2026-10/audit_logs.json`) delivers comprehensive user attribution including staff user IDs, email addresses, and IP addresses.

---

## 5. Git/CI Theme Code Changes vs. Shopify Admin Theme Edits

| Dimension | Git / CI/CD Deployment | Shopify Admin Theme Editor / Code Editor |
| :--- | :--- | :--- |
| **Origin & Mechanism** | GitHub Actions / GitLab CI executing `shopify theme push` via CLI. | Merchant or developer editing Liquid/CSS directly in browser theme editor. |
| **Commit Tracing** | Tied to a discrete Git commit SHA, branch, and pull request. | No Git commit; changes stored as asset revisions in Shopify's internal asset store. |
| **Blast Radius** | Deploys entire structured theme packages across files and templates. | Often granular, uncommitted edits to individual files (`settings_data.json`, `index.json`). |
| **Event Detection** | Emitted directly by CI/CD pipeline via deployment webhook / CLI script. | Detected via Shopify `themes/update` or periodic Asset API polling. |
| **Actor Attribution** | High: Known CI actor (e.g. `github-actions[bot]`, `deploy-user`). | Moderate/Low: Admin theme editor webhooks omit staff user IDs. |

### Prototype Implementation
The prototype provides a clearly labelled simulated deployment source:
- Source is explicitly recorded as **`simulated`** (never disguised as a real webhook).
- Payload captures commit hash, branch, deployment description, and affected files (`multipurpose-listing.liquid`, `multipurpose-listing.css`, `index.json`).

---

## 6. Scaling Ingestion and Querying for High Throughput

### A. Ingestion Scaling (High Volume)
1. **Asynchronous Decoupled Ingestion**:
   - Instead of writing directly to MongoDB in the HTTP request turn, the Express ingestion handler immediately pushes the validated payload to an in-memory or Redis stream (e.g. **Redis Streams / BullMQ** or **Apache Kafka**).
   - Returns `HTTP 200 OK` in < 20ms to eliminate Shopify webhook timeout risks.
2. **Batch Processing Workers**:
   - Dedicated Node.js worker processes consume from the queue in batches of 50–100 events, normalizing and executing `MasterLog.insertMany([...], { ordered: false })`.

### B. Query & Database Scaling
1. **Compound Indexes**:
   - Queries always leverage compound indexes:
     - `{ storeDomain: 1, occurredAt: -1 }`
     - `{ eventCategory: 1, occurredAt: -1 }`
     - `{ action: 1, occurredAt: -1 }`
2. **MongoDB Horizontal Sharding**:
   - Shard key: `{ storeDomain: 1, _id: 1 }`.
   - Ensures all queries for a given store are co-located on a specific shard partition, eliminating scatter-gather queries across clusters.
3. **Read Replicas**:
   - The React dashboard queries dedicated MongoDB Secondary Read Replicas (`readPreference: 'secondaryPreferred'`), ensuring dashboard analytics do not contend with real-time webhook ingestion locks.

---

## 7. Data Retention, Privacy, Credential Security & Multi-Tenancy

### A. Credential Security & Secret Isolation
- Store access tokens and webhook secrets are stored separately from operational log data.
- Credentials must be encrypted at rest using AES-256-GCM. Decryption keys are managed via a dedicated Key Management Service (KMS).
- Access tokens are never logged to console or persisted in event payloads.

### B. GDPR / Privacy Compliance & Customer Redaction
- Under GDPR and Shopify App Store requirements, apps must comply with mandatory privacy webhooks:
  - `customers/data_request`: Export all data associated with a customer.
  - `customers/redact`: Delete or anonymize customer personal data.
  - `shop/redact`: Delete all store logs 48 hours after app uninstallation.
- Our event normalizer strips out sensitive customer PII (passwords, credit card tokens, full billing addresses) before persisting into `MasterLog.payload`.

### C. Data Retention Policies (TTL Indexes)
- Enterprise audit trails typically require a 90-day, 180-day, or 1-year retention window.
- MongoDB Time-to-Live (TTL) indexes can be configured to automatically purge records past their legal retention window:
  ```javascript
  MasterLogSchema.index({ occurredAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // 90 days
  ```

### D. Tenant-Level Access Control (RBAC)
- Multi-store isolation is enforced at the API boundary:
  - Every API request must carry a verified JWT containing the operator's authorized store domains (`user.accessibleStores`).
  - The API query builder injects `filter.storeDomain = { $in: user.accessibleStores }`.
  - A user from Store A cannot query or view event records belonging to Store B.
