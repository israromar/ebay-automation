# Project context

## Mission

The Codex seller workflow and listing optimizer now default to US/USD/en-US. Use the listing's actual marketplace for a same-market analysis. The earlier UK brief continues to describe the legacy product-discovery workflow.

Transform MarketProof from an eBay-to-AliExpress product finder into a local-first eBay seller intelligence and optimization toolkit while preserving its working discovery flow. The initial market is eBay UK (`EBAY_GB`) and the default currency is GBP.

The product must reduce dependence on paid research and listing tools without pretending that restricted data is publicly available. Deterministic business rules establish facts; AI may summarize evidence and draft improvements but may not invent product specifications, vehicle compatibility, sales, or competitor metrics.

## Users and jobs

The initial operator is a UK eBay seller who needs to:

1. Connect an eBay seller account securely.
2. Synchronize active listings, inventory, orders, and supported traffic data.
3. Find listings with visibility, click-through, or conversion problems.
4. Receive ranked, evidence-linked recommendations.
5. Compare authorized market evidence and imported Seller Hub/Product Research data.
6. Discover products with strict equivalence, demand, supplier, and profitability gates.
7. Inspect every input, freshness date, confidence level, and calculation.
8. Use the same read-only capabilities through typed MCP tools.

## Non-negotiable rules

- No fabricated or synthetic metrics and no silent fallback.
- No automatic live listing changes in the initial implementation.
- A winning-product candidate requires at least three distinct comparable eBay sellers, each with at least 30 verified sales in the last 30 days, an eBay price of at least £50, an equivalent AliExpress product with at least 500 verified product sales/orders and an explicit rating of at least 4.7 on a compatible scale, and all other mandatory evidence.
- Beauty is excluded; automotive is preferred, not mandatory.
- Product, variation, pack, kit, accessory, shipping, and automotive fitment equivalence are hard gates.
- Missing mandatory evidence yields `NEEDS_VERIFICATION`, never `QUALIFIED`.
- Credentials remain server-side; seller refresh tokens are encrypted at rest.
- Every source-derived value includes provenance and freshness.

## Scope boundaries

In scope: seller OAuth, read-only account synchronization, traffic and sales analytics available to the authenticated seller, CSV imports, deterministic diagnostics, provider-independent AI drafting, profitability, dashboard, MCP read tools, and guarded future write tools.

Out of scope for the foundation: unattended listing mutations, scraping protected eBay pages, bypassing authentication or bot controls, claiming public access to Terapeak data, and treating active listing data as completed-sales history.

## Success measures

- A seller can connect and disconnect eBay without exposing credentials.
- A full sync is resumable, idempotent, rate-limit aware, and shows health/freshness.
- Each diagnosis traces to stored observations and a versioned rule.
- Recommendations are ranked by impact, evidence strength, and confidence.
- Profit results show every cost assumption and a minimum profitable price.
- No qualified product or recommendation contains an unsupported mandatory claim.
- Read-only MCP tools return the same facts and reason codes as the dashboard.

## Superseded requirement

Older repository material uses three sellers × 20 units and supplier rating 4.5. The initiation brief dated 4 December 2026 supersedes those defaults with three sellers × 30 verified sales and supplier rating 4.7. Existing code and UI must be migrated explicitly rather than silently reinterpreting historical results.
