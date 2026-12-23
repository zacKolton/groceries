import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';
import { normalize } from '../../src/retailers/safeway/normalize.js';

const originalFetch = globalThis.fetch;
const location = { storeNumber: '8955', storeType: ['FreshCo'], locationName: 'FreshCo Pembina & McGillivray', address: { address1: '1319 Pembina Highway', city: 'Winnipeg', province: 'MB', postalCode: 'R3T2B6' } };
const product = { articleNumber: '302876', uom: 'EA', name: "Dempster's Everything Bagels 6 Pack 450 g", price: 4.69, priceQuantity: '1', storeId: '8955', promotions: [] };

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('FreshCo uses its own search client and rejects another retailer’s store', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(options.headers.Referer, 'https://www.freshco.com/');
    if (String(url).endsWith('/dxp_stores/8955')) {
      return Response.json(location);
    }
    const body = JSON.parse(options.body);
    assert.equal(body.filters, 'storeId:8955 AND isVisible:true AND isMassOffers:false');
    return Response.json({ hits: [product], nbPages: 1 });
  };
  const result = await runRetailer('getPrices', { retailer: 'freshco', storeId: '8955', query: 'bagels' });
  assert.equal(result[0].retailer, 'freshco');
  assert.equal(result[0].store, '8955');
  assert.equal(result[0].productPrice, 4.69);
  assert.equal(result[0].productId, '302876_EA');
  globalThis.fetch = async () => Response.json({ ...location, storeType: ['Sobeys'] });
  await assert.rejects(runRetailer('getPrices', { retailer: 'freshco', storeId: '8955', query: 'bagels' }), { code: 'INVALID_PARAMETERS', retailer: 'freshco' });
});

test('FreshCo product and store requests retain the FreshCo banner', async () => {
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/dxp_stores/8955')) {
      return Response.json(location);
    }
    if (String(url).endsWith('/dxp_stores/query')) {
      assert.equal(JSON.parse(options.body).filters, 'storeType:FreshCo');
      return Response.json({ hits: [location], nbPages: 1 });
    }
    assert.ok(String(url).endsWith('/dxp_product_en/302876_EA_8955'));
    return Response.json(product);
  };
  const result = await runRetailer('getProduct', { retailer: 'freshco', storeId: '8955', productId: '302876_EA' });
  const stores = await runRetailer('getStores', { retailer: 'freshco', city: 'Winnipeg' });
  assert.equal(result.retailer, 'freshco');
  assert.equal(stores[0].storeId, '8955');
  assert.equal(stores[0].retailer, 'freshco');
});

test('FreshCo recognizes verified single-product group prices and rejects ambiguous groups', () => {
  const item = { articleNumber: '302876', baseUOM: 'EA' };
  const promotion = {
    startDate: Math.floor(Date.now() / 1000) - 60, endDate: Math.floor(Date.now() / 1000) + 60,
    source: 'VKA0', loadToCardFlag: 'N',
    promotionReward: [{ rewardType: 4, isGroupOfferReward: true, membershipLevelText: 'NNNNNNNNNNNNNNNN', value1Value20: [{ value_1: '3.49' }], items: [item] }],
    promotionCondition: [{ conditionType: 1, isGroupOfferCondition: true, value1Value20: [{ value_1: '1.00' }], items: [item] }],
  };
  const result = normalize({ ...product, promotions: [promotion] }, '8955', 'getPrices', 'freshco');
  assert.equal(result.productPrice, 3.49);
  assert.equal(result.referencePrice, 4.69);
  promotion.promotionCondition[0].items = [{ articleNumber: '999999', baseUOM: 'EA' }];
  assert.equal(normalize({ ...product, promotions: [promotion] }, '8955', 'getPrices', 'freshco').productPrice, null);
  promotion.promotionCondition[0].items = [item];
  promotion.promotionCondition[0].value1Value20[0].value_1 = '2.00';
  assert.equal(normalize({ ...product, promotions: [promotion] }, '8955', 'getPrices', 'freshco').productPrice, null);
});
