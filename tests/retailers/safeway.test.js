import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';
import { normalize } from '../../src/retailers/safeway/normalize.js';

const originalFetch = globalThis.fetch;
const product = { articleNumber: '697406', uom: 'EA', name: 'Villaggio Artesano White Bread 540 g', price: 4.49, priceQuantity: '1', storeId: '4867', promotions: [] };
const location = { storeNumber: '4867', storeType: ['Safeway'], locationName: 'Safeway River Avenue', address: { address1: '499 River Avenue', city: 'Winnipeg', province: 'MB', postalCode: 'R3L0C9' } };

function getPromotion() {
  return {
    startDate: Math.floor(Date.now() / 1000) - 60, endDate: Math.floor(Date.now() / 1000) + 60,
    source: 'VKA0', loadToCardFlag: 'N',
    promotionReward: [{ rewardType: 4, isGroupOfferReward: false, membershipLevelText: 'NNNNNNNNNNNNNNNN', value1Value20: [{ value_1: '2.88' }] }],
    promotionCondition: [{ conditionType: 1, value1Value20: [{ value_1: '1.00' }] }],
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('search uses the requested Safeway store, paginates and deduplicates', async () => {
  let searchCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/dxp_stores/4867')) {
      return Response.json(location);
    }
    const body = JSON.parse(options.body);
    assert.equal(body.filters, 'storeId:4867 AND isVisible:true AND isMassOffers:false');
    assert.equal(body.query, 'bread');
    assert.equal(body.page, searchCalls);
    assert.equal(options.headers.Referer, 'https://www.safeway.ca/');
    searchCalls++;
    return Response.json({ hits: [product], nbPages: 2 });
  };
  const result = await runRetailer('getPrices', { retailer: 'safeway', storeId: '4867', query: 'bread', pageSize: 1, maxPages: 2 });
  assert.equal(searchCalls, 2);
  assert.equal(result.length, 1);
  assert.equal(result[0].productId, '697406_EA');
  assert.equal(result[0].productPrice, 4.49);
});

test('normalization handles public sales, member offers and ambiguous prices', () => {
  const promotion = getPromotion();
  const result = normalize({ ...product, promotions: [promotion] }, '4867', 'getPrices');
  assert.equal(result.productPrice, 2.88);
  assert.equal(result.referencePrice, 4.49);
  promotion.promotionReward[0].membershipLevelText = 'YYYYYYYYYYYYYYYY';
  assert.equal(normalize({ ...product, promotions: [promotion] }, '4867', 'getPrices').productPrice, 4.49);
  promotion.promotionReward[0].membershipLevelText = 'NNNNNNNNNNNNNNNN';
  promotion.promotionReward[0].value1Value20[0].value_1 = null;
  assert.equal(normalize({ ...product, promotions: [promotion] }, '4867', 'getPrices').productPrice, null);
  assert.equal(normalize({ ...product, uom: 'KG', priceQuantity: '1' }, '4867', 'getPrices').priceUnit, 'kg');
  assert.equal(normalize({ ...product, priceQuantity: '2' }, '4867', 'getPrices').productPrice, null);
  assert.throws(() => normalize(product, '4822', 'getPrices'), { code: 'UNEXPECTED_RESPONSE' });
});

test('product lookup checks both Safeway banner and requested product', async () => {
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/dxp_stores/4867')) {
      return Response.json(location);
    }
    assert.ok(String(url).endsWith('/dxp_product_en/697406_EA_4867'));
    return Response.json(product);
  };
  const result = await runRetailer('getProduct', { retailer: 'safeway', storeId: '4867', productId: '697406_EA' });
  assert.equal(result.productName, product.name);
  globalThis.fetch = async () => Response.json({ ...location, storeType: ['Sobeys'] });
  await assert.rejects(runRetailer('getPrices', { retailer: 'safeway', storeId: '4867', query: 'bread' }), { code: 'INVALID_PARAMETERS' });
});

test('store search filters the banner and exact city', async () => {
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.filters, 'storeType:Safeway');
    assert.equal(body.query, 'Winnipeg');
    return Response.json({ hits: [location, { ...location, storeNumber: '1', storeType: ['Sobeys'] }, { ...location, storeNumber: '2', address: { ...location.address, city: 'Brandon' } }], nbPages: 1 });
  };
  const result = await runRetailer('getStores', { retailer: 'safeway', city: 'Winnipeg' });
  assert.equal(result.length, 1);
  assert.equal(result[0].storeId, '4867');
});
