/**
 * Automated Test Suite for Master Logs Retrieval APIs
 * Verifies pagination, filtering by category/action/source, date range, search,
 * empty results, invalid parameters, and single event retrieval by ID.
 */
const mongoose = require('mongoose');
const app = require('../src/app');
const MasterLog = require('../src/models/MasterLog');
const config = require('../src/config/env');

let server;
let baseUrl;

// Sample test events for testing
const testLogs = [
  {
    storeDomain: 'praveen-1kdgsjem.myshopify.com',
    eventCategory: 'product',
    action: 'updated',
    resourceId: 'gid://shopify/Product/15516728098929',
    resourceTitle: 'The Inventory Not Tracked Snowboard',
    actor: 'Unknown',
    source: 'webhook',
    occurredAt: new Date('2026-11-20T10:00:00Z'),
    receivedAt: new Date('2026-11-20T10:00:02Z'),
    deliveryId: 'test-del-001',
    payload: { id: 1001, title: 'The Inventory Not Tracked Snowboard' },
  },
  {
    storeDomain: 'praveen-1kdgsjem.myshopify.com',
    eventCategory: 'collection',
    action: 'created',
    resourceId: 'gid://shopify/Collection/2002',
    resourceTitle: 'Arabica Body Care',
    actor: 'Unknown',
    source: 'webhook',
    occurredAt: new Date('2026-11-22T14:30:00Z'),
    receivedAt: new Date('2026-11-22T14:30:05Z'),
    deliveryId: 'test-del-002',
    payload: { id: 2002, title: 'Arabica Body Care' },
  },
  {
    storeDomain: 'store-us.myshopify.com',
    eventCategory: 'discount',
    action: 'updated',
    resourceId: 'gid://shopify/DiscountCodeNode/3003',
    resourceTitle: 'BLACKFRIDAY2026',
    actor: 'App ID: 582194',
    source: 'webhook',
    occurredAt: new Date('2026-11-25T08:00:00Z'),
    receivedAt: new Date('2026-11-25T08:00:01Z'),
    deliveryId: 'test-del-003',
    payload: { id: 3003, code: 'BLACKFRIDAY2026' },
  },
  {
    storeDomain: 'praveen-1kdgsjem.myshopify.com',
    eventCategory: 'product',
    action: 'created',
    resourceId: 'gid://shopify/Product/15516792488049',
    resourceTitle: 'mCaffeine Espresso Deep Face Mask',
    actor: 'Unknown',
    source: 'external',
    occurredAt: new Date('2026-11-27T19:50:00Z'),
    receivedAt: new Date('2026-11-27T19:50:02Z'),
    deliveryId: 'test-del-004',
    payload: { id: 4004, title: 'mCaffeine Espresso Deep Face Mask' },
  },
];

