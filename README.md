# Grocery Price Intelligence

A reusable Node.js library for retrieving retailer-direct Canadian grocery listings and storing dated price observations in SQLite. It has no server, user interface, accounts, or third-party price feeds. Store identifiers are strings, and dates use `America/Winnipeg`.

## Installation and database

Install Node.js 22.13 or newer, then run `npm install` (there are no third-party packages). Node's built-in SQLite module is experimental in some Node releases and may print a warning. Importing `src/index.js` automatically creates `data/grocery-prices.sqlite` and its schema. Set `GROCERY_DATABASE_PATH` before starting Node to choose another database path or `:memory:`. The database is local and ignored by Git.

## Supported retailers

| Retailer ID | Search | Product | Stores | Scope |
| --- | --- | --- | --- | --- |
| `superstore` | Yes | Yes | Yes | Requested PC Express store |
| `no-frills` | Yes | Yes | Yes | Requested PC Express store |
| `wholesale-club` | Yes | Yes | Yes | Requested PC Express store |
| `food-fare` | Yes | No | Five listed Winnipeg locations | Requested store catalog |
| `safeway` | Yes | Yes | Yes | Requested Safeway store |
| `sobeys` | Yes | Yes | Yes | Requested Sobeys store |
| `freshco` | Yes | Yes | Yes | Requested FreshCo store |
| `walmart` | Yes | No | Winnipeg directory | Requested Walmart store's food catalog |
| `save-on-foods` | Yes | Yes | Yes | Requested Save-On-Foods store's food catalog |
| `iga` | Yes | Yes | Yes | Requested IGA.ca store |
| `giant-tiger` | Yes | Yes | Winnipeg directory | Grocery collection with online/base prices |
| `costco` | Yes | Yes | Winnipeg directory | Costco Grocery catalog with online/base prices |

All price requests require a store ID. No store is silently substituted. PC Express and Food Fare price responses do not independently confirm the requested store; Safeway, Sobeys, and FreshCo product records include the store ID. `storeAddress` is `null` on price records. `getStores` returns separately listed store addresses. Food Fare's five locations are a static, verified list, not a complete live directory. Retailer response contracts may change.

On 2026-12-21, direct requests verified search, product and store listing for the three PC Express banners, and Food Fare search for two Winnipeg stores; both search integrations returned multiple pages. Superstore eggs returned different prices at Winnipeg `1511` and Toronto `1033`. Food Fare's banana milk item had different listed prices across two stores, but prior observations found inconsistent barcodes for that internal ID; product identity is unresolved. Store selection and observations are detailed in each adapter's `specification.md`.

On 2026-12-22, Safeway, Sobeys, and FreshCo search, product lookup, and store listing were verified through the search service used by their websites. Their public promotional prices and base prices require separate interpretation; see the [Safeway specification](src/retailers/safeway/specification.md), [Sobeys specification](src/retailers/sobeys/specification.md), and [FreshCo specification](src/retailers/freshco/specification.md).

Walmart uses its public browse sitemap and rendered grocery category pages. Omitting `query` traverses food-category pages without a search query and filters out non-food departments. Walmart product pages currently trigger an automated-access verification response for browser-free requests, so product lookup remains disabled; the location and access-control limitations are documented in the [Walmart specification](src/retailers/walmart/specification.md).

Save-On-Foods uses its public storefront gateway. Omitting `query` loads the store's category hierarchy and pages the food departments directly, excluding health, beauty, household, pet, floral, garden and baby-care departments. Store discovery and product lookup are supported; see the [Save-On-Foods specification](src/retailers/save-on-foods/specification.md).

IGA uses its public Algolia catalog. Omitting `query` follows the catalog cursor without a search query. The IGA.ca store directory currently covers Quebec and New Brunswick; it does not return Winnipeg locations. IGA West's separate Winnipeg site is not treated as the same catalog source; see the [IGA specification](src/retailers/iga/specification.md).

Giant Tiger uses the public Algolia index behind its Shopify grocery collection. Omitting `query` sends an empty grocery-catalog query and follows all reported pages without a user search query. Its public catalog does not expose store-specific prices or stock; the adapter returns online/base prices while accepting the official Winnipeg store IDs. See the [Giant Tiger specification](src/retailers/giant-tiger/specification.md).

Costco uses Costco Canada's public GRS catalog endpoint for the `grocery-household` category. Omitting `query` follows every catalog page without a search query and excludes category paths under `Household Products`. Costco's public catalog prices come from online pricing warehouse `894`, not the requested warehouse's shelf feed, so the adapter returns online/base prices while accepting the official Winnipeg warehouse IDs. See the [Costco specification](src/retailers/costco/specification.md).

Red River Co-op, Young's Market, Lucky Supermarket, and Seafood City remain unimplemented and unverified for browser-free, retailer-direct Winnipeg-store price collection. Prior checks encountered access denials, verification challenges, rate limiting, or did not establish store context. See [additional retailer findings](src/retailers/unverified.md) for individual outcomes and research limitations.

## Usage

