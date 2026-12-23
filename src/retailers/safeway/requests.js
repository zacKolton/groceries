import { request } from '../../shared/requests/request.js';

const baseUrls = {
  safeway: 'https://ACSYSHF8AU-dsn.algolia.net/1/indexes',
  sobeys: 'https://ACSYSHF8AU-dsn.algolia.net/1/indexes',
  freshco: 'https://ACSYSHF8AU-dsn.algolia.net/1/indexes',
  iga: 'https://L0APUSIH50-dsn.algolia.net/1/indexes',
};

function getBaseUrl(retailer) {
  return baseUrls[retailer] ?? baseUrls.safeway;
}

function getHeaders(retailer) {
  const headers = {
    Accept: 'application/json',
    Referer: 'https://www.safeway.ca/',
    'X-Algolia-Application-Id': 'ACSYSHF8AU',
    'X-Algolia-API-Key': process.env.SAFEWAY_PUBLIC_SEARCH_KEY ?? '626ed0e489d96920499cef24b4dd25d6',
  };
  if (retailer === 'sobeys') {
    headers.Referer = 'https://www.sobeys.com/';
    headers['X-Algolia-API-Key'] = process.env.SOBEYS_PUBLIC_SEARCH_KEY ?? 'fe555974f588b3e76ad0f1c548113b22';
  }
  if (retailer === 'freshco') {
    headers.Referer = 'https://www.freshco.com/';
    headers['X-Algolia-API-Key'] = process.env.FRESHCO_PUBLIC_SEARCH_KEY ?? '425f09dfeda73e59bc3630b634257242';
  }
  if (retailer === 'iga') {
    headers.Referer = 'https://www.iga.ca/';
    headers.Origin = 'https://www.iga.ca';
    headers['X-Algolia-Application-Id'] = 'L0APUSIH50';
    headers['X-Algolia-API-Key'] = process.env.IGA_PUBLIC_SEARCH_KEY ?? 'be95713e7e44e9480d24aaf8a1c4fc20';
  }
  return headers;
}

export async function search({ storeId, query, page, pageSize, retailer = 'safeway' }) {
  return request({
    url: `${getBaseUrl(retailer)}/dxp_product_en/query`, method: 'POST', headers: getHeaders(retailer),
    body: {
      query, filters: `storeId:${storeId} AND isVisible:true AND isMassOffers:false`,
      page: page - 1, hitsPerPage: pageSize, attributesToHighlight: [],
    },
    retailer, operation: 'getPrices',
  });
}

export async function browse({ storeId, cursor, pageSize, retailer = 'safeway' }) {
  let body = { filters: `storeId:${storeId} AND isVisible:true AND isMassOffers:false`, hitsPerPage: pageSize, attributesToHighlight: [] };
  if (cursor) {
    body = { cursor };
  }
  return request({
    url: `${getBaseUrl(retailer)}/dxp_product_en/browse`, method: 'POST', headers: getHeaders(retailer),
    body, retailer, operation: 'getPrices',
  });
}

export async function product({ storeId, productId, retailer = 'safeway' }) {
  return request({
    url: `${getBaseUrl(retailer)}/dxp_product_en/${encodeURIComponent(`${productId}_${storeId}`)}`,
    headers: getHeaders(retailer), retailer, operation: 'getProduct',
  });
}

export async function stores({ city, page, retailer = 'safeway', name = 'Safeway' }) {
  return request({
    url: `${getBaseUrl(retailer)}/dxp_stores/query`, method: 'POST', headers: getHeaders(retailer),
    body: { query: city ?? '', filters: `storeType:${name}`, page, hitsPerPage: 100, attributesToHighlight: [] },
    retailer, operation: 'getStores',
  });
}

export async function store({ storeId, operation, retailer = 'safeway' }) {
  return request({
    url: `${getBaseUrl(retailer)}/dxp_stores/${encodeURIComponent(storeId)}`,
    headers: getHeaders(retailer), retailer, operation,
  });
}
