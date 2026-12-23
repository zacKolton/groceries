import { search, product } from './requests.js';
import { normalize } from './normalize.js';
import { getStores } from './stores.js';
import { GroceryError } from '../../shared/utils/errors.js';
import { randomUUID } from 'node:crypto';
import { getCatalog } from './catalog.js';

export function createAdapter(retailer, name, banner) {
  return {
    id: retailer, name,
    capabilities: { getPrices: true, getProduct: true, getStores: true, storePricing: true },
    catalogWithoutQuery: true,
    async getPrices(options) {
      if (!options.query?.trim()) {
        return getCatalog({ ...options, retailer, banner });
      }
      const pageSize = options.pageSize ?? 48;
      const maxPages = options.maxPages ?? 1;
      const products = [];
      const seen = new Set();
      const cartId = randomUUID();
      for (let page = options.page ?? 1; page < (options.page ?? 1) + maxPages; page++) {
        const result = await search({ ...options, retailer, banner, page, pageSize, cartId });
        if (!Array.isArray(result.results) || !Number.isFinite(result.pagination?.totalResults)) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getPrices returned an invalid search response`, { retailer, operation: 'getPrices' });
        }
        for (let index = 0; index < result.results.length; index++) {
          const item = result.results[index];
          const normalized = normalize(item, { retailer, storeId: options.storeId, operation: 'getPrices' });
          const key = normalized.productId ?? normalized.productName;
          if (!seen.has(key)) {
            products.push(normalized);
            seen.add(key);
          }
        }
        if (page * pageSize >= result.pagination.totalResults || result.results.length === 0) {
          return products;
        }
      }
      return products;
    },
    async getProduct(options) {
      const result = await product({ ...options, retailer, banner });
      return normalize(result, { retailer, storeId: options.storeId, operation: 'getProduct' });
    },
    async getStores(options) {
      return getStores({ ...options, retailer, banner });
    },
  };
}
