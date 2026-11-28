# Centralized Master Logs System Architecture

This document provides a comprehensive technical overview and architecture diagram for the **Part 3 Centralized Multi-Store Master Logs System**.

---

## 1. System Architecture Diagram

The diagram below separates the **Actual Implemented Flow** (solid pathways) from **Proposed Production Components** (dashed pathways), illustrating how multi-store events are ingested, secured, normalized, stored, and queried.

```mermaid
flowchart TD
    %% =========================================================================
    %% EVENT SOURCES
    %% =========================================================================
    subgraph EventSources["Event Sources (Multi-Store & CI/CD)"]
        StoreA["Shopify Store A (praveen-1kdgsjem.myshopify.com)"]
        StoreB["Shopify Store B (secondary-store.myshopify.com)"]
        GitCI["Git / CI/CD Deployment Source (Simulated / GitHub Actions)"]
    end

    %% =========================================================================
    %% INGESTION & SECURITY BOUNDARY
    %% =========================================================================
    subgraph IngestionGateway["Ingestion Gateway & Security Layer (Express.js)"]
        RawBodyPreserve["Raw Body Buffer Preservation (req.rawBody)"]
        HMACAuth["Timing-Safe HMAC-SHA256 Verification (crypto.timingSafeEqual)"]
        DevSimGuard["Dev-Only Simulation Guard (NODE_ENV Check)"]
    end

    StoreA -- "HTTPS Webhooks (products/*, collections/*, discounts/*)" --> RawBodyPreserve
    StoreB -- "HTTPS Webhooks (products/*, collections/*, discounts/*)" --> RawBodyPreserve
    GitCI -- "POST /api/webhooks/simulate-deployment or CLI Script" --> DevSimGuard

    RawBodyPreserve --> HMACAuth
    DevSimGuard --> Normalizer

    %% =========================================================================
    %% PROCESSING & NORMALIZATION
    %% =========================================================================
    subgraph Pipeline["Processing, Normalization & Idempotency"]
        HMACAuth -- "Valid Signature" --> IdempotencyGuard["Idempotency Filter (deliveryId Check)"]
        HMACAuth -- "Invalid Signature" --> Reject401["HTTP 401 Unauthorized (Audit Logged)"]
        IdempotencyGuard -- "Duplicate Event" --> AckDuplicate["HTTP 200 OK (Duplicate Ignored)"]
        IdempotencyGuard -- "New Event" --> Normalizer["Event Normalizer (eventNormalizer.js)"]
        Normalizer --> ConstructRecord["Construct MasterLog (UTC Timestamps, Honest Actor)"]
    end

    %% =========================================================================
    %% PROPOSED PRODUCTION BUFFER (SCALING EXTENSION)
    %% =========================================================================
    subgraph ProposedProduction["Proposed Production Extensions (High Throughput)"]
        QueueBuffer[/"Durable Event Queue (Redis Streams / BullMQ)"\]
        DLQueue[/"Dead-Letter Queue (DLQ for Poison Messages)"\]
        WorkerPool["Background Ingestion Worker Pool"]
    end

    ConstructRecord -. "In Production: Asynchronous Enqueue" .-> QueueBuffer
    QueueBuffer -.-> WorkerPool
    WorkerPool -. "Exhausted Retries" .-> DLQueue

    %% =========================================================================
    %% DATA PERSISTENCE LAYER
    %% =========================================================================
    subgraph PersistenceLayer["Multi-Store Persistence Layer (MongoDB)"]
        MongoStorage[("MasterLog Collection")]
        CompoundIndex1["Compound Index: { storeDomain: 1, occurredAt: -1 }"]
        CompoundIndex2["Compound Index: { eventCategory: 1, occurredAt: -1 }"]
        UniqueIndex["Unique Sparse Index: { deliveryId: 1 }"]
    end

    ConstructRecord -- "Direct Mongoose Insert (Implemented)" --> MongoStorage
    WorkerPool -. "Async Bulk Insert (Proposed)" .-> MongoStorage
    MongoStorage --- CompoundIndex1
    MongoStorage --- CompoundIndex2
    MongoStorage --- UniqueIndex

    %% =========================================================================
    %% RETRIEVAL & API LAYER
    %% =========================================================================
    subgraph RetrievalLayer["Retrieval APIs & Tenant Isolation (Express.js)"]
        AuthMiddleware["Tenant Isolation & Auth Middleware (Proposed RBAC)"]
        GetLogs["GET /api/logs (Pagination, Filters, Regex Search)"]
        GetLogById["GET /api/logs/:id (Single Event Lookup)"]
    end

    MongoStorage --> GetLogs
    MongoStorage --> GetLogById

    %% =========================================================================
    %% PRESENTATION LAYER (REACT DASHBOARD)
    %% =========================================================================
    subgraph PresentationLayer["Operations Dashboard (React + Vite)"]
        DashboardUI["Operations Dashboard (Port 3000)"]
        KPICards["Summary KPI Cards (True Server Totals via limit=1)"]
        ActivityTable["Activity Stream Table (IST Formatted Timestamps)"]
        SlideOver["Slide-Over Technical Detail Drawer (Raw JSON Snapshot)"]
    end

    GetLogs --> DashboardUI
    GetLogById --> SlideOver
    DashboardUI --> KPICards
    DashboardUI --> ActivityTable
    ActivityTable -- "Row Click" --> SlideOver

    %% Styling
    classDef implemented fill:#e0f2fe,stroke:#0284c7,stroke-width:2px;
    classDef proposed fill:#fef3c7,stroke:#d97706,stroke-width:2px,stroke-dasharray: 5 5;
    classDef alert fill:#fee2e2,stroke:#ef4444,stroke-width:2px;

    class StoreA,StoreB,GitCI,RawBodyPreserve,HMACAuth,DevSimGuard,Normalizer,ConstructRecord,IdempotencyGuard,MongoStorage,GetLogs,GetLogById,DashboardUI,KPICards,ActivityTable,SlideOver implemented;
    class QueueBuffer,DLQueue,WorkerPool,AuthMiddleware proposed;
    class Reject401 alert;
```

