import { runRetailer } from './retailer-service.js';
export async function getStores(options) {
  return runRetailer('getStores', options);
}
