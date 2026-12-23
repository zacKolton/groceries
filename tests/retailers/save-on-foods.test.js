import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';

const originalFetch = globalThis.fetch;

function getProduct(productId = '00012345678901') {
  return {
    sku: productId,
    productId,
    name: 'Western Family 2% Milk 4 L',
    priceNumeric: 5.99,
    price: '$5.99',
    wasPriceNumeric: 6.99,
    wasPrice: '$6.99',
    unitOfPrice: { abbreviation: 'each' },
    categories: [{ categoryBreadcrumb: 'Grocery/Dairy & Eggs/Milk' }],
  };
}

function getHierarchy() {
  return {
    identifier: 'root',
    displayName: 'SF_CATEGORY_ROOT',
    children: [{
      identifier: '30372',
      displayName: 'Grocery',
      children: [
        { identifier: '30906', displayName: 'Dairy & Eggs', children: [] },
        { identifier: '31076', displayName: 'Health & Beauty', children: [] },
      ],
    }],
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('Save-On-Foods retrieves food departments without a search query', async () => {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    const parsedUrl = new URL(url);
    if (parsedUrl.pathname.endsWith('/categoryhierarchy')) {
      return Response.json(getHierarchy());
    }
    assert.match(parsedUrl.pathname, /\/stores\/4410\/categories\/30906\/search$/);
    assert.equal(parsedUrl.searchParams.get('q'), '');
    assert.equal(parsedUrl.searchParams.get('take'), '100');
    assert.equal(parsedUrl.searchParams.get('skip'), '0');
    return Response.json({ total: 1, count: 1, items: [getProduct()] });
  };
  const result = await runRetailer('getPrices', { retailer: 'save-on-foods', storeId: '4410' });
  assert.equal(calls.length, 2);
  assert.equal(result[0].productId, '00012345678901');
  assert.equal(result[0].productPrice, 5.99);
  assert.equal(result[0].referencePrice, 6.99);
  assert.equal(result[0].priceUnit, 'each');
  assert.equal(result[0].store, '4410');
});

test('Save-On-Foods gets a product and filters stores by city', async () => {
  globalThis.fetch = async (url) => {
    const parsedUrl = new URL(url);
    if (parsedUrl.pathname.endsWith('/products/00012345678901')) {
      return Response.json(getProduct());
    }
    assert.equal(parsedUrl.pathname, '/api/stores');
    return Response.json({ items: [
      { retailerStoreId: '4410', name: 'Northgate', city: 'Winnipeg', addressLine1: '1399 McPhillips Street', countyProvinceState: 'Manitoba', postCode: 'R2V 3C4' },
      { retailerStoreId: '6613', name: '9th & Jasper', city: 'Edmonton', addressLine1: '10180 109th Street', countyProvinceState: 'Alberta', postCode: 'T5J 5B4' },
    ] });
  };
  const product = await runRetailer('getProduct', { retailer: 'save-on-foods', storeId: '4410', productId: '00012345678901' });
  assert.equal(product.productName, 'Western Family 2% Milk 4 L');
  const stores = await runRetailer('getStores', { retailer: 'save-on-foods', city: 'winnipeg' });
  assert.deepEqual(stores.map((store) => store.storeId), ['4410']);
});

test('Save-On-Foods excludes non-food department products', async () => {
  globalThis.fetch = async (url) => {
    const parsedUrl = new URL(url);
    if (parsedUrl.pathname.endsWith('/categoryhierarchy')) {
      return Response.json(getHierarchy());
    }
    return Response.json({
      total: 2,
      count: 2,
      items: [getProduct(), { ...getProduct('00098765432109'), name: 'Shampoo', categories: [{ categoryBreadcrumb: 'Grocery/Health & Beauty/Shampoo' }] }],
    });
  };
  const result = await runRetailer('getPrices', { retailer: 'save-on-foods', storeId: '4410', query: 'milk' });
  assert.deepEqual(result.map((item) => item.productId), ['00012345678901']);
});
