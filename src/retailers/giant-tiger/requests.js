import { request } from '../../shared/requests/request.js';

const baseUrl = 'https://www.gianttiger.com';
const algoliaBaseUrl = 'https://NGMHTYXT0T-dsn.algolia.net/1/indexes';

function getStoreHeaders() {
  return {
    Accept: 'application/json',
    Referer: `${baseUrl}/collections/grocery`,
    'User-Agent': 'Mozilla/5.0 (compatible; GroceryPriceIntelligence/1.0)',
  };
}

function getAlgoliaHeaders() {
  return {
    Accept: 'application/json',
    Origin: baseUrl,
    Referer: `${baseUrl}/collections/grocery`,
    'X-Algolia-Application-Id': 'NGMHTYXT0T',
    'X-Algolia-API-Key': process.env.GIANT_TIGER_PUBLIC_SEARCH_KEY ?? '1ec86e7ee6661988fb72e0c843badcd8',
  };
}

export async function search({ query, page, pageSize }) {
  return request({
    url: `${algoliaBaseUrl}/shopify_products/query`, method: 'POST', headers: getAlgoliaHeaders(),
    body: {
      query,
      page: page - 1,
      hitsPerPage: pageSize,
      facetFilters: [['collections:grocery']],
      attributesToHighlight: [],
    },
    retailer: 'giant-tiger', operation: 'getPrices', minInterval: 2000,
  });
}

export async function product({ productId }) {
  return request({
    url: `${baseUrl}/products/${encodeURIComponent(productId)}.js`,
    headers: getStoreHeaders(), retailer: 'giant-tiger', operation: 'getProduct', minInterval: 2000,
  });
}
