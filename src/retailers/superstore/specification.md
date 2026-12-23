# Real Canadian Superstore

Website: https://www.realcanadiansuperstore.ca/ . Banner: `superstore`. Verified search, product, and stores for Winnipeg Sargent `1511`; locator also returned eight Winnipeg locations. Eggs `20812144001_EA` were $4.21 for requested `1511` and $3.93 for requested Toronto `1033` on 2026-12-21. This is evidence the requested context affects prices, but the product response did not echo either store.

Last verified: **2026-12-21, Winnipeg time**. These are undocumented browser-free JSON requests to PC Express. The public website client identifier is sent as `x-apikey`; `PC_EXPRESS_PUBLIC_API_KEY` can override it. No account, browser, cookies, or verification challenge is used. Endpoints and client identifier may change.

## Operations and requests

- Search: `POST https://api.pcexpress.ca/pcx-bff/api/v1/products/search`; `Accept: application/json`, `Content-Type: application/json`, `Site-Banner: BANNER`, `x-apikey: PUBLIC_CLIENT_IDENTIFIER`. Body: `{"storeId":"STORE_ID","banner":"BANNER","lang":"en","pickupType":"STORE","date":"DDMMYYYY","pagination":{"from":0,"size":48},"cartId":"UUID","pcId":false,"offerType":"ALL","term":"milk"}`. `from` is a zero-based page number. The API caps individual search requests at 50 results, and larger requested pages are assembled from multiple calls. The response's `pagination.totalResults` bounds pages. Sponsored entries are included and duplicate product IDs across pages are removed. Search defaults to one page; callers may request more. Empty relevance searches have unstable ordering and the service rejected requests past 25,000 results; query-free requests use [alphabetical passes](../pc-express/specification.md).
- Product: `GET https://api.pcexpress.ca/pcx-bff/api/v1/products/PRODUCT_ID?storeId=STORE_ID&banner=BANNER&lang=en&pickupType=STORE&date=DDMMYYYY`, same headers except Content-Type; no body. Example product ID `20812144001_EA`.
- Stores: `GET https://api.pcexpress.ca/pcx-bff/api/v1/pickup-locations?bannerIds=BANNER`, same headers; no body. Response is an array containing `storeId`, `name`, `address.town`, and `address.formattedAddress`. City filtering is local and case insensitive.

Search returns `results`, `pagination.totalResults`; product returns `code`, `name`, `brand`, `packageSize`, and `offers`. Example abbreviated search item:

```json
{"code":"20658152_EA","name":"Partly Skimmed Milk 2%","brand":"Beatrice","packageSize":"4 l","prices":{"price":{"value":5.94,"unit":"ea","quantity":1,"type":"REGULAR"}}}
```

For a product response the corresponding price is `offers[].price`, with the retailer's `OG` offer selected. The public one-item price is used when its quantity and unit indicate one item; the price type label does not affect the result. Member-only, comparison, and multibuy fields are not substituted for the public price. Other or ambiguous price formats become `null` and are not stored.

The requested store is sent in `storeId` and recorded as requested; neither tested search nor product response independently echoed a confirmed store. Price objects consequently do not assert a physical address. The locator returns independently listed store addresses but does not confirm which store served an individual price response. No default store is substituted. Prices are dated online observations, not guaranteed shelf or checkout prices. The adapter's Winnipeg date may be inappropriate at a date boundary for a store in another time zone.
