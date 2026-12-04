# Data sources and evidence policy

## Source matrix

| Source                             | Facts it may support                                                               | Evidence class                | Key limitation                                                                                             |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| eBay Sell Inventory API            | Seller-owned inventory items, offers, listing state                                | First-party seller account    | Requires user OAuth/scopes; not competitor sales history                                                   |
| eBay Fulfillment API               | Seller orders, line items, fulfilment and monetary facts                           | First-party seller account    | Buyer data requires strict minimization/retention handling                                                 |
| eBay Analytics API                 | Seller traffic report metrics exposed by supported reports                         | First-party seller analytics  | Availability, dimensions, lookback, and metric definitions must be capability-checked                      |
| eBay Marketing API                 | Seller campaigns/ads and promoted-listing facts where supported                    | First-party seller marketing  | Not a general competitor-traffic source                                                                    |
| eBay Browse API                    | Active public listing facts, price, shipping options, seller/listing attributes    | Active market observation     | Active listings do not prove completed sales or historical demand                                          |
| eBay Taxonomy API                  | Categories and aspect metadata                                                     | Reference data                | Does not verify that a listing's supplied value is true                                                    |
| Seller Hub Product Research import | User-authorized historical research rows                                           | Imported historical evidence  | Retain file/row provenance, report window, locale, and import time; access is not a public API entitlement |
| Seller Hub reports/imports         | User-authorized seller performance exports                                         | Imported first-party evidence | Column definitions and reporting window must be preserved                                                  |
| AliExpress Affiliate API           | Product candidates, price, order-volume/reputation fields returned by the endpoint | Supplier observation          | Metric names/scales vary; shipping, variation availability, and seller-level reputation may be absent      |
| User-entered cost assumptions      | fees, advertising, tax, returns, handling, target margin                           | Operator assumption           | Never present as provider fact; version and timestamp it                                                   |
| Local image fingerprint            | visual similarity from source images                                               | Derived signal                | Similar imagery does not prove product/variant/fitment equivalence                                         |
| AI output                          | draft copy and explanation from an evidence bundle                                 | Derived recommendation        | Never an evidence source; all factual claims require supporting records                                    |

## Provenance fields

Each source-derived observation should retain: provider and endpoint/report; account/workspace; marketplace; source record identifier; observed-at and applicable time window; retrieved/imported-at; raw metric name and scale; normalized value/unit/currency; evidence class; freshness policy; confidence; rule/parser version; and source reference or import checksum.

## Metric semantics

The optimizer's seller picker uses the authenticated account's Trading API active list. Currency guides the initial marketplace selection when the user picks a listing. The user can verify or change the marketplace before analysis.

Automatic competitor discovery uses the developer app's Browse access for the selected market. It searches two title queries within the known listing category and condition, then checks the highest-ranked listings individually. It excludes known duplicate sellers and model, part number, or pack conflicts. Differences in brand, color, or size are displayed separately as related alternatives and excluded from recommendation evidence. Automatic candidates still need a seller's review of product identity, variant, and delivery. Asking prices carry no completed-sales meaning.

The listing optimizer labels Browse prices as active asking prices. Competitor item specifics identify fields to investigate. Only the target listing supplies values for the title draft.

- `0` means the source reported zero for a compatible complete window.
- `UNKNOWN` means no trustworthy value was available.
- `UNSUPPORTED` means the connected capability cannot provide it.
- `STALE` means evidence exists but is older than the decision's freshness policy.
- `ESTIMATED` is a derived signal with its method and assumptions.
- `VERIFIED` means the source, period, entity, and metric satisfy the rule; it does not mean independently audited truth.

Never coerce missing to zero. Never compare periods with different coverage without an explicit normalization. Store native currency and minor units; conversions require a sourced exchange rate and timestamp.

## Product equivalence evidence

Use deterministic identifiers and hard mismatches first: category, brand, GTIN/MPN/OEM number, model, variant, dimensions, material where material, pack quantity, kit contents, accessory/main-product status, selected supplier SKU, and automotive make/model/year/engine/position/part compatibility. Images and title similarity rank candidates but cannot override a hard mismatch or missing mandatory field.

## Restricted and legacy inputs

The current extension's automated access to eBay purchase-history pages is a legacy risk and must not be expanded. It is not an official API source. New architecture uses official seller APIs and explicit user-authorized exports/imports. If legacy observations remain during migration, label their method and policy risk and prevent them from silently satisfying new qualification rules.

## AI policy

AI receives a bounded evidence bundle with allowed claims. It may reorganize or explain facts and draft copy. It may not create specifications, compatibility, demand, sales, price comparisons, or policy promises. Structured output includes evidence IDs per factual claim; validators reject missing, stale, contradictory, or out-of-scope support.
