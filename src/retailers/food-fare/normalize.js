import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';

export function normalize(item, storeId) {
  if (!item || typeof item.name !== 'string') {
    throw new GroceryError('UNEXPECTED_RESPONSE', 'food-fare getPrices returned an invalid product', { retailer: 'food-fare', operation: 'getPrices' });
  }
  const validPrice = typeof item.actualPrice === 'number' && Number.isFinite(item.actualPrice) && item.actualPrice >= 0;
  const validDivider = Number.isInteger(item.actualPriceDivider) && item.actualPriceDivider > 0;
  const validReferencePrice = typeof item.suggestedPrice === 'number' && Number.isFinite(item.suggestedPrice) && item.suggestedPrice >= 0;
  let priceUnit = 'each';
  if (item.weightProfile) {
    priceUnit = item.weightProfile.abbrv || null;
  }
  return {
    date: getDate(), retailer: 'food-fare', store: storeId, storeAddress: null,
    productName: [item.brand, item.name, item.size].filter(Boolean).join(' '),
    productPrice: validPrice && validDivider ? item.actualPrice / item.actualPriceDivider : null,
    productId: item.id == null ? null : String(item.id),
    priceUnit,
    referencePrice: validReferencePrice ? item.suggestedPrice : null,
    offerQuantity: validPrice && validDivider && item.actualPriceDivider > 1 ? item.actualPriceDivider : null,
    offerPrice: validPrice && validDivider && item.actualPriceDivider > 1 ? item.actualPrice : null,
  };
}
