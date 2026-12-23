# Sobeys

Website: https://www.sobeys.com/. Verified on **2026-12-22, Winnipeg time**, for Sobeys Unicity `4030`. Search, product lookup, and store discovery work from Node without a browser or account.

Sobeys uses the same product and store indexes and response format as Safeway. The shared implementation is in `src/retailers/safeway`; the [Safeway specification](../safeway/specification.md) describes the request bodies and price normalization. Sobeys requests use `Referer: https://www.sobeys.com/` and the search-only client identifier published by Sobeys' website; `SOBEYS_PUBLIC_SEARCH_KEY` can override it. Store validation and store searches require the `Sobeys` banner, and returned product records must match the requested store ID. The search service and identifier may change.

On 2026-12-22, search and product lookup for Unicity both returned Dempster's Whole Wheat Sandwich Bread 675 g (`1286579_EA`) at $4.29. Store discovery returned 11 Winnipeg Sobeys locations. Prices are online observations, not guarantees of availability or checkout prices. Member, multi-buy and other conditional offers are handled as described in the shared specification.
