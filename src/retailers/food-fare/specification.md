# Food Fare

Website: https://foodfare.com/ and https://shop.foodfare.com/ . Last verified: **2026-12-21, Winnipeg time**. Search and multiple pages work without a browser, account, cookies, or challenge. Store discovery returns the five known Winnipeg locations from a local list derived from retailer location pages, not a live complete directory. Individual product lookup is not implemented.

`POST https://shop.foodfare.com/s/STORE_ID/api/b/` with `Accept: application/json` and `Content-Type: application/json`. Example request body: `{"q":"milk","ps":5,"pn":1}`. A store ID is required; `pn` is one-based and `ps` is page size. Omitting a query from `getPrices` sends `q: ""` and retrieves all pages by default, with a page size of 100; `page`, `pageSize`, and `maxPages` can bound the request. On 2026-12-22, a full retrieval for `1000-1053` returned 8,249 distinct products. The response has `code: 0`, `totalCount`, and `items`; pages stop at the count or an empty page. An unexpectedly empty catalog page before the reported end is an error. Identifiers are `items[].id` and results are deduplicated across pages by ID, falling back to name. Listings may change during traversal and are not a point-in-time snapshot.

Example abbreviated response:

```json
{"code":0,"totalCount":1,"items":[{"id":"INV-1000-31362","name":"MILK BANANA","brand":"MILK 2 GO","size":"473 ML","actualPrice":2.99,"actualPriceDivider":1}]}
```

The adapter calculates the advertised unit price as `actualPrice / actualPriceDivider` when the price is nonnegative and the divider is a positive integer. It preserves the retailer's `suggestedPrice` as `referencePrice`. When the divider is greater than one, it records the original divider as `offerQuantity` and `actualPrice` as `offerPrice`; the calculated price is the offer's per-item rate, not a guarantee that one item will cost that amount. For weighted products, `priceUnit` comes from `weightProfile.abbrv` (for example `kg` or `100g`), rather than representing a package. Other products use `each`. Missing or invalid prices or dividers return `null`. Results may include out-of-stock items; coupons and other discounts are not reflected in a guaranteed final price. Default search is one page; callers may request more.

For example, Mitchells beef pie returned `actualPrice: 5`, `actualPriceDivider: 2`, and `suggestedPrice: 2.99`. The adapter records an advertised rate of $2.50 each, an offer of 2 for $5, and a $2.99 reference price. These observations do not establish checkout terms for every multi-buy offer.

The path contains the **requested** store code; the tested response did not independently echo or confirm a physical store. Price records therefore use a null address. The location list maps `1000-1050` Silver Heights, `1000-1053` 905 Portage, `1000-1051` Cavalier, `1000-1052` Lilac, and `1000-1058` Maryland, all Winnipeg. On 2026-12-21, requests for `1000-1050` and `1000-1053` returned the same internal banana milk item ID and name at $2.49 and $2.99 respectively. Earlier research found differing scan codes for this item, so its cross-store identity is unresolved; the difference is not a verified like-for-like comparison. Listings are not guaranteed shelf or checkout prices.
