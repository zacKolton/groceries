# Giant Tiger adapter

## Source

Giant Tiger's grocery collection is a public Shopify collection at
`/collections/grocery`. The adapter uses the site's public Algolia
`shopify_products` index with the `collections:grocery` facet for both
catalog traversal and query searches.

## Requests

- `getPrices` without a query sends an empty Algolia query and follows every
  reported grocery page, so no user search query is required.
- Query searches use the same Algolia index with the `collections:grocery`
  facet.
- `getProduct` requests `/products/<handle>.js`.
- `getStores` returns the seven Winnipeg locations listed by Giant Tiger's
  official store directory.

## Pricing scope

The Shopify catalog exposes Giant Tiger's online/base price. It does not expose
store-specific prices or store inventory through the public collection feed, so
`storePricing` is `false`. Physical Winnipeg store IDs are accepted to preserve
the library's store-scoped request contract, but the resulting price is the
online/base price and is not evidence of that store's shelf price or stock.

Product IDs are Shopify handles. Product variants are not separate normalized
records; the first variant is used because grocery products are normally
single-variant items.
