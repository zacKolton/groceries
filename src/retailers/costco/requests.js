import { request, requestText } from '../../shared/requests/request.js';

const retailer = 'costco';
const baseUrl = 'https://www.costco.ca';
const searchUrl = 'https://gdx-api.costco.com/catalog/search/api/v1/search';
const categoryPageId = 'grocery-household';
const pricingWarehouseId = '894';
const visitorId = 'grocery-price-intelligence';

function getSearchHeaders() {
  return {
    Accept: 'application/json',
    Origin: baseUrl,
    Referer: `${baseUrl}/grocery-household.html`,
    'User-Agent': 'Mozilla/5.0 (compatible; GroceryPriceIntelligence/1.0)',
    'client-identifier': '168287ea-1201-45f6-9b45-5bbea49f8ee7',
    client_id: 'CABC',
    locale: 'en-CA',
    searchResultProvider: 'GRS',
  };
}

function getProductHeaders() {
  return {
    Accept: 'text/html,application/xhtml+xml',
    'Accept-Language': 'en-CA,en;q=0.9',
    Referer: `${baseUrl}/grocery-household.html`,
    'User-Agent': 'Mozilla/5.0 (compatible; GroceryPriceIntelligence/1.0)',
  };
}

export async function search({ query, page, pageSize }) {
  return request({
    url: searchUrl,
    method: 'POST',
    headers: getSearchHeaders(),
    body: {
      visitorId,
      query,
      pageSize,
      offset: (page - 1) * pageSize,
      orderBy: null,
      searchMode: 'page',
      personalizationEnabled: true,
      warehouseId: pricingWarehouseId,
      shipToPostal: '',
      shipToState: '',
      deliveryLocations: [],
      filterBy: [`attributes.category_uri: ANY("${categoryPageId}")`],
      pageCategories: [categoryPageId],
    },
    retailer,
    operation: 'getPrices',
    minInterval: 2000,
  });
}

export async function product({ productId }) {
  const url = `${baseUrl}/p/-/item/${encodeURIComponent(productId)}?langId=-24`;
  return requestText({
    url,
    headers: getProductHeaders(),
    retailer,
    operation: 'getProduct',
    minInterval: 2000,
  });
}

export { categoryPageId, pricingWarehouseId };
