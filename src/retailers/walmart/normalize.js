import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';

function parseMoney(value) {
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
  const amount = Number(match[0]);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function getCurrentPrice(item) {
  const priceInfo = item.priceInfo ?? {};
  const candidates = [item.price, priceInfo.currentPrice?.price, priceInfo.linePrice, priceInfo.price, priceInfo.itemPrice];
  for (let index = 0; index < candidates.length; index++) {
    const price = parseMoney(candidates[index]);
    if (price !== null) {
      return price;
    }
  }
  return null;
}

function getReferencePrice(item, productPrice) {
  const referencePrice = parseMoney(item.priceInfo?.wasPrice);
  if (referencePrice !== null && (productPrice === null || referencePrice > productPrice)) {
    return referencePrice;
  }
  return null;
}

function getPriceUnit(item) {
  const salesUnit = item.salesUnitType ?? item.salesUnit;
  if (typeof salesUnit !== 'string' || !salesUnit) {
    return null;
  }
  return salesUnit.toLowerCase() === 'each' ? 'each' : salesUnit.toLowerCase();
}

export function normalize(item, storeId, operation = 'getPrices') {
  const productId = item?.usItemId ?? item?.id;
  if (!item || typeof item.name !== 'string' || (productId === undefined || productId === null || String(productId) === '')) {
    throw new GroceryError('UNEXPECTED_RESPONSE', `walmart ${operation} returned an invalid product`, { retailer: 'walmart', operation });
  }
  const productPrice = getCurrentPrice(item);
  return {
    date: getDate(), retailer: 'walmart', store: storeId, storeAddress: null,
    productName: item.name, productPrice,
    productId: String(productId), priceUnit: getPriceUnit(item),
    referencePrice: getReferencePrice(item, productPrice), offerQuantity: null, offerPrice: null,
  };
}