async function runTests() {
  console.log('=== RUNNING MASTER LOGS API AUTOMATED TEST SUITE ===\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`PASS: ${message}`);
      passed++;
    } else {
      console.error(`FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Connect DB and seed test records
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('[Test Setup] Connected to MongoDB.');

    // Clean test records if any exist
    await MasterLog.deleteMany({ deliveryId: { $in: ['test-del-001', 'test-del-002', 'test-del-003', 'test-del-004'] } });
    const createdDocs = await MasterLog.insertMany(testLogs);
    console.log(`[Test Setup] Seeded ${createdDocs.length} test records into MasterLog collection.\n`);

    // 2. Start temporary Express test server
    server = app.listen(5099);
    baseUrl = 'http://localhost:5099/api/logs';

    // TEST 1: Default list & pagination
    {
      const res = await fetch(`${baseUrl}?limit=2`);
      const json = await res.json();
      assert(res.status === 200, 'GET /api/logs returns HTTP 200');
      assert(json.success === true, 'Response contains success: true');
      assert(json.logs.length === 2, 'Limit=2 correctly restricts result count to 2');
      assert(json.pagination.pageSize === 2, 'Pagination metadata pageSize is 2');
      assert(json.pagination.hasNextPage === true, 'Pagination correctly indicates hasNextPage: true');
    }

    // TEST 2: Pagination Page 2 (Newest first ordering)
    {
      const res = await fetch(`${baseUrl}?limit=2&page=2`);
      const json = await res.json();
      assert(res.status === 200, 'GET /api/logs?page=2 returns HTTP 200');
      assert(json.pagination.currentPage === 2, 'Pagination indicates currentPage: 2');
      assert(json.pagination.hasPreviousPage === true, 'Pagination indicates hasPreviousPage: true');
    }

    // TEST 3: Filter by storeDomain
    {
      const res = await fetch(`${baseUrl}?storeDomain=store-us.myshopify.com`);
      const json = await res.json();
      assert(res.status === 200, 'Filtering by storeDomain returns HTTP 200');
      assert(json.logs.length === 1, 'Only records for store-us.myshopify.com are returned');
      assert(json.logs[0].storeDomain === 'store-us.myshopify.com', 'storeDomain matches filter');
    }

    // TEST 4: Filter by eventCategory
    {
      const res = await fetch(`${baseUrl}?eventCategory=collection`);
      const json = await res.json();
      assert(res.status === 200, 'Filtering by eventCategory returns HTTP 200');
      assert(json.logs.length === 1 && json.logs[0].eventCategory === 'collection', 'Only collection events returned');
    }

    // TEST 5: Filter by action & source
    {
      const res = await fetch(`${baseUrl}?action=created&source=external`);
      const json = await res.json();
      assert(res.status === 200, 'Filtering by action & source returns HTTP 200');
      assert(json.logs.length === 1, 'Correctly matched created + external log');
      assert(json.logs[0].resourceTitle === 'mCaffeine Espresso Deep Face Mask', 'Title matches target');
    }

    // TEST 6: Search query (resourceTitle regex)
    {
      const res = await fetch(`${baseUrl}?search=Snowboard`);
      const json = await res.json();
      assert(res.status === 200, 'Search by title keyword returns HTTP 200');
      assert(json.logs.some(l => l.resourceTitle.includes('Snowboard')), 'Search found matching title');
    }

    // TEST 7: Search query (resourceId regex)
    {
      const res = await fetch(`${baseUrl}?search=3003`);
      const json = await res.json();
      assert(res.status === 200, 'Search by resourceId returns HTTP 200');
      assert(json.logs.length === 1 && json.logs[0].resourceId.includes('3003'), 'Search found matching ID');
    }

    // TEST 8: Date Range filter (ISO 8601 UTC)
    {
      const res = await fetch(`${baseUrl}?startDate=2026-11-21T00:00:00Z&endDate=2026-11-26T00:00:00Z`);
      const json = await res.json();
      assert(res.status === 200, 'Date range filter returns HTTP 200');
      assert(json.logs.length === 2, 'Correctly returned 2 events within date window');
    }

    // TEST 9: Empty result set handling
    {
      const res = await fetch(`${baseUrl}?storeDomain=non-existent-store.myshopify.com`);
      const json = await res.json();
      assert(res.status === 200, 'Empty result set returns HTTP 200');
      assert(Array.isArray(json.logs) && json.logs.length === 0, 'logs is an empty array');
      assert(json.pagination.totalRecords === 0, 'totalRecords is 0');
      assert(json.pagination.totalPages === 0, 'totalPages is 0');
    }

    // TEST 10: Invalid filter parameter validation
    {
      const res = await fetch(`${baseUrl}?eventCategory=INVALID_CATEGORY`);
      const json = await res.json();
      assert(res.status === 400, 'Invalid category filter returns HTTP 400');
      assert(json.error.code === 'INVALID_FILTER', 'Returns INVALID_FILTER error code');
    }

    // TEST 11: Invalid pagination parameter validation
    {
      const res = await fetch(`${baseUrl}?limit=500`);
      const json = await res.json();
      assert(res.status === 400, 'Limit > 100 returns HTTP 400');
      assert(json.error.code === 'INVALID_PAGINATION', 'Returns INVALID_PAGINATION error code');
    }

    // TEST 12: GET /api/logs/:id (Valid ID)
    {
      const testDoc = createdDocs[0];
      const res = await fetch(`${baseUrl}/${testDoc._id}`);
      const json = await res.json();
      assert(res.status === 200, 'GET /api/logs/:id returns HTTP 200 for existing ID');
      assert(json.log._id === String(testDoc._id), 'Returned log ID matches requested ID');
      assert(json.log.actor === 'Unknown', 'Preserves honest Unknown actor attribution');
    }

    // TEST 13: GET /api/logs/:id (Invalid MongoDB ObjectId format)
    {
      const res = await fetch(`${baseUrl}/not-a-valid-object-id`);
      const json = await res.json();
      assert(res.status === 400, 'Invalid ObjectId format returns HTTP 400');
      assert(json.error.code === 'INVALID_ID', 'Returns INVALID_ID error code');
    }

    // TEST 14: GET /api/logs/:id (Non-existent ID)
    {
      const nonExistentId = new mongoose.Types.ObjectId();
      const res = await fetch(`${baseUrl}/${nonExistentId}`);
      const json = await res.json();
      assert(res.status === 404, 'Non-existent ID returns HTTP 404');
      assert(json.error.code === 'LOG_NOT_FOUND', 'Returns LOG_NOT_FOUND error code');
    }

    // Clean up test records
    await MasterLog.deleteMany({ deliveryId: { $in: ['test-del-001', 'test-del-002', 'test-del-003', 'test-del-004'] } });
    console.log('\n[Test Cleanup] Removed test records from database.');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    if (server) server.close();
    await mongoose.disconnect();
    console.log(`\n=== RESULTS: ${passed} PASSED, ${failed} FAILED ===\n`);
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
