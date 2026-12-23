import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';

const originalFetch = globalThis.fetch;
const retailers = [{ id: 'superstore', banner: 'superstore', store: '1511' }, { id: 'no-frills', banner: 'nofrills', store: '7141' }, { id: 'wholesale-club', banner: 'wholesaleclub', store: '6703' }];

function item(productId) {
  return { code: productId, name: `Product ${productId}`, prices: { price: { value: 3, unit: 'ea', quantity: 1 } } };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

for (let retailerIndex = 0; retailerIndex < retailers.length; retailerIndex++) {
  const retailer = retailers[retailerIndex];
  test(`${retailer.id} collects sorted catalog pages without a query`, async () => {
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      assert.ok(String(url).endsWith('/products/search'));
      assert.equal(options.headers['Site-Banner'], retailer.banner);
      assert.equal(body.storeId, retailer.store);
      assert.equal(body.term, '');
      assert.deepEqual(body.sort, { name: 'asc' });
      assert.equal(body.pagination.from, calls);
      calls++;
      const results = [];
      const count = calls === 1 ? 50 : 1;
      for (let index = 0; index < count; index++) {
        results.push(item(`${(calls - 1) * 50 + index}_EA`));
      }
      return Response.json({ results, pagination: { totalResults: 51 }, sorts: [{ code: 'name-asc', selected: true }] });
    };
    const products = await runRetailer('getPrices', { retailer: retailer.id, storeId: retailer.store });
    assert.equal(products.length, 51);
    assert.equal(calls, 2);
    assert.equal(products[0].retailer, retailer.id);
    assert.equal(products[0].store, retailer.store);
    assert.equal(products[0].productPrice, 3);
  });
}

test('catalog uses the reverse pass when the first pass misses products', async () => {
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    const results = body.sort.name === 'asc' ? [item('1_EA'), item('1_EA')] : [item('2_EA')];
    return Response.json({ results, pagination: { totalResults: 2 }, sorts: [{ code: 'name-asc', selected: body.sort.name === 'asc' }] });
  };
  const products = await runRetailer('getPrices', { retailer: 'superstore', storeId: '1511' });
  assert.deepEqual(products.map((product) => product.productId), ['1_EA', '2_EA']);
});

test('catalog reports a shortfall instead of returning an incomplete catalog', async () => {
  globalThis.fetch = async () => Response.json({ results: [item('1_EA')], pagination: { totalResults: 2 } });
  await assert.rejects(runRetailer('getPrices', { retailer: 'superstore', storeId: '1511' }), { code: 'INCOMPLETE_CATALOG' });
});

test('catalog supports bounded slices without a query', async () => {
  globalThis.fetch = async () => Response.json({ results: [item('1_EA'), item('2_EA'), item('3_EA')], pagination: { totalResults: 3 } });
  const products = await runRetailer('getPrices', { retailer: 'no-frills', storeId: '7141', page: 2, pageSize: 1, maxPages: 1 });
  assert.equal(products.length, 1);
  assert.equal(products[0].productId, '2_EA');
});

test('catalog rejects an ignored ascending sort and an early empty page', async () => {
  globalThis.fetch = async () => Response.json({ results: [item('1_EA')], pagination: { totalResults: 1 }, sorts: [{ code: 'recommended', selected: true }] });
  await assert.rejects(runRetailer('getPrices', { retailer: 'superstore', storeId: '1511' }), { code: 'UNEXPECTED_RESPONSE' });
  globalThis.fetch = async () => Response.json({ results: [], pagination: { totalResults: 2 } });
  await assert.rejects(runRetailer('getPrices', { retailer: 'superstore', storeId: '1511' }), { code: 'UNEXPECTED_RESPONSE' });
});