---

## 2. Key Architecture Principles

### A. Separation of Implemented vs. Proposed Production Architecture
- **Implemented Flow (Prototype)**:
  - Synchronous request processing via Express middleware.
  - Raw request buffer (`req.rawBody`) captured prior to JSON parsing for timing-safe HMAC-SHA256 verification.
  - In-process event normalization and direct persistence to MongoDB with unique sparse `deliveryId` index for deduplication.
  - REST query APIs with indexed cursor/offset pagination, regex search, and multi-parameter filtering.
  - React 18 single-page dashboard with client-side IST timezone formatting.
- **Proposed Production Extensions**:
  - **Durable Queue Buffer**: Decouples webhook receipt (returning HTTP 200 within 500ms to prevent Shopify webhook timeouts) from persistence via Redis/BullMQ or Apache Kafka.
  - **Dead-Letter Queue (DLQ)**: Captures malformed or poisoned payloads after 5 exponential backoff retries without blocking the queue.
  - **Tenant RBAC / Store-Level Isolation**: Authenticates operators and restricts queries based on user tenant privileges (e.g. `req.user.storeDomains`).

### B. Store-Level Separation and Multi-Store Tenancy
Every document in the `MasterLog` collection includes a required, indexed `storeDomain` attribute:
```javascript
{
  storeDomain: { type: String, required: true, index: true, lowercase: true }
}
```
- In the prototype, queries filter by `?storeDomain=...` using index `{ storeDomain: 1, occurredAt: -1 }`.
- In a production multi-tenant deployment, store-level authorization belongs in an **Express Authentication & Tenant Context Middleware** placed before `/api/logs`:
  1. Operator logs in via OAuth / SSO (e.g. Auth0, Okta, or Shopify App Bridge session token).
  2. Middleware decodes the operator's JWT and extracts authorized stores: `req.user.allowedStores = ['store-a.myshopify.com']`.
  3. The controller enforces `filter.storeDomain = { $in: req.user.allowedStores }`, preventing cross-store data leakage.

### C. UTC Storage & Client IST Localization
- **Storage**: All audit timestamps (`occurredAt`, `receivedAt`) are stored strictly in **UTC (ISO 8601)** in MongoDB. This eliminates ambiguity across geographically dispersed Shopify stores, webhooks originating from Shopify data centers, and CI/CD pipelines.
- **Display**: The React dashboard uses the native `Intl.DateTimeFormat` browser API with `timeZone: 'Asia/Kolkata'` to render exact IST times (`DD MMM YYYY, hh:mm:ss A IST`) alongside relative time indicators (*"3m ago"*) and ingestion latency metrics.
