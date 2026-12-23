import { search } from './requests.js';
import { normalize } from './normalize.js';
import { GroceryError } from '../../shared/utils/errors.js';

const locations = [
  { storeId: '1000-1050', name: 'Silver Heights', address: '2285 Portage Avenue, Winnipeg, MB', city: 'Winnipeg' },
  { storeId: '1000-1053', name: '905 Portage', address: '905 Portage Avenue, Winnipeg, MB', city: 'Winnipeg' },
  { storeId: '1000-1051', name: 'Cavalier', address: '839 Cavalier Drive, Winnipeg, MB', city: 'Winnipeg' },
  { storeId: '1000-1052', name: 'Lilac', address: '247 Lilac Street, Winnipeg, MB', city: 'Winnipeg' },
  { storeId: '1000-1058', name: 'Maryland', address: '115 Maryland Street, Winnipeg, MB', city: 'Winnipeg' },
];

export default {
  id: 'food-fare', name: 'Food Fare',
  capabilities: { getPrices: true, getProduct: false, getStores: true, storePricing: true },
  catalogWithoutQuery: true,
  async getPrices(options) {
    const catalogRequest = !options.query?.trim();
    const pageSize = options.pageSize ?? (catalogRequest ? 100 : 48);
    const maxPages = options.maxPages ?? (catalogRequest ? Infinity : 1);
    const products = [];
    const seen = new Set();
    let previousTotalCount = 0;
    for (let page = options.page ?? 1; page < (options.page ?? 1) + maxPages; page++) {
      const result = await search({ ...options, query: catalogRequest ? '' : options.query, page, pageSize });
      if (result.code !== 0 || !Array.isArray(result.items) || !Number.isFinite(result.totalCount)) {
        throw new GroceryError('UNEXPECTED_RESPONSE', 'food-fare getPrices returned an invalid search response', { retailer: 'food-fare', operation: 'getPrices' });
      }
      if (catalogRequest && result.items.length === 0 && (page - 1) * pageSize < Math.max(previousTotalCount, result.totalCount)) {
        throw new GroceryError('UNEXPECTED_RESPONSE', 'food-fare getPrices returned an empty catalog page before the reported end', { retailer: 'food-fare', operation: 'getPrices' });
      }
      previousTotalCount = result.totalCount;
      for (let index = 0; index < result.items.length; index++) {
        const normalized = normalize(result.items[index], options.storeId);
        const key = normalized.productId ?? normalized.productName;
        if (!seen.has(key)) {
          products.push(normalized);
          seen.add(key);
        }
      }
      if (page * pageSize >= result.totalCount || result.items.length === 0) {
        return products;
      }
    }
    return products;
  },
  async getStores({ city }) {
    return locations.filter((location) => !city || location.city.toLowerCase() === city.toLowerCase()).map((location) => ({ retailer: 'food-fare', ...location }));
  },
};
