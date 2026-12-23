# PC Express catalog traversal

Superstore, No Frills, and Wholesale Club share this implementation but remain separate retailers. Omitting `query` from `getPrices` requests the selected store's catalog using `POST https://api.pcexpress.ca/pcx-bff/api/v1/products/search`. An empty search with the default relevance sort has unstable ordering. The catalog request instead sends `sort: { "name": "asc" }` and pages through the results. If the first pass cannot cover the reported result count, it also requests `sort: { "name": "desc" }` and deduplicates product IDs across the two passes.

The search service limits each sort to the first 25,000 results. The opposite sort can cover the other end of a larger catalog, but ties, changing listings, service limits, or an ignored sort can still produce a shortfall. A full request compares the distinct-product count to the retailer's reported total and raises `INCOMPLETE_CATALOG` if it falls short. Counts and products can change during the requests; matching the reported count is not a point-in-time snapshot or a guarantee of completeness. The response does not independently echo the requested physical store.

Live full-store checks on 2026-12-22 returned 44,294 products for Superstore `1511`, 12,101 for No Frills `7141`, and 9,002 for Wholesale Club `6703`; each matched its reported search count. The Superstore check used both sort directions and took about seven and a half minutes while the other checks ran. These counts and timings are observations, not fixed limits or guarantees.

Catalog prices use the same normalization as keyword searches. Only unambiguous public one-item prices are returned; weighted, member-only, multi-buy, and other ambiguous prices may be null. Results may include sponsored or out-of-stock items. Retrieval does not store observations automatically.

The default is to collect the whole catalog. `page`, `pageSize` (maximum 100), and `maxPages` can request a bounded slice of the deduplicated traversal; reaching a later slice requires traversing preceding items. A bounded request stops early and does not perform the complete-catalog count check. Large stores can require many requests.
