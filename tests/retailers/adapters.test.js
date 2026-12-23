import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runRetailer } from '../../src/services/retailer-service.js';
import { normalize } from '../../src/retailers/food-fare/normalize.js';

const originalFetch = globalThis.fetch;
const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));
afterEach(() => { globalThis.fetch = originalFetch; });

test('PC Express passes banner, store, pagination and normalizes public prices', async () => {
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url: String(url), ...options };
    return Response.json(fixture('pc-search'));
  };
  const result = await runRetailer('getPrices', { retailer: 'no-frills', storeId: '7141', query: 'milk', pageSize: 2 });
  const body = JSON.parse(sent.body);
  assert.equal(sent.url, 'https://api.pcexpress.ca/pcx-bff/api/v1/products/search');
  assert.equal(sent.method, 'POST');
  assert.equal(sent.headers['Site-Banner'], 'nofrills');
  assert.equal(body.storeId, '7141');
  assert.equal(body.term, 'milk');
  assert.deepEqual(body.pagination, { from: 0, size: 2 });
  assert.equal(result.length, 3);
  assert.equal(result[0].productPrice, 6);
  assert.equal(result[0].store, '7141');
  assert.equal(result[0].storeAddress, null);
  assert.equal(result[1].productId, 'advertisement');
  assert.equal(result[1].productPrice, 2);
  assert.equal(result[2].productPrice, null);
});

test('PC Express looks up products and locations', async () => {
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    if (requestUrl.pathname.endsWith('pickup-locations')) {
      assert.equal(requestUrl.searchParams.get('bannerIds'), 'superstore');
      return Response.json(fixture('pc-stores'));
    }
    assert.equal(requestUrl.searchParams.get('storeId'), '1511');
    return Response.json(fixture('pc-product'));
  };
  const product = await runRetailer('getProduct', { retailer: 'superstore', storeId: '1511', productId: '20812144001_EA' });
  assert.equal(product.productPrice, 4.21);
  assert.equal(product.productId, '20812144001_EA');
  const stores = await runRetailer('getStores', { retailer: 'superstore', city: 'winnipeg' });
  assert.equal(stores.length, 1);
  assert.equal(stores[0].storeId, '1511');
});

test('PC Express uses zero-based page numbers for later search pages', async () => {
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    assert.deepEqual(body.pagination, { from: 2, size: 20 });
    return Response.json({ results: [{ code: 'example_EA', name: 'Example', prices: { price: { value: 3, quantity: 1, unit: 'ea' } } }], pagination: { totalResults: 60 } });
  };
  const result = await runRetailer('getPrices', { retailer: 'superstore', storeId: '1511', query: 'milk', page: 3, pageSize: 20 });
  assert.equal(result[0].productId, 'example_EA');
});

test('PC Express assembles logical pages larger than its 50-item request limit', async () => {
  const pages = [];
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    pages.push(body.pagination);
    const results = [];
    for (let index = 0; index < 50; index++) {
      const number = body.pagination.from * 50 + index;
      results.push({ code: `${number}_EA`, name: `Product ${number}`, prices: { price: { value: 3, quantity: 1, unit: 'ea' } } });
    }
    return Response.json({ results, pagination: { totalResults: 300 } });
  };
  const result = await runRetailer('getPrices', { retailer: 'superstore', storeId: '1511', query: 'milk', page: 2, pageSize: 75 });
  assert.deepEqual(pages, [{ from: 1, size: 50 }, { from: 2, size: 50 }]);
  assert.equal(result.length, 75);
  assert.equal(result[0].productId, '75_EA');
  assert.equal(result[74].productId, '149_EA');
});

test('Food Fare sends store and page and preserves missing optional values', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'https://shop.foodfare.com/s/1000-1053/api/b/');
    assert.deepEqual(JSON.parse(options.body), { q: 'eggs', ps: 5, pn: 1 });
    return Response.json(fixture('food-fare-search'));
  };
  const result = await runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: 'eggs', pageSize: 5 });
  assert.equal(result[0].productPrice, 2.99);
  assert.equal(result[1].productPrice, 2.5);
  assert.equal(result[1].priceUnit, 'each');
  assert.equal(result[1].offerQuantity, 2);
  assert.equal(result[1].offerPrice, 5);
  assert.equal(result[1].referencePrice, 2.99);
  assert.equal(result[1].storeAddress, null);
  assert.equal(result[2].productPrice, 2.62);
  assert.equal(result[2].priceUnit, 'kg');
  assert.equal(result[3].productPrice, null);
  assert.equal(result[4].productPrice, null);
});

test('Food Fare preserves division precision and rejects invalid dividers', () => {
  const item = { name: 'Item', actualPrice: 8, actualPriceDivider: 3, suggestedPrice: 2.99 };
  const result = normalize(item, '1000-1053');
  assert.equal(result.productPrice, 8 / 3);
  assert.equal(result.offerQuantity, 3);
  assert.equal(result.offerPrice, 8);
  assert.equal(normalize({ ...item, actualPriceDivider: 0 }, '1000-1053').productPrice, null);
  assert.equal(normalize({ ...item, actualPriceDivider: 1.5 }, '1000-1053').productPrice, null);
  assert.equal(normalize({ ...item, weightProfile: {} }, '1000-1053').priceUnit, null);
});

test('HTTP denial and malformed responses surface errors', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('', { status: 403 }); };
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: 'milk' }), { code: 'HTTP_FAILURE', status: 403 });
  assert.equal(calls, 1);
  globalThis.fetch = async () => Response.json({ code: 1 });
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: 'milk' }), { code: 'UNEXPECTED_RESPONSE' });
});

test('pagination advances and deduplicates records', async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    assert.equal(body.pn, calls);
    return Response.json({ code: 0, totalCount: 2, items: [{ id: 'same', name: 'Milk', actualPrice: 5, actualPriceDivider: 1 }] });
  };
  const result = await runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: 'milk', pageSize: 1, maxPages: 2 });
  assert.equal(calls, 2);
  assert.equal(result.length, 1);
});
