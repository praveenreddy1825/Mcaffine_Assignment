# Part 3 — Centralized Master Logs System Implementation Notes

## 1. Source Code & Documentation Location

* **Backend Ingestion & Query APIs**:
  * Model: [`backend/src/models/MasterLog.js`](../../backend/src/models/MasterLog.js)
  * Event Normalizer: [`backend/src/services/eventNormalizer.js`](../../backend/src/services/eventNormalizer.js)
  * Webhook Ingestion: [`backend/src/controllers/webhookController.js`](../../backend/src/controllers/webhookController.js)
  * Log Query Controller: [`backend/src/controllers/logController.js`](../../backend/src/controllers/logController.js)
  * Deployment Simulator: [`backend/scripts/simulateDeployment.js`](../../backend/scripts/simulateDeployment.js) & [`backend/src/controllers/simulationController.js`](../../backend/src/controllers/simulationController.js)
  * Automated Tests: [`backend/tests/logApi.test.js`](../../backend/tests/logApi.test.js)
* **Frontend Dashboard (React 18 + Vite)**:
  * [`frontend/src/App.jsx`](../../frontend/src/App.jsx)
  * [`frontend/src/components/Header.jsx`](../../frontend/src/components/Header.jsx), [`SummaryCards.jsx`](../../frontend/src/components/SummaryCards.jsx), [`FilterToolbar.jsx`](../../frontend/src/components/FilterToolbar.jsx), [`LogsTable.jsx`](../../frontend/src/components/LogsTable.jsx), [`LogDetailModal.jsx`](../../frontend/src/components/LogDetailModal.jsx)
  * Timezone Formatter (UTC $\to$ IST): [`frontend/src/utils/dateFormatter.js`](../../frontend/src/utils/dateFormatter.js)
* **Architecture & API Docs**:
  * [System Architecture Diagram](../architecture.md)
  * [Architecture Walkthrough (7 Evaluation Q&As)](../part3-architecture-walkthrough.md)
  * [Master Logs API Reference](../master-logs-api.md)

---

## 2. How It Works

1. **Multi-Store Webhook Ingestion (`POST /api/webhooks/shopify`)**:
   * Verifies HMAC SHA-256 against the raw body buffer.
   * Deduplicates retries using Shopify's `X-Shopify-Webhook-Id` stored as a unique sparse `deliveryId` in MongoDB.
   * Normalizes `products/*`, `collections/*`, `discounts/*`, and `theme/*` events into a consistent schema (`storeDomain`, `eventCategory`, `action`, `resourceId`, `resourceTitle`, `actor`, `source`, `occurredAt`, `receivedAt`, `payload`).

2. **Honest Actor Attribution**:
   * Standard Shopify resource webhooks do not include the staff member's identity. Rather than guessing, the normalizer records `"Unknown"`. Production enrichment via Shopify's GraphQL `events` query or Plus Audit Log API is documented in [`part3-architecture-walkthrough.md`](../part3-architecture-walkthrough.md).

3. **CI/CD Theme Deployment Tracking**:
   * `backend/scripts/simulateDeployment.js` (and `POST /api/webhooks/simulate-deployment`) records simulated theme deployment events tagged with `source: 'simulated'` and `eventCategory: 'theme'`.

4. **Operations Dashboard (`frontend/`)**:
   * Styled in Shopify Polaris Green (`#002e25` / `#008060`).
   * Displays KPI summary cards, server-side filters (search, store domain, category, action, source, UTC date range), IST-formatted timestamps (`Asia/Kolkata`), and a slide-over raw JSON payload inspector.

---

## 3. How to Run & Verify

1. Start MongoDB locally on port `27017`.
2. Start the backend (`cd backend && npm run dev`) and frontend (`cd frontend && npm run dev`).
3. Insert a simulated deployment event:
   ```bash
   node backend/scripts/simulateDeployment.js
   ```
4. Open `http://localhost:3000` in your browser to inspect the event in the dashboard.