```js
import { getRetailers, getStores, getPrices, getProduct, savePrices, getPriceHistory } from './src/index.js';

console.log(getRetailers());
const stores = await getStores({ retailer: 'superstore', city: 'Winnipeg' });
const prices = await getPrices({ retailer: 'superstore', storeId: '1511', query: 'milk' });
const product = await getProduct({ retailer: 'superstore', storeId: '1511', productId: '20812144001_EA' });
await savePrices(prices);
if (prices.length > 0 && prices[0].productId) {
  const history = await getPriceHistory({ retailer: 'superstore', store: '1511', productId: prices[0].productId });
  console.log(history);
}
console.log(stores, product);
```

`getPrices` defaults to one page. Use positive integer `page`, `pageSize` (maximum 100), and `maxPages` to control paging, for example `getPrices({ retailer: 'food-fare', storeId: '1000-1053', query: 'eggs', pageSize: 20, maxPages: 3 })`. These are bounded requests; changing listings and sponsored results can affect pagination consistency. Retrieval never writes to the database. Unknown or ambiguous public prices are returned as `null`; `savePrices` and `savePrice` skip those observations and return the number saved. Prices are in Canadian dollars, not guaranteed current or checkout prices. Food Fare responses can include out-of-stock items; stock is not represented in the normalized format.

For any supported retailer, omit `query` to retrieve the selected store's visible product catalog, for example `await getPrices({ retailer: 'food-fare', storeId: '1000-1053' })`. Safeway, Sobeys, and FreshCo follow a browse cursor and default to 1,000 products per request; Food Fare follows numbered pages and defaults to 100; Walmart follows its grocery browse sitemap and category pages; Save-On-Foods follows its food-department hierarchy and defaults to 100. Set `pageSize` (maximum 100), `page`, and `maxPages` to request a bounded portion; reaching a later cursor page requires traversing earlier cursors. Catalogs may contain out-of-stock items and ambiguous prices. Products can change during retrieval, so the result is not a guaranteed point-in-time snapshot. Safeway, Sobeys and FreshCo apply their visibility and non-mass-offer filters; Walmart and Save-On-Foods exclude non-food department paths.

Superstore, No Frills, and Wholesale Club use alphabetical search passes because PC Express empty searches have unstable relevance ordering. Full requests check the collected distinct-product count against the retailer's reported count and raise `INCOMPLETE_CATALOG` if it falls short. Their catalogs can require many requests, and weighted or otherwise ambiguous prices are null. See [PC Express catalog traversal](src/retailers/pc-express/specification.md) for limitations. Walmart uses its grocery browse sitemap and category pages for the same no-query catalog operation; it does not use a search query for that path.

`savePrice(price)` and `savePrices(prices)` update an existing observation for the same date, retailer, store, and product ID. If the ID is missing, the product name is the fallback; null stores form their own scope. A batch is transactional. Do not mix name-only and identified observations assuming they will merge.

Prices include `priceUnit`, `referencePrice`, `offerQuantity`, and `offerPrice` when available. For Food Fare, `productPrice` is the advertised rate calculated as `actualPrice / actualPriceDivider`. An offer of 2 for $5 is stored as `productPrice: 2.5`, `priceUnit: 'each'`, `offerQuantity: 2`, and `offerPrice: 5`; `referencePrice` preserves the separate reference amount. Weighted items use the retailer's unit, such as `kg`, instead of an assumed package price. Multi-buy rates, coupons, and other discounts do not establish the final payable price. Older database records are preserved during the automatic schema upgrade; their newly added fields are `null`, and Food Fare prices collected before this calculation changed are not automatically corrected.

`getStoredPrices`, `getPriceHistory`, `searchStoredPrices`, and `getLatestPrices` accept optional `retailer`, `store`, `productId`, `productName`, `date`, `startDate`, and `endDate` filters; name filtering is a literal case-insensitive substring. Passing `store: null` selects records with no store. `getLatestPrices` selects the most recent observation per retailer, store, and product within the filters. `comparePrices({ productName: 'Dairyland 2% Milk 4 L' })` returns latest records with that exact name, preserving retailer, store, and date. Identical names do not establish identical products; different sizes and brands are not automatically matched.

Errors are `GroceryError` instances with a `code`, `retailer`, `operation`, and (for HTTP errors) `status`. The request layer spaces requests per host, retries limited transient errors and short `Retry-After` delays, but does not retry access denials.

## Collection and tests

```sh
npm run collect -- --retailer superstore --store 1511 --query milk
npm run collect -- --retailer food-fare --store 1000-1053 --query eggs --page-size 20 --max-pages 3
npm run collect -- --retailer freshco --store 8955
npm test
```

The collection command logs the operation, requested store, counts, elapsed time and any error. Standard tests use sanitized fixtures and do not contact retailers.

## Structure and adding a retailer

`src/index.js` exports the public functions. `src/services` validates and dispatches operations; `src/retailers` contains retailer adapters and shared PC Express logic; `src/shared` holds HTTP, errors, dates and logging; `src/database` manages SQLite; `scripts` contains collection; `tests` contains offline tests and fixtures.

Add a retailer folder with an adapter exposing `id`, `name`, verified `capabilities`, and supported `getPrices`, `getProduct`, and `getStores` methods. Normalize observations to the existing fields, register the adapter in `src/retailers/index.js`, add sanitized fixtures and tests, and document requests, verification and limitations in `specification.md`. Keep retailer-specific details in the adapter.
