import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';

const originalFetch = globalThis.fetch;
const collectionProduct = {
  id: 1001, handle: 'honey-nut-cheerios', title: 'Honey Nut Cheerios 725 g', vendor: 'General Mills',
  variants: [{ id: 2001, price: '6.99', compare_at_price: '7.99', available: true, sku: 'GT1001' }],
};
const product = { ...collectionProduct, variants: [{ ...collectionProduct.variants[0], price: '5.99', compare_at_price: '6.99' }] };

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('Giant Tiger retrieves grocery pages without a search query', async () => {
  globalThis.fetch = async (url, options) => {
    const parsedUrl = new URL(url);
    assert.equal(parsedUrl.hostname, 'ngmhtyxt0t-dsn.algolia.net');
    assert.equal(options.headers.Referer, 'https://www.gianttiger.com/collections/grocery');
    const body = JSON.parse(options.body);
    assert.equal(body.query, '');
    assert.deepEqual(body.facetFilters, [['collections:grocery']]);
    return Response.json({ hits: [collectionProduct], nbPages: 1 });
  };
  const result = await runRetailer('getPrices', { retailer: 'giant-tiger', storeId: '00409', pageSize: 1, maxPages: 1 });
  assert.equal(result.length, 1);
  assert.equal(result[0].productId, 'honey-nut-cheerios');
  assert.equal(result[0].productPrice, 6.99);
  assert.equal(result[0].referencePrice, 7.99);
});

test('Giant Tiger searches grocery products and reads product handles', async () => {
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/products/honey-nut-cheerios.js')) {
      return Response.json(product);
    }
    const parsedUrl = new URL(url);
    assert.equal(parsedUrl.hostname, 'ngmhtyxt0t-dsn.algolia.net');
    assert.equal(options.headers['X-Algolia-Application-Id'], 'NGMHTYXT0T');
    const body = JSON.parse(options.body);
    assert.equal(body.query, 'cheerios');
    assert.deepEqual(body.facetFilters, [['collections:grocery']]);
    return Response.json({ hits: [{ ...collectionProduct, price: '6.99', compare_at_price: '7.99' }], nbPages: 1 });
  };
  const searchResult = await runRetailer('getPrices', { retailer: 'giant-tiger', storeId: '00409', query: 'cheerios' });
  assert.equal(searchResult.length, 1);
  assert.equal(searchResult[0].productId, 'honey-nut-cheerios');
  const productResult = await runRetailer('getProduct', { retailer: 'giant-tiger', storeId: '00409', productId: 'honey-nut-cheerios' });
  assert.equal(productResult.productPrice, 5.99);
});

test('Giant Tiger returns the official Winnipeg store directory', async () => {
  const result = await runRetailer('getStores', { retailer: 'giant-tiger', city: 'Winnipeg' });
  assert.equal(result.length, 7);
  assert.equal(result[0].storeId, '00424');
  assert.match(result[0].address, /2195 Pembina Highway/);
});
