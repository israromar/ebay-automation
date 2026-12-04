# Phased implementation plan

## Phase 0 — Truthful baseline and safety

Deliverables: align defaults/copy/tests to 3 × 30 and 4.7; introduce evidence vocabulary; remove “winner” language from incomplete results; mark protected-page automation as legacy/unsupported for expansion; add architecture decision checks to CI.

Acceptance criteria:

- No current screen can label a listing/product `QUALIFIED` from estimated, lifetime, or missing evidence.
- Boundary tests reject 3 × (30, 30, 29), two sellers, £49.99, rating 4.69, wrong packs/variants/fitment, and missing shipping.
- Existing discovery, import, and source-finder tests remain green.

## Phase 1 — Seller account foundation (read-only)

Deliverables: authorization-code OAuth module, encrypted refresh tokens, connection/capability UI, disconnect/purge, seller identity, audit events, token refresh concurrency protection.

Acceptance criteria:

- Sandbox seller connects, refreshes after access-token expiry, and disconnects successfully.
- OAuth state mismatch, replay, wrong workspace, revoked token, and insufficient scope are tested.
- No credential or authorization header appears in logs/database plaintext fields.
- Granted scopes and supported features are visible before sync.

## Phase 2 — Durable listing, inventory, and order sync

Deliverables: leased jobs, checkpoints, Inventory/Offer and Fulfillment adapters, normalized seller listings/orders, sync health, retry/rate-limit handling, initial backfill plus incremental windows.

Acceptance criteria:

- Closing the browser does not stop a sync.
- Killing a worker mid-page resumes without duplicates or lost records.
- Pagination, 429/5xx retries, revoked auth, and partial endpoint failure are integration-tested.
- Dashboard shows last success, per-source freshness, cursor/progress, warning, and actionable failure.

## Phase 3 — Performance intelligence

Deliverables: Analytics traffic-report ingestion where the account/API supports it; metric observations; compatible-window aggregation; deterministic underperformance rules; store overview and listing queue.

Acceptance criteria:

- Impressions, views, CTR, transactions, conversion, and revenue always show source and period.
- High-view/zero-sale, low-CTR, low-visibility, and declining-conversion fixtures produce explainable reason codes.
- Missing/unsupported traffic fields display `Unavailable`, not zero.
- Trend comparisons reject mismatched or incomplete periods.

## Phase 4 — Evidence-based optimization

Deliverables: evidence bundles; provider-independent AI interface; title/description/item-specific/image/policy/price diagnostics; claim validation; recommendation ranking and history.

Acceptance criteria:

- Every recommendation links to facts, rule version, freshness, confidence, and expected impact rationale.
- Generated text containing an unsupported specification, compatibility claim, or statistic is rejected.
- Deterministic recommendations work with AI disabled.
- Re-running with the same evidence is traceable and does not overwrite prior history.

## Phase 5 — Competitor intelligence and product qualification

Deliverables: canonical product/variant clusters; distinct seller identity; active-comparison facts; authorized Product Research import; sale evidence; delivered-price and terms comparison; automotive fitment gates; durable discovery jobs.

Acceptance criteria:

- Active listings, imported historical sales, and estimated demand are never combined under one label.
- Qualification requires three distinct equivalent sellers with ≥30 verified sales each in the same rolling 30-day window.
- Mandatory unknown evidence produces `NEEDS_VERIFICATION`; conflicts are visible.
- Every zero-result or rejected supplier attempt has structured reason counts.

## Phase 6 — Profitability engine and decision support

Deliverables: versioned UK fee/tax/ad/return assumptions, minimum profitable price, scenario/sensitivity analysis, dashboard integration.

Acceptance criteria:

- Calculations expose source or user input for each cost.
- Minor-unit rounding and threshold boundaries are covered by tests.
- Minimum price round-trips through the calculator at the requested margin.
- Unknown tax or shipping assumptions are visibly provisional.

## Phase 7 — MCP read server

Deliverables: typed tools over application modules, documentation/examples, authentication, pagination, error taxonomy, read-only capability manifest.

Acceptance criteria:

- MCP results match dashboard/domain results for the same workspace and analysis window.
- Every analytical response includes provenance/freshness/confidence/missing evidence.
- Read-only deployment contains no listing-mutation tool or provider write credential scope.

## Phase 8 — Guarded listing changes (explicit later approval)

Deliverables: mutation module, preview/diff, validation, explicit approval record, stale-data check, idempotency, rollback guidance, full audit history.

Acceptance criteria:

- No change occurs from a read request, recommendation generation, or stale approval.
- Each execution identifies approver, exact before/after values, evidence version, provider response, and idempotency key.
- Sandbox failure/retry and duplicate submission cannot produce divergent changes.
- Production enablement is a separate configuration decision after security review.

## Cross-cutting work

Each phase updates API feasibility, data sources, current state, and decisions; includes migrations with rollback notes; adds telemetry without secrets/PII; and runs unit, integration, end-to-end, type, lint, and production-build checks appropriate to its risk.
