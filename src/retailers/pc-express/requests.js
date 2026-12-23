import { randomUUID } from 'node:crypto';
import { request } from '../../shared/requests/request.js';
import { getRetailerDate } from '../../shared/utils/dates.js';

const baseUrl = 'https://api.pcexpress.ca/pcx-bff/api/v1/';

function headers(banner) {
  return { Accept: 'application/json', 'x-apikey': process.env.PC_EXPRESS_PUBLIC_API_KEY ?? 'C1xujSegT5j3ap3yexJjqhOfELwGKYvz', 'Site-Banner': banner };
}

function parameters(banner, storeId) {
  return { storeId, banner, lang: 'en', pickupType: 'STORE', date: getRetailerDate() };
}

export async function search({ retailer, banner, storeId, query, page, pageSize, cartId = randomUUID(), sort }) {
  const requestSize = Math.min(pageSize, 50);
  const start = (page - 1) * pageSize;
  const firstPage = Math.floor(start / requestSize);
  const skip = start % requestSize;
  const requestCount = Math.ceil((skip + pageSize) / requestSize);
  const results = [];
  let response;
  for (let index = 0; index < requestCount; index++) {
    const result = await request({
      url: `${baseUrl}products/search`, method: 'POST', headers: headers(banner), retailer, operation: 'getPrices',
      body: { ...parameters(banner, storeId), pagination: { from: firstPage + index, size: requestSize }, cartId, pcId: false, offerType: 'ALL', term: query, ...(sort ? { sort } : {}) },
    });
    if (!Array.isArray(result.results) || !Number.isFinite(result.pagination?.totalResults)) {
      return result;
    }
    if (requestCount === 1 && skip === 0 && pageSize <= 50) {
      return result;
    }
    if (!response) {
      response = result;
    }
    results.push(...result.results);
    if (result.results.length === 0 || (firstPage + index + 1) * requestSize >= result.pagination.totalResults) {
      return { ...response, results: results.slice(skip, skip + pageSize) };
    }
  }
  return { ...response, results: results.slice(skip, skip + pageSize) };
}

export async function product({ retailer, banner, storeId, productId }) {
  const url = new URL(`${baseUrl}products/${encodeURIComponent(productId)}`);
  url.search = new URLSearchParams(parameters(banner, storeId)).toString();
  return request({ url, headers: headers(banner), retailer, operation: 'getProduct' });
}

export async function stores({ retailer, banner }) {
  const url = new URL(`${baseUrl}pickup-locations`);
  url.searchParams.set('bannerIds', banner);
  return request({ url, headers: headers(banner), retailer, operation: 'getStores' });
}
