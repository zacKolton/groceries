import { request } from '../../shared/requests/request.js';

export async function search({ storeId, query, page, pageSize }) {
  return request({
    url: `https://shop.foodfare.com/s/${encodeURIComponent(storeId)}/api/b/`, method: 'POST',
    headers: { Accept: 'application/json' }, body: { q: query, ps: pageSize, pn: page },
    retailer: 'food-fare', operation: 'getPrices',
  });
}
