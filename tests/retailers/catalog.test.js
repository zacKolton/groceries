import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';

const originalFetch = globalThis.fetch;
const retailers = [
  { id: 'safeway', name: 'Safeway', storeId: '4867' },
  { id: 'sobeys', name: 'Sobeys', storeId: '4030' },
  { id: 'freshco', name: 'FreshCo', storeId: '8955' },
];

function getProduct(storeId, articleNumber) {
  return { articleNumber, uom: 'EA', name: `Product ${articleNumber}`, price: 3, priceQuantity: '1', storeId, promotions: [] };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

for (let index = 0; index < retailers.length; index++) {
  const retailer = retailers[index];
  test(`${retailer.name} browses the complete store catalog without a query`, async () => {
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      if (String(url).endsWith(`/dxp_stores/${retailer.storeId}`)) {
        return Response.json({ storeNumber: retailer.storeId, storeType: [retailer.name] });
      }
      assert.ok(String(url).endsWith('/dxp_product_en/browse'));
      const body = JSON.parse(options.body);
      calls++;
      if (calls === 1) {
        assert.equal(body.filters, `storeId:${retailer.storeId} AND isVisible:true AND isMassOffers:false`);
        assert.equal(body.hitsPerPage, 1000);
        return Response.json({ hits: [getProduct(retailer.storeId, '101')], cursor: 'next' });
      }
      assert.deepEqual(body, { cursor: 'next' });
      return Response.json({ hits: [getProduct(retailer.storeId, '101'), getProduct(retailer.storeId, '102')] });
    };
    const result = await runRetailer('getPrices', { retailer: retailer.id, storeId: retailer.storeId });
    assert.equal(calls, 2);
    assert.deepEqual(result.map((item) => item.productId), ['101_EA', '102_EA']);
    assert.ok(result.every((item) => item.retailer === retailer.id && item.store === retailer.storeId));
  });
}

test('catalog page and maxPages select a bounded cursor range', async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/dxp_stores/4867')) {
      return Response.json({ storeNumber: '4867', storeType: ['Safeway'] });
    }
    const body = JSON.parse(options.body);
    calls++;
    if (calls === 1) {
      assert.equal(body.hitsPerPage, 1);
      return Response.json({ hits: [getProduct('4867', '101')], cursor: 'first' });
    }
    assert.equal(body.cursor, 'first');
    return Response.json({ hits: [getProduct('4867', '102')], cursor: 'second' });
  };
  const result = await runRetailer('getPrices', { retailer: 'safeway', storeId: '4867', query: ' ', page: 2, pageSize: 1, maxPages: 1 });
  assert.equal(calls, 2);
  assert.equal(result[0].productId, '102_EA');
});

test('catalog rejects repeated cursors and invalid query types', async () => {
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/dxp_stores/4867')) {
      return Response.json({ storeNumber: '4867', storeType: ['Safeway'] });
    }
    return Response.json({ hits: [getProduct('4867', '101')], cursor: 'repeated' });
  };
  await assert.rejects(runRetailer('getPrices', { retailer: 'safeway', storeId: '4867' }), { code: 'UNEXPECTED_RESPONSE' });
  await assert.rejects(runRetailer('getPrices', { retailer: 'safeway', storeId: '4867', query: null }), { code: 'INVALID_PARAMETERS' });
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053', query: null }), { code: 'INVALID_PARAMETERS' });
});

test('Food Fare retrieves all pages without a query and retains the requested store', async () => {
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    calls++;
    assert.equal(String(url), 'https://shop.foodfare.com/s/1000-1053/api/b/');
    assert.equal(body.q, '');
    assert.equal(body.ps, 100);
    assert.equal(body.pn, calls);
    return Response.json({ code: 0, totalCount: 101, items: [{ id: `item-${calls}`, name: `Product ${calls}`, actualPrice: 3, actualPriceDivider: 1 }] });
  };
  const result = await runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053' });
  assert.equal(calls, 2);
  assert.deepEqual(result.map((item) => item.productId), ['item-1', 'item-2']);
  assert.ok(result.every((item) => item.store === '1000-1053' && item.retailer === 'food-fare'));
});

test('Food Fare rejects an empty catalog page before the previously reported end', async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      return Response.json({ code: 0, totalCount: 101, items: [{ id: 'item-1', name: 'Product 1', actualPrice: 3, actualPriceDivider: 1 }] });
    }
    return Response.json({ code: 0, totalCount: 0, items: [] });
  };
  await assert.rejects(runRetailer('getPrices', { retailer: 'food-fare', storeId: '1000-1053' }), { code: 'UNEXPECTED_RESPONSE' });
});
