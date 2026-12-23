import { GroceryError } from '../../shared/utils/errors.js';
import { getCategoryHierarchy, getProduct, getStores, searchCategory } from './requests.js';
import { normalize } from './normalize.js';

const foodDepartmentNames = new Set([
  'Fruits & Vegetables',
  'Bakery',
  'Dairy & Eggs',
  'Deli & Ready Made Meals',
  'Frozen',
  'International Foods',
  'Meat & Seafood',
  'Pantry',
  'Wine',
  'Plant Based & Non Dairy',
]);

function findCategory(node, identifier) {
  if (!node || typeof node !== 'object') {
    return null;
  }
  if (String(node.identifier) === identifier) {
    return node;
  }
  const children = Array.isArray(node.children) ? node.children : [];
  for (let index = 0; index < children.length; index++) {
    const category = findCategory(children[index], identifier);
    if (category) {
      return category;
    }
  }
  return null;
}

function getFoodDepartments(hierarchy) {
  const groceryCategory = findCategory(hierarchy, '30372');
  const children = Array.isArray(groceryCategory?.children) ? groceryCategory.children : [];
  return children.filter((category) => foodDepartmentNames.has(category.displayName) && typeof category.identifier === 'string');
}

function isFoodProduct(item) {
  const categories = Array.isArray(item?.categories) ? item.categories : [];
  for (let index = 0; index < categories.length; index++) {
    const breadcrumb = categories[index]?.categoryBreadcrumb;
    if (typeof breadcrumb === 'string') {
      const parts = breadcrumb.split('/').filter(Boolean);
      if (parts[0] === 'Grocery' && foodDepartmentNames.has(parts[1])) {
        return true;
      }
    }
  }
  return false;
}

function validateResponse(response) {
  return response && Array.isArray(response.items) && Number.isInteger(response.total) && response.total >= 0;
}

function addProducts(response, storeId, firstProduct, lastProduct, products, seen) {
  for (let index = 0; index < response.items.length; index++) {
    const item = response.items[index];
    const productId = item?.sku ?? item?.productId;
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

async function collectProducts(options, query, defaultPageSize, defaultMaxPages) {
  const hierarchy = await getCategoryHierarchy(options.storeId);
  const foodDepartments = getFoodDepartments(hierarchy);
  if (foodDepartments.length === 0) {
    throw new GroceryError('UNEXPECTED_RESPONSE', 'save-on-foods returned no food departments', { retailer: 'save-on-foods', operation: 'getPrices' });
  }
  const pageSize = options.pageSize ?? defaultPageSize;
  const firstProduct = ((options.page ?? 1) - 1) * pageSize;
  const maxPages = options.maxPages ?? defaultMaxPages;
  const lastProduct = maxPages === Infinity ? Infinity : firstProduct + maxPages * pageSize;
  const products = [];
  const seen = new Set();
  for (let departmentIndex = 0; departmentIndex < foodDepartments.length; departmentIndex++) {
    const department = foodDepartments[departmentIndex];
    let skip = 0;
    let total = 0;
    do {
      const response = await searchCategory({ storeId: options.storeId, categoryId: department.identifier, query, skip, take: pageSize });
      if (!validateResponse(response)) {
        throw new GroceryError('UNEXPECTED_RESPONSE', 'save-on-foods getPrices returned an invalid category response', { retailer: 'save-on-foods', operation: 'getPrices' });
      }
      total = response.total;
      if (response.items.length === 0 && skip < total) {
        throw new GroceryError('UNEXPECTED_RESPONSE', 'save-on-foods returned an empty page before the reported end', { retailer: 'save-on-foods', operation: 'getPrices' });
      }
      addProducts(response, options.storeId, firstProduct, lastProduct, products, seen);
      skip += response.items.length;
      if (seen.size >= lastProduct) {
        return products;
      }
    } while (skip < total);
  }
  return products;
}

function formatStoreAddress(location) {
  return [location.addressLine1, location.addressLine2, location.city, location.countyProvinceState, location.postCode].filter(Boolean).join(', ');
}

export default {
  id: 'save-on-foods', name: 'Save-On-Foods',
  capabilities: { getPrices: true, getProduct: true, getStores: true, storePricing: true },
  catalogWithoutQuery: true,
  async getPrices(options) {
    if (!options.query?.trim()) {
      return collectProducts(options, '', 100, Infinity);
    }
    return collectProducts(options, options.query.trim(), 48, 1);
  },
  async getProduct(options) {
    const result = await getProduct({ storeId: options.storeId, productId: options.productId.trim() });
    if (!isFoodProduct(result)) {
      throw new GroceryError('UNEXPECTED_RESPONSE', 'save-on-foods getProduct returned a non-food product', { retailer: 'save-on-foods', operation: 'getProduct' });
    }
    const normalized = normalize(result, options.storeId, 'getProduct');
    if (normalized.productId !== options.productId.trim()) {
      throw new GroceryError('UNEXPECTED_RESPONSE', 'save-on-foods getProduct returned a different product', { retailer: 'save-on-foods', operation: 'getProduct' });
    }
    return normalized;
  },
  async getStores({ city }) {
    const result = await getStores();
    if (!result || !Array.isArray(result.items)) {
      throw new GroceryError('UNEXPECTED_RESPONSE', 'save-on-foods getStores returned an invalid location list', { retailer: 'save-on-foods', operation: 'getStores' });
    }
    return result.items.filter((location) => !city || location.city?.toLowerCase() === city.toLowerCase()).map((location) => ({
      retailer: 'save-on-foods', storeId: String(location.retailerStoreId), name: location.name,
      city: location.city ?? null, address: formatStoreAddress(location),
    }));
  },
};

export { foodDepartmentNames, isFoodProduct };
