import { GroceryError } from '../../shared/utils/errors.js';
import { browse, getCategoryUrls, search } from './requests.js';
import { normalize } from './normalize.js';

const foodCategoryNames = new Set([
  'bread & bakery',
  'bulk grocery foods',
  'dairy & eggs',
  'deli & fresh prepared meals',
  'drinks',
  'frozen food',
  'fruits & vegetables',
  'ingredient-wise',
  'international foods',
  'meat, seafood & alternatives',
  'pantry food',
  'snacks & candy',
  'seasonal & holidays',
]);

const locations = [
  { storeId: '1204', name: 'Winnipeg Southeast', address: '35 Lakewood Boulevard, Winnipeg, MB R2J 2M8', city: 'Winnipeg' },
  { storeId: '3107', name: 'Winnipeg East', address: '1576 Regent Avenue West, Winnipeg, MB R2C 3B4', city: 'Winnipeg' },
  { storeId: '3116', name: 'Winnipeg Polo Park', address: '1001 Empress Street, Winnipeg, MB R3E 3P8', city: 'Winnipeg' },
  { storeId: '3117', name: 'Winnipeg West', address: '3655 Portage Avenue, Winnipeg, MB R3K 2G6', city: 'Winnipeg' },
  { storeId: '3118', name: 'Winnipeg North', address: '2370 McPhillips Street, Winnipeg, MB R2V 4J6', city: 'Winnipeg' },
  { storeId: '3119', name: 'Winnipeg St. Vital Centre', address: '54-1225 St. Mary’s Road, Winnipeg, MB R2M 5E6', city: 'Winnipeg' },
];

function getCategoryNames(item) {
  if (!Array.isArray(item?.category?.path)) {
    return [];
  }
  return item.category.path.map((category) => typeof category?.name === 'string' ? category.name.toLowerCase() : '').filter(Boolean);
}

function isFoodProduct(item) {
  const categoryNames = getCategoryNames(item);
  const groceryIndex = categoryNames.indexOf('grocery');
  if (groceryIndex < 0) {
    return false;
  }
  return foodCategoryNames.has(categoryNames[groceryIndex + 1]);
}

function addProducts(result, storeId, firstProduct, lastProduct, products, seen) {
  for (let index = 0; index < result.items.length; index++) {
    const item = result.items[index];
    const productId = item?.usItemId ?? item?.id;
    const validProduct = isFoodProduct(item) && typeof item?.name === 'string' && productId !== undefined && productId !== null && String(productId) !== '';
    if (validProduct) {
      const productKey = String(productId);
      if (!seen.has(productKey)) {
        seen.add(productKey);
        if (seen.size > firstProduct && seen.size <= lastProduct) {
          products.push(normalize(item, storeId));
        }
      }
    }
  }
}

function validateResult(result, storeId) {
  if (result?.locationStoreId && result.locationStoreId !== storeId) {
    throw new GroceryError('STORE_CONTEXT_UNAVAILABLE', `walmart returned store ${result.locationStoreId} instead of requested store ${storeId}`, { retailer: 'walmart', operation: 'getPrices' });
  }
  if (!result?.valid) {
    throw new GroceryError('UNEXPECTED_RESPONSE', 'walmart getPrices returned an invalid browse response', { retailer: 'walmart', operation: 'getPrices' });
  }
}

async function getCatalog(options) {
  const categoryUrls = await getCategoryUrls();
  if (categoryUrls.length === 0) {
    throw new GroceryError('UNEXPECTED_RESPONSE', 'walmart getPrices returned no grocery browse categories', { retailer: 'walmart', operation: 'getPrices' });
  }
  const pageSize = options.pageSize ?? 100;
  const firstProduct = ((options.page ?? 1) - 1) * pageSize;
  const lastProduct = options.maxPages === undefined ? Infinity : firstProduct + options.maxPages * pageSize;
  const products = [];
  const seen = new Set();
  for (let categoryIndex = 0; categoryIndex < categoryUrls.length; categoryIndex++) {
    const categoryUrl = categoryUrls[categoryIndex];
    let categoryPage = 1;
    let result = await browse({ url: categoryUrl, page: categoryPage, storeId: options.storeId });
    validateResult(result, options.storeId);
    const reportedPageSize = result.pageSize;
    const reportedMaxPage = Math.min(result.maxPage, 25);
    if (result.items.length === 0 && result.totalCount > 0) {
      throw new GroceryError('UNEXPECTED_RESPONSE', 'walmart category returned an empty first page', { retailer: 'walmart', operation: 'getPrices' });
    }
    if (reportedMaxPage === 25 && result.totalCount > reportedPageSize * reportedMaxPage) {
      throw new GroceryError('INCOMPLETE_CATALOG', `walmart category ${categoryUrl} reports ${result.totalCount} products but exposes only ${reportedMaxPage} pages`, { retailer: 'walmart', operation: 'getPrices' });
    }
    addProducts(result, options.storeId, firstProduct, lastProduct, products, seen);
    while (categoryPage < reportedMaxPage && seen.size < lastProduct) {
      categoryPage++;
      result = await browse({ url: categoryUrl, page: categoryPage, storeId: options.storeId });
      validateResult(result, options.storeId);
      if (result.items.length === 0 && (categoryPage - 1) * reportedPageSize < result.totalCount) {
        throw new GroceryError('UNEXPECTED_RESPONSE', 'walmart category returned an empty page before the reported end', { retailer: 'walmart', operation: 'getPrices' });
      }
      addProducts(result, options.storeId, firstProduct, lastProduct, products, seen);
    }
    if (seen.size >= lastProduct) {
      return products;
    }
  }
  return products;
}

async function getSearchPrices(options) {
  const maxPages = options.maxPages ?? 1;
  const firstPage = options.page ?? 1;
  const products = [];
  const seen = new Set();
  for (let page = firstPage; page < firstPage + maxPages; page++) {
    const result = await search({ query: options.query.trim(), page, storeId: options.storeId });
    validateResult(result, options.storeId);
    addProducts(result, options.storeId, 0, Infinity, products, seen);
    if (page >= result.maxPage || result.items.length === 0) {
      return products;
    }
  }
  return products;
}

export default {
  id: 'walmart', name: 'Walmart',
  capabilities: { getPrices: true, getProduct: false, getStores: true, storePricing: true },
  catalogWithoutQuery: true,
  async getPrices(options) {
    if (!options.query?.trim()) {
      return getCatalog(options);
    }
    return getSearchPrices(options);
  },
  async getStores({ city }) {
    return locations.filter((location) => !city || location.city.toLowerCase() === city.toLowerCase()).map((location) => ({ retailer: 'walmart', ...location }));
  },
};

export { isFoodProduct };
