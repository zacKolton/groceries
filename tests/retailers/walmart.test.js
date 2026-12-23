import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runRetailer } from '../../src/services/retailer-service.js';
import { normalize } from '../../src/retailers/walmart/normalize.js';

const originalFetch = globalThis.fetch;

function getProduct(productId, name = 'Natrel 2% Milk 4 L') {
  return {
    usItemId: productId,
    name,
    salesUnitType: 'EACH',
    category: { path: [{ name: 'Root' }, { name: 'Grocery' }, { name: 'Dairy & Eggs' }, { name: 'Milk' }] },
    priceInfo: { linePrice: '$5.98', wasPrice: '$7.08', unitPrice: '15.0 ¢/100ml' },
    price: 5.98,
  };
}

function getHtml(items, storeId = '3116', totalCount = items.length, maxPage = 1) {
  return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: {
      pageProps: {
        initialData: {
          pageMetadata: { location: { storeId } },
          searchResult: {
            aggregatedCount: totalCount,
            paginationV2: { maxPage, pageProperties: { ps: 40 } },
            itemStacks: [{ items }],
          },
        },
      },
    },
  })}</script>`;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('Walmart retrieves grocery catalog pages without a search query', async () => {
  const calls = [];
  const sitemap = [
    '<loc>https://www.walmart.ca/en/browse/grocery/dairy-eggs/10019_1</loc>',
    '<loc>https://www.walmart.ca/en/browse/grocery/dairy-eggs/milk/10019_1_2</loc>',
    '<loc>https://www.walmart.ca/en/browse/grocery/beauty/cosmetics/10019_3_4</loc>',
  ].join('');
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/sitemap-browse-en0.xml.gz')) {
      return new Response(sitemap);
    }
    assert.match(String(url), /\/en\/browse\/grocery\/dairy-eggs\/milk\/10019_1_2\?/);
    assert.equal(new URL(url).searchParams.get('page'), '1');
    assert.equal(new URL(url).searchParams.get('pickupStore'), '3116');
    return new Response(getHtml([getProduct('1001')]));
  };
  const result = await runRetailer('getPrices', { retailer: 'walmart', storeId: '3116' });
  assert.equal(calls.length, 2);
  assert.deepEqual(result.map((item) => item.productId), ['1001']);
  assert.equal(result[0].productPrice, 5.98);
  assert.equal(result[0].referencePrice, 7.08);
  assert.equal(result[0].retailer, 'walmart');
  assert.equal(result[0].store, '3116');
});

test('Walmart filters non-food items from search results', async () => {
  globalThis.fetch = async (url) => {
    assert.match(String(url), /\/en\/search\?/);
    const items = [
      getProduct('1001'),
      { ...getProduct('2001', 'Laundry Detergent'), category: { path: [{ name: 'Root' }, { name: 'Grocery' }, { name: 'Household Cleaning Supplies' }] } },
    ];
    return new Response(getHtml(items));
  };
  const result = await runRetailer('getPrices', { retailer: 'walmart', storeId: '3116', query: 'milk' });
  assert.deepEqual(result.map((item) => item.productId), ['1001']);
});

test('Walmart rejects a response scoped to a different store', async () => {
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('/sitemap-browse-en0.xml.gz')) {
      return new Response('<loc>https://www.walmart.ca/en/browse/grocery/dairy-eggs/milk/10019_1_2</loc>');
    }
    return new Response(getHtml([getProduct('1001')], '1061'));
  };
  await assert.rejects(runRetailer('getPrices', { retailer: 'walmart', storeId: '3116' }), { code: 'STORE_CONTEXT_UNAVAILABLE' });
});

test('Walmart normalizes price and unit fields', () => {
  const result = normalize(getProduct('1001'), '3116');
  assert.deepEqual(result, {
    date: result.date,
    retailer: 'walmart',
    store: '3116',
    storeAddress: null,
    productName: 'Natrel 2% Milk 4 L',
    productPrice: 5.98,
    productId: '1001',
    priceUnit: 'each',
    referencePrice: 7.08,
    offerQuantity: null,
    offerPrice: null,
  });
});
