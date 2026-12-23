# Additional retailers: unverified integrations

These are bounded research results, not claims that other endpoints cannot work. The entries below do not establish browser-free, retailer-direct price collection for a requested Winnipeg location. Store identifiers are strings and establish location references, not price-feed support. No verification challenges or access controls were bypassed.

## Original list

The following request outcomes were recorded on 2026-12-21.

| Retailer | Example Winnipeg ID | Investigation | Limitation |
| --- | --- | --- | --- |
| Giant Tiger store pricing | `00409` | The official [Winnipeg store directory](https://stores.gianttiger.com/mb/winnipeg/) lists seven locations, and the public Shopify grocery collection exposes product prices. | The collection feed does not expose physical-store prices or stock. The `giant-tiger` adapter returns online/base prices while accepting the listed Winnipeg store IDs. |
| Costco | `153` | Costco's public GRS search endpoint returned paginated catalog results, and `GET https://www.costco.ca/p/-/item/100411882?langId=-24` returned structured product and price data. The `costco` adapter now follows the grocery catalog without a query and lists Winnipeg warehouses. | Catalog prices come from online pricing warehouse `894`; the public response did not establish a store-specific Winnipeg shelf price or inventory feed. The adapter preserves the requested warehouse ID but reports `storePricing: false`. |

## Other Winnipeg retailers

Research on 2026-12-22 used the linked public pages. A Node `fetch` to `https://youngsmarket.ca/` failed with `ENOTFOUND` in this workspace, so these findings do not constitute direct Node request verification. Page availability through web search does not establish that an adapter can access an endpoint.

| Retailer | Evidence | Limitation |
| --- | --- | --- |
| Red River Co-op | Its [online shopping FAQ](https://www.redriverco-op.crs/sites/redriver/local/detail/faqs---changes-to-online-shopping-experience/%21ut/p/z0/fcxNCsIwEEDhEw2TmpK9xIWK8QcU2tlIKNM0WCaxCeLx7QlcPvh4SNghif_E4GtM4ue1ezJPvW9sc7HKqdNdq1t7fpjdwejrtsUj0n-wHjaLsy4gZV8niDIm7Eb_LgAwTF4CF6gJksxRGMqUco4SgL-Zl8gyMOYX9T-4bejl/) says all online pickup and delivery orders are placed through Instacart, and lists five Winnipeg locations. It says online prices match in-store prices. | Instacart is a third-party service, outside the project's retailer-direct scope. A retailer-direct catalog was not verified. |
| IGA West / Winnipeg IGA | [IGA West](https://west.iga.ca/) has a flyer, offers and store locator. A [Winnipeg store listing](https://faircart.ca/grocery-stores/winnipeg) identifies Main Street at 1650 Main Street and Windsor Park at 650 Elizabeth Road. | IGA West's [official FAQ](https://west.iga.ca/faqs) says it does not offer online orders and that customers cannot check individual-store product availability. Its public flyer is not a complete catalog or a retailer-direct store price feed. The separate `iga` adapter covers the [IGA.ca catalog](https://www.iga.ca/products), whose store directory currently has no Winnipeg locations; it does not establish prices for IGA West. |
| Young's Market | Its [home page](https://youngsmarket.ca/) lists three Winnipeg locations and links to social feeds for deals. | No product price catalog was identified on the inspected site; browser-free store-specific prices remain unverified. |
| Lucky Supermarket | Its [contact page](https://www.luckysupermarket.ca/pages/contact) lists Winnipeg locations at 1051 Winnipeg Avenue and 1303 Jefferson Avenue, and its [specials page](https://www.luckysupermarket.ca/pages/specials) links a Winnipeg flyer. Its [home page](https://www.luckysupermarket.ca/) describes online pickup for three Edmonton stores. | The Winnipeg flyer does not establish a searchable, store-specific price catalog, and the advertised online ordering is for Edmonton. |
| Seafood City | A [Winnipeg listing](https://www.grocery10.com/CA/Winnipeg/103298391135726/Seafood-City-Supermarket-Winnipeg) identifies the store at 2311 McPhillips Street and links `https://shopwinnipeg.seafoodcity.com/`; it also references `https://seafoodcity.ca/map` for online shopping. | Both shopping URLs were inaccessible through the web research tool. Their current operation, pricing, store context, and relationship to third-party services remain unverified. |
