import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';

function getPrice(value) {
  const price = Number(value);
  if (Number.isFinite(price) && price >= 0) {
    return price;
  }
  return null;
}

function getVariant(item) {
  if (Array.isArray(item?.variants) && item.variants.length > 0) {
    return item.variants[0];
  }
  return item;
}

function getPriceUnit(variant) {
  const measurement = variant?.unit_price_measurement;
  const measuredUnit = measurement?.measured_type ?? measurement?.quantity_unit;
  if (typeof measuredUnit === 'string' && measuredUnit) {
    return measuredUnit.toLowerCase();
  }
  return 'each';
}

export function normalize(item, storeId, operation = 'getPrices') {
  const variant = getVariant(item);
  const productId = item?.handle;
  const productName = item?.title ?? item?.name;
  if (!item || typeof productId !== 'string' || !productId || typeof productName !== 'string' || !productName || !variant) {
    throw new GroceryError('UNEXPECTED_RESPONSE', `giant-tiger ${operation} returned an invalid product`, { retailer: 'giant-tiger', operation });
  }
  const productPrice = getPrice(variant.price);
  const compareAtPrice = getPrice(variant.compare_at_price);
  return {
    date: getDate(), retailer: 'giant-tiger', store: storeId, storeAddress: null,
    productName, productPrice, productId,
    priceUnit: getPriceUnit(variant),
    referencePrice: compareAtPrice !== null && (productPrice === null || compareAtPrice > productPrice) ? compareAtPrice : null,
    offerQuantity: null, offerPrice: null,
  };
}
