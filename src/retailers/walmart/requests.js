import { requestText } from '../../shared/requests/request.js';

const retailer = 'walmart';
const baseUrl = 'https://www.walmart.ca';
const browseSitemapUrl = `${baseUrl}/sitemap-browse-en0.xml.gz`;
const searchUrl = `${baseUrl}/en/search`;
const foodCategorySlugs = new Set([
  'bread-bakery',
  'bulk-grocery-foods',
  'dairy-eggs',
  'deli-fresh-prepared-meals',
  'drinks',
  'frozen-food',
  'fruits-vegetables',
  'ingredient-wise',
  'international-foods',
  'meat-seafood-alternatives',
  'pantry-food',
  'snacks-candy',
  'seasonal-holidays',
]);

const storePostalCodes = {
  '1204': 'R2J2M8',
  '3107': 'R2C3B4',
  '3116': 'R3E3P8',
  '3117': 'R3K2G6',
  '3118': 'R2V4J6',
  '3119': 'R2M5E6',
};

function getHeaders(storeId) {
  const headers = {
    Accept: 'text/html,application/xhtml+xml',
    'Accept-Language': 'en-CA,en;q=0.9',
    Referer: `${baseUrl}/en/cp/grocery/10019`,
    'User-Agent': 'Mozilla/5.0 (compatible; GroceryPriceIntelligence/1.0)',
  };
  const postalCode = storePostalCodes[storeId];
  if (postalCode) {
    headers.Cookie = `walmart.nearestPostalCode=${postalCode}; defaultNearestStoreId=${storeId}; deliveryCatchment=${storeId}; wmt.c=0`;
  }
  return headers;
}

function getPageUrl(url, page, storeId) {
  const pageUrl = new URL(url);
  pageUrl.searchParams.set('page', String(page));
  pageUrl.searchParams.set('pickupStore', storeId);
  pageUrl.searchParams.set('deliveryStore', storeId);
  const postalCode = storePostalCodes[storeId];
  if (postalCode) {
    pageUrl.searchParams.set('postalCode', postalCode);
  }
  return pageUrl.toString();
}

function getCategorySlug(url) {
  const pathSegments = new URL(url).pathname.split('/').filter(Boolean);
  const groceryIndex = pathSegments.indexOf('grocery');
  return groceryIndex >= 0 ? pathSegments[groceryIndex + 1] : null;
}

function getCategoryId(url) {
  const pathSegments = new URL(url).pathname.split('/').filter(Boolean);
  return pathSegments.at(-1) ?? null;
}

function isFoodCategoryUrl(url) {
  return url.includes('/en/browse/grocery/') && foodCategorySlugs.has(getCategorySlug(url));
}

function parseSitemapUrls(xml) {
  const urls = [];
  const matches = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)];
  for (let index = 0; index < matches.length; index++) {
    const match = matches[index];
    const url = match[1].replace(/\?.*$/, '');
    if (isFoodCategoryUrl(url)) {
      urls.push(url);
    }
  }
  const categoryIds = urls.map((url) => getCategoryId(url));
  return urls.filter((url, index) => !categoryIds.some((categoryId, otherIndex) => otherIndex !== index && categoryId.startsWith(`${categoryIds[index]}_`)));
}

function extractNextData(html) {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) {
    return null;
  }
  try {
    return JSON.parse(match[1]);
  } catch (error) {
    return null;
  }
}

function getSearchResult(html) {
  const data = extractNextData(html);
  const initialData = data?.props?.pageProps?.initialData;
  const searchResult = initialData?.searchResult;
  if (!searchResult || !Array.isArray(searchResult.itemStacks)) {
    return null;
  }
  const locationStoreId = initialData?.pageMetadata?.location?.storeId;
  const items = [];
  for (let stackIndex = 0; stackIndex < searchResult.itemStacks.length; stackIndex++) {
    const stack = searchResult.itemStacks[stackIndex];
    const stackItems = Array.isArray(stack?.items) ? stack.items : Array.isArray(stack?.itemsV2) ? stack.itemsV2 : [];
    for (let itemIndex = 0; itemIndex < stackItems.length; itemIndex++) {
      items.push(stackItems[itemIndex]);
    }
  }
  return {
    items,
    totalCount: Number(searchResult.aggregatedCount),
    maxPage: Number(searchResult.paginationV2?.maxPage),
    pageSize: Number(searchResult.paginationV2?.pageProperties?.ps),
    locationStoreId: locationStoreId == null ? null : String(locationStoreId),
  };
}

function validatePageResult(result, storeId) {
  return result && Number.isFinite(result.totalCount) && Number.isInteger(result.maxPage) && result.maxPage >= 1 && Number.isInteger(result.pageSize) && result.pageSize >= 1 && result.locationStoreId === storeId;
}

export async function getCategoryUrls() {
  const xml = await requestText({ url: browseSitemapUrl, headers: getHeaders(''), retailer, operation: 'getPrices' });
  return parseSitemapUrls(xml);
}

export async function browse({ url, page, storeId }) {
  const html = await requestText({ url: getPageUrl(url, page, storeId), headers: getHeaders(storeId), retailer, operation: 'getPrices' });
  const result = getSearchResult(html);
  return { ...result, valid: validatePageResult(result, storeId) };
}

export async function search({ query, page, storeId }) {
  const url = new URL(searchUrl);
  url.searchParams.set('q', query);
  url.searchParams.set('page', String(page));
  url.searchParams.set('pickupStore', storeId);
  url.searchParams.set('deliveryStore', storeId);
  const postalCode = storePostalCodes[storeId];
  if (postalCode) {
    url.searchParams.set('postalCode', postalCode);
  }
  const html = await requestText({ url: url.toString(), headers: getHeaders(storeId), retailer, operation: 'getPrices' });
  const result = getSearchResult(html);
  return { ...result, valid: validatePageResult(result, storeId) };
}

export { foodCategorySlugs };
