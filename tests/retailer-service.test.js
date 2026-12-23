import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRetailers, runRetailer } from '../src/services/retailer-service.js';

test('registry and service validate retailer operations and parameters', async () => {
  assert.deepEqual(getRetailers().map((retailer) => retailer.id), ['superstore', 'no-frills', 'wholesale-club', 'food-fare', 'safeway', 'sobeys', 'freshco', 'walmart', 'save-on-foods', 'iga', 'giant-tiger', 'costco']);
  await assert.rejects(runRetailer('getPrices', { retailer: 'missing' }), { code: 'UNKNOWN_RETAILER' });
  await assert.rejects(runRetailer('getProduct', { retailer: 'food-fare' }), { code: 'UNSUPPORTED_OPERATION' });
  await assert.rejects(runRetailer('getPrices', { retailer: 'superstore', query: 'milk' }), { code: 'MISSING_STORE_ID' });
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: null }), { code: 'INVALID_PARAMETERS' });
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: 1000, query: 'milk' }), { code: 'MISSING_STORE_ID' });
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: 'milk', page: 0 }), { code: 'INVALID_PARAMETERS' });
});
