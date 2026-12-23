import { search, browse, product, store, stores } from './requests.js';
import { normalize } from './normalize.js';
import { GroceryError } from '../../shared/utils/errors.js';

async function validateStore(storeId, operation, retailer, name) {
  if (!/^\d+$/.test(storeId)) {
    throw new GroceryError('INVALID_PARAMETERS', `${retailer} ${operation} requires a numeric store ID`, { retailer, operation });
  }
  const location = await store({ storeId, operation, retailer });
  if (String(location.storeNumber) !== storeId || !location.storeType?.includes(name)) {
    throw new GroceryError('INVALID_PARAMETERS', `${retailer} ${operation} requires a ${name} store ID`, { retailer, operation });
  }
}

export function createAdapter(retailer, name) {
  return {
    id: retailer, name,
    capabilities: { getPrices: true, getProduct: true, getStores: true, storePricing: true },
    catalogWithoutQuery: true,
    async getPrices(options) {
      await validateStore(options.storeId, 'getPrices', retailer, name);
      if (!options.query?.trim()) {
        const products = [];
        const seen = new Set();
        const cursors = new Set();
        const pageSize = options.pageSize ?? 1000;
        const firstPage = options.page ?? 1;
        const maxPages = options.maxPages ?? Infinity;
        let page = 1;
        let cursor;
        let hasMore = true;
        while (hasMore && page < firstPage + maxPages) {
          const result = await browse({ storeId: options.storeId, cursor, pageSize, retailer });
          if (!Array.isArray(result.hits) || (result.cursor !== undefined && (typeof result.cursor !== 'string' || !result.cursor)) || (result.hits.length === 0 && result.cursor)) {
            throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getPrices returned an invalid catalog response`, { retailer, operation: 'getPrices' });
          }
          if (page >= firstPage) {
            for (let index = 0; index < result.hits.length; index++) {
              const normalized = normalize(result.hits[index], options.storeId, 'getPrices', retailer);
              if (!seen.has(normalized.productId)) {
                products.push(normalized);
                seen.add(normalized.productId);
              }
            }
          }
          if (result.cursor && cursors.has(result.cursor)) {
            throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getPrices returned a repeated catalog cursor`, { retailer, operation: 'getPrices' });
          }
          if (result.cursor) {
            cursors.add(result.cursor);
          }
          cursor = result.cursor;
          hasMore = Boolean(cursor);
          page++;
        }
        return products;
      }
      const pageSize = options.pageSize ?? 48;
      const maxPages = options.maxPages ?? 1;
      const products = [];
      const seen = new Set();
      for (let page = options.page ?? 1; page < (options.page ?? 1) + maxPages; page++) {
        const result = await search({ ...options, page, pageSize, retailer });
        if (!Array.isArray(result.hits) || !Number.isInteger(result.nbPages)) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getPrices returned an invalid search response`, { retailer, operation: 'getPrices' });
        }
        for (let index = 0; index < result.hits.length; index++) {
          const normalized = normalize(result.hits[index], options.storeId, 'getPrices', retailer);
          if (!seen.has(normalized.productId)) {
            products.push(normalized);
            seen.add(normalized.productId);
          }
        }
        if (page >= result.nbPages || result.hits.length === 0) {
          return products;
        }
      }
      return products;
    },
    async getProduct(options) {
      if (!/^\d+_[A-Z0-9]+$/.test(options.productId)) {
        throw new GroceryError('INVALID_PARAMETERS', `${retailer} getProduct requires an article and unit ID`, { retailer, operation: 'getProduct' });
      }
      await validateStore(options.storeId, 'getProduct', retailer, name);
      const result = await product({ ...options, retailer });
      const normalized = normalize(result, options.storeId, 'getProduct', retailer);
      if (normalized.productId !== options.productId) {
        throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getProduct returned a different product`, { retailer, operation: 'getProduct' });
      }
      return normalized;
    },
    async getStores({ city }) {
      const locations = [];
      let page = 0;
      let pageCount = 1;
      while (page < pageCount) {
        const result = await stores({ city, page, retailer, name });
        if (!Array.isArray(result.hits) || !Number.isInteger(result.nbPages)) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} getStores returned an invalid response`, { retailer, operation: 'getStores' });
        }
        for (let index = 0; index < result.hits.length; index++) {
          const location = result.hits[index];
          if (location.storeType?.includes(name) && (!city || location.address?.city?.toLowerCase() === city.toLowerCase())) {
            locations.push({ retailer, storeId: String(location.storeNumber), name: location.locationName, city: location.address?.city ?? null, address: [location.address?.address1, location.address?.city, location.address?.province, location.address?.postalCode].filter(Boolean).join(', ') });
          }
        }
        pageCount = result.nbPages;
        page++;
      }
      return locations;
    },
  };
}

export default createAdapter('safeway', 'Safeway');
