import { request } from '../../shared/requests/request.js';

const retailer = 'save-on-foods';
const baseUrl = 'https://storefrontgateway.saveonfoods.com/api';

function getHeaders() {
  return {
    Accept: 'application/json',
    'User-Agent': 'Mozilla/5.0 (compatible; GroceryPriceIntelligence/1.0)',
    'X-Site-Host': 'https://www.saveonfoods.com',
  };
}

function getStoreUrl(storeId, path) {
  return `${baseUrl}/stores/${encodeURIComponent(storeId)}${path}`;
}

export async function getStores() {
  return request({
    url: `${baseUrl}/stores?take=300`, headers: getHeaders(), retailer, operation: 'getStores',
  });
}

export async function getCategoryHierarchy(storeId) {
  return request({
    url: getStoreUrl(storeId, '/categoryhierarchy'), headers: getHeaders(), retailer, operation: 'getPrices',
  });
}

export async function searchCategory({ storeId, categoryId, query, skip, take }) {
  const url = new URL(getStoreUrl(storeId, `/categories/${encodeURIComponent(categoryId)}/search`));
  url.searchParams.set('q', query);
  url.searchParams.set('sort', 'relevance');
  url.searchParams.set('skip', String(skip));
  url.searchParams.set('take', String(take));
  return request({ url: url.toString(), headers: getHeaders(), retailer, operation: 'getPrices' });
}

export async function getProduct({ storeId, productId }) {
  return request({
    url: getStoreUrl(storeId, `/products/${encodeURIComponent(productId)}`), headers: getHeaders(), retailer, operation: 'getProduct',
  });
}
