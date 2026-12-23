import { retailers } from '../retailers/index.js';
import { GroceryError } from '../shared/utils/errors.js';

export function getRetailers() {
  return Object.values(retailers).map(({ id, name, capabilities }) => ({ id, name, capabilities: { ...capabilities } }));
}

export async function runRetailer(operation, options = {}) {
  const retailer = retailers[options.retailer];
  const context = { retailer: options.retailer, operation };
  if (!retailer) {
    throw new GroceryError('UNKNOWN_RETAILER', `Unknown retailer: ${options.retailer ?? '(missing)'}`, context);
  }
  if (!retailer.capabilities[operation]) {
    throw new GroceryError('UNSUPPORTED_OPERATION', `${options.retailer} does not support ${operation}`, context);
  }
  if ((operation === 'getPrices' || operation === 'getProduct') && (typeof options.storeId !== 'string' || !options.storeId.trim())) {
    throw new GroceryError('MISSING_STORE_ID', `${options.retailer} ${operation} requires a store ID`, context);
  }
  if (operation === 'getPrices') {
    const validQuery = typeof options.query === 'string' && options.query.trim();
    const catalogRequest = retailer.catalogWithoutQuery && (options.query === undefined || (typeof options.query === 'string' && !options.query.trim()));
    if (!validQuery && !catalogRequest) {
      throw new GroceryError('INVALID_PARAMETERS', `${options.retailer} getPrices requires a query`, context);
    }
  }
  if (operation === 'getProduct' && (typeof options.productId !== 'string' || !options.productId.trim())) {
    throw new GroceryError('INVALID_PARAMETERS', `${options.retailer} getProduct requires a product ID`, context);
  }
  const fields = ['page', 'pageSize', 'maxPages'];
  for (let index = 0; index < fields.length; index++) {
    const field = fields[index];
    if (options[field] !== undefined && (!Number.isInteger(options[field]) || options[field] < 1 || (field === 'pageSize' && options[field] > 100))) {
      throw new GroceryError('INVALID_PARAMETERS', `${options.retailer} ${operation}: invalid ${field}`, context);
    }
  }
  if (options.city !== undefined && (typeof options.city !== 'string' || !options.city.trim())) {
    throw new GroceryError('INVALID_PARAMETERS', `${options.retailer} ${operation}: invalid city`, context);
  }
  return retailer[operation](options);
}
