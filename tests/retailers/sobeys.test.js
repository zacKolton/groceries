import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';

const originalFetch = globalThis.fetch;
const location = { storeNumber: '4030', storeType: ['Sobeys'], locationName: 'Sobeys Unicity', address: { address1: '3635 Portage Ave', city: 'Winnipeg', province: 'MB', postalCode: 'R3K2G6' } };
const product = { articleNumber: '1286579', uom: 'EA', name: "Dempster's Whole Wheat Sandwich Bread 675 g", price: 4.29, priceQuantity: '1', storeId: '4030', promotions: [] };

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('Sobeys uses its own public search client and validates store context', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(options.headers.Referer, 'https://www.sobeys.com/');
    if (String(url).endsWith('/dxp_stores/4030')) {
      return Response.json(location);
    }
    const body = JSON.parse(options.body);
    assert.equal(body.filters, 'storeId:4030 AND isVisible:true AND isMassOffers:false');
    return Response.json({ hits: [product], nbPages: 1 });
  };
  const result = await runRetailer('getPrices', { retailer: 'sobeys', storeId: '4030', query: 'bread' });
  assert.equal(result[0].retailer, 'sobeys');
  assert.equal(result[0].productPrice, 4.29);
  assert.equal(result[0].productId, '1286579_EA');
  globalThis.fetch = async () => Response.json({ ...location, storeType: ['Safeway'] });
  await assert.rejects(runRetailer('getPrices', { retailer: 'sobeys', storeId: '4030', query: 'bread' }), { code: 'INVALID_PARAMETERS', retailer: 'sobeys' });
});

test('Sobeys product and store requests retain the Sobeys banner', async () => {
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/dxp_stores/4030')) {
      return Response.json(location);
    }
    if (String(url).endsWith('/dxp_stores/query')) {
      assert.equal(JSON.parse(options.body).filters, 'storeType:Sobeys');
      return Response.json({ hits: [location], nbPages: 1 });
    }
    assert.ok(String(url).endsWith('/dxp_product_en/1286579_EA_4030'));
    return Response.json(product);
  };
  const result = await runRetailer('getProduct', { retailer: 'sobeys', storeId: '4030', productId: '1286579_EA' });
  const stores = await runRetailer('getStores', { retailer: 'sobeys', city: 'Winnipeg' });
  assert.equal(result.retailer, 'sobeys');
  assert.equal(stores[0].storeId, '4030');
  assert.equal(stores[0].retailer, 'sobeys');
});
