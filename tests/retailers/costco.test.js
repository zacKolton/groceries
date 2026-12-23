import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';
import { extractProductDetails, isFoodProduct, normalizeProduct } from '../../src/retailers/costco/normalize.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function getProduct(id, title, categories, price) {
  return {
    id,
    product: { id, title, categories },
    variantRollupValues: { 'inventory(894, price)': [price], originalPrice: [price + 1] },
  };
}

function getProductPage() {
  const details = {
    productData: {
      id: '100411882',
      uom: null,
      descriptions: [{ languageKey: 'en-CA', object: { shortDescription: 'Kirkland Signature Coffee, 1.36 kg' } }],
      childCatalogData: [{
        id: '15071',
        uom: 'KILOGRAM',
        descriptions: [{ languageKey: 'en-CA', object: { shortDescription: 'Kirkland Signature Coffee, 1.36 kg' } }],
      }],
    },
    priceInfo: { id: '15071', displayPrice: { onlinePrice: 34.99, deliveredPrice: 32.99 } },
    selectedChildItemNumber: '15071',
  };
  const flightData = JSON.stringify(`"productDetailsData":${JSON.stringify(details)}`);
  return `<script>self.__next_f.push([1,${flightData}])</script>`;
}

test('Costco retrieves food catalog pages without a search query', async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'https://gdx-api.costco.com/catalog/search/api/v1/search');
    assert.equal(options.headers.client_id, 'CABC');
    const body = JSON.parse(options.body);
    assert.equal(body.query, '');
    assert.equal(body.pageSize, 2);
    assert.equal(body.offset, 0);
    assert.equal(body.warehouseId, '894');
    assert.deepEqual(body.pageCategories, ['grocery-household']);
    assert.deepEqual(body.filterBy, ['attributes.category_uri: ANY("grocery-household")']);
    return Response.json({ searchResult: {
      totalSize: 2,
      results: [
        getProduct('100411882', 'Kirkland Signature Coffee', ['Grocery & Household', 'Grocery & Household > Water & Beverages'], 34.99),
        getProduct('100411883', 'Paper Towels', ['Grocery & Household', 'Grocery & Household > Household Products'], 24.99),
      ],
    } });
  };
  const result = await runRetailer('getPrices', { retailer: 'costco', storeId: '153', pageSize: 2, maxPages: 1 });
  assert.deepEqual(result.map((item) => item.productId), ['100411882']);
  assert.equal(result[0].productPrice, 34.99);
  assert.equal(result[0].referencePrice, 35.99);
  assert.equal(result[0].store, '153');
});

test('Costco product pages expose the selected child price', async () => {
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://www.costco.ca/p/-/item/100411882?langId=-24');
    return new Response(getProductPage(), { headers: { 'Content-Type': 'text/html' } });
  };
  const result = await runRetailer('getProduct', { retailer: 'costco', storeId: '549', productId: '100411882' });
  assert.equal(result.productName, 'Kirkland Signature Coffee, 1.36 kg');
  assert.equal(result.productPrice, 32.99);
  assert.equal(result.referencePrice, 34.99);
  assert.equal(result.priceUnit, 'kg');
});

test('Costco identifies grocery paths and returns Winnipeg warehouses', async () => {
  assert.equal(isFoodProduct({ product: { categories: ['Grocery & Household', 'Grocery & Household > Pantry & Dry Goods'] } }), true);
  assert.equal(isFoodProduct({ product: { categories: ['Grocery & Household', 'Grocery & Household > Household Products'] } }), false);
  const details = extractProductDetails(getProductPage());
  assert.equal(details.productData.id, '100411882');
  const result = await runRetailer('getStores', { retailer: 'costco', city: 'Winnipeg' });
  assert.deepEqual(result.map((item) => item.storeId), ['153', '549', '1768']);
});
