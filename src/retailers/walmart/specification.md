# Walmart

The adapter uses Walmart Canada's public English browse sitemap at `https://www.walmart.ca/sitemap-browse-en0.xml.gz` to discover grocery category pages. It removes facet URLs, keeps leaf categories under the food departments, and follows each category's rendered `__NEXT_DATA__` result pages. The catalog path is used when `query` is omitted; it does not send a search query. Products are deduplicated by `usItemId` and non-food category paths are excluded.

Searches, when requested, use Walmart's rendered `/en/search?q=...` page and apply the same food-category filter. Product lookup is not enabled because Walmart's product pages currently return an automated-access verification response to browser-free requests.

The requested store ID is included in Walmart's location cookies and browse URL parameters. A response is accepted only when its rendered location metadata contains the requested store ID; a different default location raises `STORE_CONTEXT_UNAVAILABLE` rather than returning a different store's price under the requested ID. The adapter includes the six Winnipeg Supercentre IDs `1204`, `3107`, `3116`, `3117`, `3118`, and `3119` in its static store directory.

Walmart's browse pages expose at most 25 pages for a category. If a category reports more products than those pages can expose, the adapter raises `INCOMPLETE_CATALOG` instead of silently returning a partial category. Catalogs can change while the sitemap and category pages are being traversed and are not point-in-time snapshots. Walmart's access-control response is surfaced by the shared request layer; no browser automation or challenge bypass is used.
