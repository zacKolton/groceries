import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';

const originalFetch = globalThis.fetch;
const product = { articleNumber: '1416978', uom: 'KG', name: 'RTC Hot Honey Hotel Pork Chop', price: 19.99, priceQuantity: '1', storeId: '8253', promotions: [] };
const location = { storeNumber: '8253', storeType: ['IGA'], locationName: 'IGA Sobeys Capital inc. (Westmount)', address: { address1: '1500 rue Atwater', city: 'Westmount', province: 'QC', postalCode: 'H3Z1X5' } };

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('IGA retrieves a no-query catalog through its own Algolia app', async () => {
  let browseCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/dxp_stores/8253')) {
      return Response.json(location);
    }
    assert.equal(new URL(url).hostname, 'l0apusih50-dsn.algolia.net');
    assert.equal(options.headers.Referer, 'https://www.iga.ca/');
    assert.equal(options.headers.Origin, 'https://www.iga.ca');
    assert.equal(options.headers['X-Algolia-Application-Id'], 'L0APUSIH50');
    const body = JSON.parse(options.body);
    assert.equal(body.filters, 'storeId:8253 AND isVisible:true AND isMassOffers:false');
    assert.equal(body.hitsPerPage, 1);
    browseCalls++;
    return Response.json({ hits: [product] });
  };
  const result = await runRetailer('getPrices', { retailer: 'iga', storeId: '8253', pageSize: 1, maxPages: 1 });
  assert.equal(browseCalls, 1);
  assert.equal(result.length, 1);
  assert.equal(result[0].productId, '1416978_KG');
  assert.equal(result[0].productPrice, 19.99);
  assert.equal(result[0].retailer, 'iga');
});

test('IGA validates store-specific product lookup and city filtering', async () => {
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/dxp_stores/8253')) {
      return Response.json(location);
    }
    if (String(url).endsWith('/dxp_product_en/1416978_KG_8253')) {
      return Response.json(product);
    }
    const body = JSON.parse(options.body);
    assert.equal(body.query, 'Westmount');
    assert.equal(body.filters, 'storeType:IGA');
    return Response.json({ hits: [location], nbPages: 1 });
  };
  const productResult = await runRetailer('getProduct', { retailer: 'iga', storeId: '8253', productId: '1416978_KG' });
  assert.equal(productResult.productName, product.name);
  const storesResult = await runRetailer('getStores', { retailer: 'iga', city: 'Westmount' });
  assert.equal(storesResult.length, 1);
  assert.equal(storesResult[0].storeId, '8253');
});
