import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';
import { pricingWarehouseId } from './requests.js';

function getNumber(value) {
  const number = Number(value);
  if (Number.isFinite(number) && number >= 0) {
    return number;
  }
  return null;
}

function getFirstNumber(values) {
  if (!Array.isArray(values)) {
    return null;
  }
  for (let index = 0; index < values.length; index++) {
    const number = getNumber(values[index]);
    if (number !== null) {
      return number;
    }
  }
  return null;
}

function getCatalogPrice(item) {
  const rollupValues = item?.variantRollupValues ?? {};
  const candidates = [
    rollupValues[`inventory(${pricingWarehouseId}, price)`],
    rollupValues.price,
  ];
  for (let index = 0; index < candidates.length; index++) {
    const price = getFirstNumber(candidates[index]);
    if (price !== null) {
      return price;
    }
  }
  return null;
}

function getCatalogReferencePrice(item, productPrice) {
  const rollupValues = item?.variantRollupValues ?? {};
  const referencePrice = getFirstNumber(rollupValues.originalPrice);
  if (referencePrice !== null && (productPrice === null || referencePrice > productPrice)) {
    return referencePrice;
  }
  return null;
}

function getDescription(item) {
  const descriptions = Array.isArray(item?.descriptions) ? item.descriptions : [];
  for (let index = 0; index < descriptions.length; index++) {
    const description = descriptions[index]?.object?.shortDescription;
    if (typeof description === 'string' && description.trim()) {
      return description.trim();
    }
  }
  return null;
}

function getProductDescription(productData, childData) {
  return getDescription(childData) ?? getDescription(productData);
}

function getUnit(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  const units = {
    kilogram: 'kg',
    kilograms: 'kg',
    gram: 'g',
    grams: 'g',
    litre: 'l',
    litres: 'l',
    liter: 'l',
    liters: 'l',
    millilitre: 'ml',
    millilitres: 'ml',
    milliliter: 'ml',
    milliliters: 'ml',
    each: 'each',
    ea: 'each',
  };
  return units[normalized] ?? null;
}

function getProductUnit(productData, childData) {
  return getUnit(childData?.uom) ?? getUnit(productData?.uom);
}

function getCategoryNames(item) {
  const categories = item?.product?.categories;
  if (!Array.isArray(categories)) {
    return [];
  }
  return categories.filter((category) => typeof category === 'string');
}

export function isFoodProduct(item) {
  const categoryNames = getCategoryNames(item);
  const groceryCategory = categoryNames.some((category) => category === 'Grocery & Household' || category.startsWith('Grocery & Household > '));
  const householdCategory = categoryNames.some((category) => category.startsWith('Grocery & Household > Household Products'));
  return groceryCategory && !householdCategory;
}

export function normalizeCatalog(item, storeId, operation = 'getPrices') {
  const productId = item?.id ?? item?.product?.id;
  const productName = item?.product?.title;
  if (!item || (productId === undefined || productId === null || String(productId) === '') || typeof productName !== 'string' || !productName.trim()) {
    throw new GroceryError('UNEXPECTED_RESPONSE', `costco ${operation} returned an invalid catalog product`, { retailer: 'costco', operation });
  }
  const productPrice = getCatalogPrice(item);
  return {
    date: getDate(), retailer: 'costco', store: storeId, storeAddress: null,
    productName: productName.trim(), productPrice, productId: String(productId),
    priceUnit: null, referencePrice: getCatalogReferencePrice(item, productPrice), offerQuantity: null, offerPrice: null,
  };
}

export function normalizeProduct(details, storeId, operation = 'getProduct') {
  const productData = details?.productData;
  if (!productData || (productData.id === undefined || productData.id === null || String(productData.id) === '')) {
    throw new GroceryError('UNEXPECTED_RESPONSE', `costco ${operation} returned an invalid product page`, { retailer: 'costco', operation });
  }
  const childItems = Array.isArray(productData.childCatalogData) ? productData.childCatalogData : [];
  const selectedItemId = String(details.selectedChildItemNumber ?? details.priceInfo?.id ?? '');
  let childData = childItems.length > 0 ? childItems[0] : productData;
  for (let index = 0; index < childItems.length; index++) {
    if (String(childItems[index]?.id ?? '') === selectedItemId) {
      childData = childItems[index];
    }
  }
  const displayPrice = details.priceInfo?.displayPrice ?? {};
  const productPrice = getNumber(displayPrice.deliveredPrice ?? displayPrice.onlinePrice);
  const onlinePrice = getNumber(displayPrice.onlinePrice);
  return {
    date: getDate(), retailer: 'costco', store: storeId, storeAddress: null,
    productName: getProductDescription(productData, childData), productPrice,
    productId: String(productData.id), priceUnit: getProductUnit(productData, childData),
    referencePrice: onlinePrice !== null && (productPrice === null || onlinePrice > productPrice) ? onlinePrice : null,
    offerQuantity: null, offerPrice: null,
  };
}

export function extractProductDetails(html) {
  if (typeof html !== 'string') {
    return null;
  }
  let decodedFlightData = '';
  const scripts = html.match(/<script>([\s\S]*?)<\/script>/g) ?? [];
  for (let index = 0; index < scripts.length; index++) {
    const script = scripts[index];
    const pushMarker = 'self.__next_f.push([1,';
    const pushIndex = script.indexOf(pushMarker);
    if (pushIndex >= 0) {
      const encodedStart = pushIndex + pushMarker.length;
      const encodedText = script.slice(encodedStart);
      const encodedEnd = encodedText.lastIndexOf('])');
      if (encodedEnd >= 0) {
        try {
          decodedFlightData += JSON.parse(encodedText.slice(0, encodedEnd));
        } catch (error) {
          decodedFlightData += '';
        }
      }
    }
  }
  const marker = '"productDetailsData":';
  const markerIndex = decodedFlightData.indexOf(marker);
  if (markerIndex < 0) {
    return null;
  }
  const objectStart = decodedFlightData.indexOf('{', markerIndex + marker.length);
  if (objectStart < 0) {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  let objectEnd = -1;
  let index = objectStart;
  while (index < decodedFlightData.length && objectEnd < 0) {
    const character = decodedFlightData[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (character === '\\') {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
    } else if (character === '"') {
      inString = true;
    } else if (character === '{') {
      depth++;
    } else if (character === '}') {
      depth--;
      if (depth === 0) {
        objectEnd = index;
      }
    }
    index++;
  }
  if (objectEnd < 0) {
    return null;
  }
  try {
    return JSON.parse(decodedFlightData.slice(objectStart, objectEnd + 1));
  } catch (error) {
    return null;
  }
}
