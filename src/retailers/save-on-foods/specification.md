# Save-On-Foods

The adapter uses Save-On-Foods' public storefront gateway at `https://storefrontgateway.saveonfoods.com/api` with `X-Site-Host: https://www.saveonfoods.com`. Store listings come from `/stores?take=300`, product lookup comes from `/stores/{storeId}/products/{sku}`, and category results come from `/stores/{storeId}/categories/{categoryId}/search`.

Omitting `query` from `getPrices` retrieves the complete catalog by loading `/categoryhierarchy`, selecting the food departments under Grocery, and paging each department with an empty `q` value. The selected departments are Fruits & Vegetables, Bakery, Dairy & Eggs, Deli & Ready Made Meals, Frozen, International Foods, Meat & Seafood, Pantry, Wine, and Plant Based & Non Dairy. Health & Beauty, Cleaning/Paper/Home, Pet Care, Floral and Garden, and Baby Care are not traversed. Results are deduplicated by SKU.

The gateway caps `take` at 100, so the adapter follows `total` using `skip` offsets. Product records preserve the gateway's current numeric price, regular `wasPrice` when present, and the unit abbreviation. Weighted prices remain tied to the gateway's reported unit; no package-price assumption is added. Catalogs can change during traversal and are not point-in-time snapshots.

On 2026-12-22, a bounded live request for Winnipeg store `4410` returned product prices, and the store listing returned Winnipeg stores `4410`, `4415`, `4405`, `4420`, and `4425`. The gateway is unofficial and may change independently of the retailer site.
