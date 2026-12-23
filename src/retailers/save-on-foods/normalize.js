import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';

function getPrice(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const match = value.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!match) {
    return null;
  }
  const price = Number(match[0]);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

function getPriceUnit(item) {
  const unit = item.unitOfPrice?.abbreviation ?? item.unitOfMeasure?.abbreviation ?? item.sellBy;
  if (typeof unit !== 'string' || !unit) {
    return null;
  }
  return unit.toLowerCase() === 'ea' || unit.toLowerCase() === 'each' ? 'each' : unit.toLowerCase();
}

export function normalize(item, storeId, operation = 'getPrices') {
  const productId = item?.sku ?? item?.productId;
  if (!item || typeof item.name !== 'string' || productId === undefined || productId === null || String(productId) === '') {
    throw new GroceryError('UNEXPECTED_RESPONSE', `save-on-foods ${operation} returned an invalid product`, { retailer: 'save-on-foods', operation });
  }
  const productPrice = getPrice(item.priceNumeric ?? item.price);
  const referencePrice = getPrice(item.wasPriceNumeric ?? item.wasPrice);
  return {
    date: getDate(), retailer: 'save-on-foods', store: storeId, storeAddress: null,
    productName: item.name, productPrice,
    productId: String(productId), priceUnit: getPriceUnit(item),
    referencePrice: referencePrice !== null && (productPrice === null || referencePrice > productPrice) ? referencePrice : null,
    offerQuantity: null, offerPrice: null,
  };
}
