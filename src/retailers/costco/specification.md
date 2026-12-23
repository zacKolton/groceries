# Costco adapter

## Source

Costco Canada's grocery catalog is served by the public GRS search service used by
`costco.ca`. The adapter sends a POST to
`https://gdx-api.costco.com/catalog/search/api/v1/search` with the
`grocery-household` category, an empty `query` when no search is requested, and
the public Canadian client headers. It follows the reported result pages and
deduplicates products by Costco's parent product ID.

The category includes household products on Costco's site. The adapter keeps
products whose category path starts with `Grocery & Household` and excludes
paths under `Household Products`, leaving the food catalog for this project.

`getProduct` requests Costco's public Next.js product page at
`/p/-/item/<product-id>?langId=-24` and reads the embedded flight data. The
selected child item supplies the name, unit and price; `deliveredPrice` is used
as the current Canadian price and `onlinePrice` is retained as a reference price
when it is higher.

## Store and pricing scope

The static Winnipeg directory contains Costco Wholesale warehouses `153` (East)
and `549` (South), plus Costco Business Centre `1768` (St. James). Costco's
public catalog prices are returned from pricing warehouse `894` and are online
delivery prices. They are not independently store-specific shelf prices or
inventory for the requested Winnipeg location, so `storePricing` is `false`.
The requested Winnipeg store ID is still required and is preserved on every
normalized record.
