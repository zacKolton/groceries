# IGA adapter

## Source

IGA's public product pages use the Algolia application `L0APUSIH50` and the
`dxp_product_en` index. The adapter uses the browser-shipped search-only key,
with `IGA_PUBLIC_SEARCH_KEY` available as an override.

## Requests

- `getPrices` with a query uses `POST /1/indexes/dxp_product_en/query`.
- `getPrices` without a query uses Algolia's `browse` endpoint and follows its
  cursor until the requested page bound is reached.
- `getProduct` uses `GET /1/indexes/dxp_product_en/<article>_<uom>_<store>`.
- `getStores` and store validation use the `dxp_stores` index.
- Product requests are restricted to `storeId:<store>`, `isVisible:true`, and
  `isMassOffers:false`, matching IGA's catalog requests.

## Scope and verification

Store `8253` (IGA Sobeys Capital inc. (Westmount)) returned products, prices,
cursor-based catalog pages, and product details through the public endpoints on
2026-12-22. The IGA.ca store index currently lists Quebec and New Brunswick
locations; a Winnipeg lookup returns no IGA.ca locations. IGA West's separate
Winnipeg site is not treated as the same retailer source.
