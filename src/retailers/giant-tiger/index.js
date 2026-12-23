import { GroceryError } from '../../shared/utils/errors.js';
import { product, search } from './requests.js';
import { normalize } from './normalize.js';

const locations = [
  { storeId: '00424', name: 'Winnipeg, Pembina Highway', address: '2195 Pembina Highway, Winnipeg, MB, R3T 5S9', city: 'Winnipeg' },
  { storeId: '00428', name: 'Winnipeg, Vermillion Rd', address: '225 Vermillion Road, Winnipeg, MB, R2J 3Z7', city: 'Winnipeg' },
  { storeId: '00412', name: 'Winnipeg, Jefferson Ave', address: '940 Jefferson Avenue, Winnipeg, MB, R2P 1W1', city: 'Winnipeg' },
  { storeId: '00450', name: 'Winnipeg, Ellice Ave', address: '1450 A Ellice Avenue, Winnipeg, MB, R3G 0G4', city: 'Winnipeg' },
  { storeId: '00420', name: 'Winnipeg, Regent Ave W', address: '838 Regent Avenue West, Winnipeg, MB, R2C 3A8', city: 'Winnipeg' },
  { storeId: '00409', name: 'Winnipeg, Portage Ave', address: '3332 Portage Avenue, Winnipeg, MB, R3K 0Z1', city: 'Winnipeg' },
  { storeId: '00404', name: 'Winnipeg, London St', address: '507 London Street, Winnipeg, MB, R2K 2Z4', city: 'Winnipeg' },
];

function validateStore(storeId, operation) {
  const location = locations.find((item) => item.storeId === storeId);
  if (!location) {
    throw new GroceryError('INVALID_PARAMETERS', `giant-tiger ${operation} requires a listed Winnipeg store ID`, { retailer: 'giant-tiger', operation });
  }
  return location;
}

function getProductPage(item, storeId, operation) {
  const normalized = normalize(item, storeId, operation);
  return normalized;
}

function addProducts(items, storeId, products, seen) {
  for (let index = 0; index < items.length; index++) {
    const normalized = normalize(items[index], storeId, 'getPrices');
    if (!seen.has(normalized.productId)) {
      seen.add(normalized.productId);
      products.push(normalized);
    }
  }
}

export default {
  id: 'giant-tiger', name: 'Giant Tiger',
  capabilities: { getPrices: true, getProduct: true, getStores: true, storePricing: false },
  catalogWithoutQuery: true,
  async getPrices(options) {
    validateStore(options.storeId, 'getPrices');
    const catalogRequest = !options.query?.trim();
    const pageSize = options.pageSize ?? (catalogRequest ? 100 : 32);
    const firstPage = options.page ?? 1;
    const maxPages = options.maxPages ?? (catalogRequest ? Infinity : 1);
    const products = [];
    const seen = new Set();
    let page = firstPage;
    let hasMore = true;
    while (hasMore && page < firstPage + maxPages) {
      const result = await search({ query: catalogRequest ? '' : options.query.trim(), page, pageSize });
      if (!result || !Array.isArray(result.hits) || !Number.isInteger(result.nbPages)) {
        throw new GroceryError('UNEXPECTED_RESPONSE', 'giant-tiger getPrices returned an invalid catalog response', { retailer: 'giant-tiger', operation: 'getPrices' });
      }
      addProducts(result.hits, options.storeId, products, seen);
      hasMore = page < result.nbPages && result.hits.length > 0;
      page++;
    }
    return products;
  },
  async getProduct(options) {
    validateStore(options.storeId, 'getProduct');
    const productId = options.productId.trim();
    const result = await product({ productId });
    const normalized = getProductPage(result, options.storeId, 'getProduct');
    if (normalized.productId !== productId) {
      throw new GroceryError('UNEXPECTED_RESPONSE', 'giant-tiger getProduct returned a different product', { retailer: 'giant-tiger', operation: 'getProduct' });
    }
    return normalized;
  },
  async getStores({ city }) {
    return locations.filter((location) => !city || location.city.toLowerCase() === city.toLowerCase()).map((location) => ({ retailer: 'giant-tiger', ...location }));
  },
};

export { locations };
