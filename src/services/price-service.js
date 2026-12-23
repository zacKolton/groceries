import { runRetailer } from './retailer-service.js';
export async function getPrices(options) {
  return runRetailer('getPrices', options);
}
export async function getProduct(options) {
  return runRetailer('getProduct', options);
}
