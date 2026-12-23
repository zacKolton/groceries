import { getDate } from '../../shared/utils/dates.js';
import { GroceryError } from '../../shared/utils/errors.js';

export function normalize(product, { retailer, storeId, operation }) {
  if (!product || typeof product.name !== 'string') {
    throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer} ${operation} returned an invalid product`, { retailer, operation });
  }
  const searchOffer = !product.sellerId && (!product.offerType || product.offerType === 'OG') && !product.hasMultipleOffers ? product.prices : null;
  const offer = searchOffer ?? product.offers?.find((item) => !item.sellerId && item.offerType === 'OG');
  const price = offer?.price;
  const validPrice = price && typeof price.value === 'number' && Number.isFinite(price.value) && price.value >= 0 && price.quantity === 1 && (price.unit === 'ea' || price.unit === 'EA');
  return {
    date: getDate(), retailer, store: storeId, storeAddress: null,
    productName: [product.brand, product.name, product.packageSize].filter(Boolean).join(' '),
    productPrice: validPrice ? price.value : null,
    productId: product.code == null ? null : String(product.code),
    priceUnit: validPrice ? 'each' : null,
    referencePrice: null,
    offerQuantity: null,
    offerPrice: null,
  };
}
