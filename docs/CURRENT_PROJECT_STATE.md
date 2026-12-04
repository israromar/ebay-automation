# Current project state

Assessment date: 4 December 2026.

## Executive summary

MarketProof is a working product-discovery application, not a seller-analytics platform yet. It has 104 TypeScript/TSX files (about 12,237 lines), 13 test files, and 81 test/test-case declarations. The stack is Next.js 15, React 19, strict TypeScript, Prisma/Postgres on Supabase, Tailwind/shadcn-style UI, Zod, Vitest, and a Manifest V3 Chrome extension.

## Existing versus target

| Capability              | Current state                                                                               | Target gap                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Authentication          | Supabase user auth and workspace allowlist                                                  | eBay authorization-code OAuth, encrypted refresh tokens, consent/revocation state          |
| eBay data               | Application-token Browse API for active listings and lifetime estimated sold quantity       | Seller inventory/offers, orders, traffic reports, promoted data where authorized           |
| Product discovery       | Keyword hunts, UK/GBP filters, snapshots, Terapeak import, source matching                  | Canonical product clusters, distinct sellers, 3 × 30 verified-sales rule                   |
| AliExpress              | Official Affiliate adapter, product/order/reputation fields, configurable shipping estimate | Preserve native metric scale; verify shipping/variation and 4.7 rating evidence            |
| Matching                | Deterministic title, pack/accessory/context rules plus local image fingerprints             | Category, GTIN/MPN, variant, kit, and automotive fitment evidence model                    |
| Profit                  | Pure fee/cost/margin calculation used in sourcing                                           | Taxes, ad rate, return allowance, policy versioning, minimum profitable price UI           |
| Seller performance      | None                                                                                        | Time-series impressions, views, CTR, conversion, transactions, revenue, traffic source     |
| Optimization            | None                                                                                        | Evidence bundles, deterministic diagnostics, AI drafts, validation, history                |
| Competitor intelligence | Active Browse comparisons and manual Product Research import                                | Comparable clusters, delivered price/terms, clear active vs historical vs estimated labels |
| Dashboard               | Hunt, listing detail, source finder, import, seasonal view, settings                        | Store overview, underperformance, optimization queue, sync health, recommendation history  |
| MCP                     | None                                                                                        | Typed read tools first; guarded write tools later                                          |
| Audit/safety            | Extension token hashes; basic logging                                                       | Structured audit log, approval record, mutation preview/idempotency                        |

## Reusable modules

- `src/lib/domain`: pure demand, sourcing, profit, matching, evidence-confidence, image fingerprint, eBay ID, AliExpress URL, and import logic.
- `src/lib/providers`: typed eBay Browse and AliExpress Affiliate adapters with timeouts and configuration checks.
- `src/lib/services`: bounded hunt, tracking, sourcing, listing, and source-finder workflows.
- `src/lib/api-handlers`: authenticated route handlers behind a single App Router catch-all.
- Prisma workspace isolation and evidence snapshots.
- Companion extension authentication, UI integration, pacing, and server-side parsing patterns.
- CSV export/import patterns and explicit “no sample data” behaviour.

## Technical debt and risks

1. The browser still participates in hunt progression; durable leased worker models described in existing plans are not present in the current schema.
2. `TrackedListing.huntId` encodes one hunt ownership instead of a many-to-many discovery history.
3. Qualification is listing-centric; seller identity, canonical products, variants, sale observations, and evidence conflicts lack first-class models.
4. Current UI/docs use 20 sales and rating 4.5, conflicting with the new 30 and 4.7 defaults.
5. AliExpress positive-feedback conversion can be mistaken for a five-star rating.
6. Shipping can be a configured estimate rather than verified landed cost.
7. The companion extension's automated `/bin/purchaseHistory` access is explicitly documented as contrary to eBay's user agreement; it must not be a foundation for the expanded platform.
8. The current schema lacks seller OAuth credentials, sync cursors, observations, recommendations, provider health, and audit events.
9. Historical migrations contain an abandoned larger model set. Reintroducing it wholesale would create unnecessary complexity and migration risk.
10. There is no AI provider seam, prompt/version registry, output schema validation, or claim-level evidence check.
11. There is no end-to-end test runner in dependencies.

## Immediate posture

The listing optimizer retrieves an active listing and up to four seller-selected comparisons from eBay Browse. It defaults to US/USD/en-US and supports UK as a selectable market. Its draft uses the target listing's existing fields. Competitor evidence flags conflicting item specifics and suggests field names for review. The comparison shows active asking prices and the retrieval timestamp.

The seller inventory page now supports read-only connection, local disconnect, and on-demand paginated inventory reads with retrieval timestamps. This is live retrieval from the Inventory API. A durable sync, offer coverage, orders and traffic ingestion still need implementation. The migration must be applied before using the seller page.

The approved implementation has started. The dashboard and extension now call newly rendered listing-level results sourced candidates. The product qualification rule has boundary tests for distinct sellers, minimum demand, price, rating, equivalence and shipping. It requires upstream evidence normalization and is not yet used to qualify live results. Existing hunt settings still control candidate discovery.

- Preserve all working discovery code.
- Freeze new reliance on protected-page automation.
- Introduce seller account and evidence modules beside current discovery, with adapters at real provider seams.
- Keep all seller operations read-only until audit, preview, validation, and approval controls pass their release gates.

## Baseline validation

The discovery phase validation results are recorded in the final handoff and should be refreshed whenever this file's assessment date changes.
