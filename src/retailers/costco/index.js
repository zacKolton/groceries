import { GroceryError } from '../../shared/utils/errors.js';
import { product, search } from './requests.js';
import { extractProductDetails, isFoodProduct, normalizeCatalog, normalizeProduct } from './normalize.js';

const locations = [
  { storeId: '153', name: 'Costco Wholesale Winnipeg East', address: '1499 Regent Avenue West, Winnipeg, MB R2C 4M4', city: 'Winnipeg' },
  { storeId: '549', name: 'Costco Wholesale Winnipeg South', address: '2365 McGillivray Boulevard, Winnipeg, MB R3Y 0A1', city: 'Winnipeg' },
  { storeId: '1768', name: 'Costco Business Centre Winnipeg', address: '1315 St. James Street, Winnipeg, MB R3H 0K9', city: 'Winnipeg' },
];

function validateStore(storeId, operation) {
  const location = locations.find((item) => item.storeId === storeId);
  if (!location) {
    throw new GroceryError('INVALID_PARAMETERS', `costco ${operation} requires a listed Winnipeg store ID`, { retailer: 'costco', operation });
  }
  return location;
}

function addProducts(items, storeId, products, seen) {
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const productId = item?.id ?? item?.product?.id;
    if (isFoodProduct(item) && productId !== undefined && productId !== null && String(productId) !== '') {
      const productKey = String(productId);
      if (!seen.has(productKey)) {
        seen.add(productKey);
        products.push(normalizeCatalog(item, storeId));
      }
    }
  }
}

function validateSearchResult(result) {
  const searchResult = result?.searchResult;
  if (!searchResult || !Array.isArray(searchResult.results) || !Number.isInteger(searchResult.totalSize) || searchResult.totalSize < 0) {
    throw new GroceryError('UNEXPECTED_RESPONSE', 'costco getPrices returned an invalid catalog response', { retailer: 'costco', operation: 'getPrices' });
  }
  return searchResult;
}

async function getCatalog(options) {
  const pageSize = options.pageSize ?? 100;
  const firstPage = options.page ?? 1;
  const maxPages = options.maxPages ?? Infinity;
  const query = typeof options.query === 'string' ? options.query.trim() : '';
  const products = [];
  const seen = new Set();
  let page = firstPage;
  let hasMore = true;
  while (hasMore && page < firstPage + maxPages) {
    const result = await search({ query, page, pageSize });
    const searchResult = validateSearchResult(result);
    addProducts(searchResult.results, options.storeId, products, seen);
    const totalPages = searchResult.totalSize === 0 ? 0 : Math.ceil(searchResult.totalSize / pageSize);
    hasMore = page < totalPages && searchResult.results.length > 0;
    page++;
  }
  return products;
}

export default {
  id: 'costco', name: 'Costco',
  capabilities: { getPrices: true, getProduct: true, getStores: true, storePricing: false },
  catalogWithoutQuery: true,
  async getPrices(options) {
    validateStore(options.storeId, 'getPrices');
    return getCatalog(options);
  },
  async getProduct(options) {
    validateStore(options.storeId, 'getProduct');
    const requestedProductId = options.productId.trim();
    const details = extractProductDetails(await product({ productId: requestedProductId }));
    const normalized = normalizeProduct(details, options.storeId);
    if (normalized.productId !== requestedProductId) {
      throw new GroceryError('UNEXPECTED_RESPONSE', `costco getProduct returned product ${normalized.productId} for requested product ${requestedProductId}`, { retailer: 'costco', operation: 'getProduct' });
    }
    return normalized;
  },
  async getStores({ city }) {
    return locations.filter((location) => !city || location.city.toLowerCase() === city.toLowerCase()).map((location) => ({ retailer: 'costco', ...location }));
  },
};

export { locations };
