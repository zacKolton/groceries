import { randomUUID } from 'node:crypto';
import { search } from './requests.js';
import { normalize } from './normalize.js';
import { GroceryError } from '../../shared/utils/errors.js';

export async function getCatalog(options) {
  const { retailer, banner, storeId } = options;
  const cartId = randomUUID();
  const products = [];
  const seen = new Set();
  const pageSize = options.pageSize ?? 50;
  const firstProduct = ((options.page ?? 1) - 1) * pageSize;
  const lastProduct = options.maxPages === undefined ? Infinity : firstProduct + options.maxPages * pageSize;
  const bounded = Number.isFinite(lastProduct);
  const directions = ['asc', 'desc'];
  let totalResults;
  let complete = false;
  for (let directionIndex = 0; directionIndex < directions.length && !complete; directionIndex++) {
    const direction = directions[directionIndex];
    let page = 1;
    let more = true;
    const seenPages = new Set();
    while (more && !complete) {
      const finalPage = totalResults === undefined ? page : Math.ceil(Math.min(totalResults, 25000) / 50);
      const batchSize = bounded ? 1 : Math.min(5, Math.max(1, finalPage - page + 1));
      const requests = [];
      for (let index = 0; index < batchSize; index++) {
        requests.push(search({ retailer, banner, storeId, query: '', page: page + index, pageSize: 50, cartId, sort: { name: direction } }));
      }
      const results = await Promise.all(requests);
      for (let batchIndex = 0; batchIndex < results.length && !complete; batchIndex++) {
        const result = results[batchIndex];
        const currentPage = page + batchIndex;
        if (!Array.isArray(result.results) || !Number.isInteger(result.pagination?.totalResults) || result.pagination.totalResults < 0) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} catalog returned an invalid search response`, { retailer, operation: 'getPrices' });
        }
        if (direction === 'asc' && Array.isArray(result.sorts) && !result.sorts.some((item) => item.code === 'name-asc' && item.selected)) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} catalog did not apply alphabetical sorting`, { retailer, operation: 'getPrices' });
        }
        totalResults = Math.max(totalResults ?? 0, result.pagination.totalResults);
        if (result.results.length === 0 && (currentPage - 1) * 50 < Math.min(totalResults, 25000)) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} catalog returned an empty page before the reported end`, { retailer, operation: 'getPrices' });
        }
        const pageKey = result.results.map((item) => item.code).join('|');
        if (result.results.length > 0 && seenPages.has(pageKey)) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} catalog returned a repeated search page`, { retailer, operation: 'getPrices' });
        }
        if (result.results.length > 0) {
          seenPages.add(pageKey);
        }
        for (let index = 0; index < result.results.length && !complete; index++) {
          const item = result.results[index];
          if (typeof item.code !== 'string' || !item.code) {
            throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} catalog returned a product without an ID`, { retailer, operation: 'getPrices' });
          }
          const normalized = normalize(item, { retailer, storeId, operation: 'getPrices' });
          if (!seen.has(normalized.productId)) {
            seen.add(normalized.productId);
            if (seen.size > firstProduct) {
              products.push(normalized);
            }
            if (seen.size >= lastProduct) {
              complete = true;
            }
          }
        }
        more = currentPage * 50 < Math.min(totalResults, 25000);
      }
      page += results.length;
    }
    if (!bounded && totalResults <= 25000 && seen.size >= totalResults) {
      complete = true;
    }
  }
  if (!bounded && seen.size < totalResults) {
    throw new GroceryError('INCOMPLETE_CATALOG', `${retailer} catalog returned ${seen.size} of ${totalResults} reported products`, { retailer, operation: 'getPrices' });
  }
  return products;
}
