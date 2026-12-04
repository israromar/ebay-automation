# Target architecture

## Design principles

The existing application remains a modular monolith. This is the lowest-risk shape for a local-first, single-operator product and preserves the current deployment model. Complexity is hidden behind deep modules; provider-specific pagination, retries, scopes, rate limits, and raw shapes do not leak into pages or MCP tools.

```text
Dashboard / MCP / scheduled worker
              |
       application modules
  seller sync | diagnostics | discovery | recommendations | profit
              |
        evidence repository
              |
 eBay adapters | import adapters | AliExpress adapter | AI adapter
              |
       Postgres + encrypted secrets
```

## Deep modules and seams

### Seller account module

Small interface: connect URL, OAuth callback, connection status, disconnect, and capability report. Its implementation owns PKCE/state checks, token exchange/refresh, encryption, scope tracking, expiry, revocation, and marketplace identity.

### Seller sync module

Small interface: request a sync, process a bounded lease, read sync status. Its implementation owns pagination cursors, checkpoints, retry classification, rate-limit budgets, idempotent upserts, observation timestamps, and partial failure.

### Evidence module

Small interface: record an observation and resolve an evidence bundle for a listing/product. It normalizes provenance, observed/effective periods, freshness, confidence, and conflicts without erasing raw provider facts.

### Diagnostics module

Small interface: diagnose a listing for an analysis window. It applies versioned deterministic rules to observations and emits reason codes, thresholds, supporting facts, impact estimates, confidence, and missing evidence.

### Recommendation module

Small interface: generate, validate, accept/reject, and list recommendation history. It builds a bounded evidence bundle, calls a provider-independent AI adapter only when useful, validates structured output, rejects unsupported claims, and stores prompt/model/rule versions.

### Discovery module

Small interface: start/read/cancel a hunt and qualify a product cluster. It preserves the current hunt and matching implementation internally while adding durable jobs, canonical products, seller-level comparisons, hard equivalence gates, and the 3 × 30 rule.

### Profit module

Small interface: calculate a versioned scenario and minimum price. It owns fee schedules, tax/ad/return assumptions, rounding, sensitivity, and evidence labels. The existing pure calculator becomes its core.

### Listing mutation module (deferred)

Separate from every read interface. It accepts a validated change set plus explicit approval, produces a preview/diff, uses an idempotency key, records before/after state, and stops on stale source data or capability mismatch.

## Persistence model

The first seller migration adds one connection per workspace. The connection stores a short-lived consent challenge and encrypted refresh credentials, isolated by workspace and eBay environment. To roll back, disable the seller routes first, then drop the `EbaySellerConnection` table. Sellers will need to reconnect after re-enabling it.

Add models incrementally:

- `EbayConnection` and encrypted `EbayCredential` metadata.
- `SyncRun`, `SyncJob`, cursor/checkpoint, and `ProviderHealthEvent`.
- `SellerListing`, `InventoryItem`, `Offer`, `Order`, and time-stamped `ListingMetricObservation`.
- `CanonicalProduct`, `ProductVariant`, `CompetitorSeller`, `CompetitorListing`, and `SaleEvidence`.
- `EvidenceRecord` or equivalent source metadata attached to derived facts.
- `Diagnostic`, `Recommendation`, `RecommendationEvidence`, and disposition/history.
- `ProfitScenario` with fee/tax/advertising/return assumption version.
- `AuditEvent` and, later, `ListingChangeRequest`/`ListingChangeExecution`.

Do not restore obsolete historical migration models unless their current invariant and caller are demonstrated.

## Data flow

1. Seller grants scoped eBay access.
2. A sync request creates bounded jobs; a worker leases and checkpoints pages.
3. Raw normalized facts and observations are stored idempotently with provenance.
4. Diagnostics calculate metrics only when numerator, denominator, and time window are compatible.
5. Recommendation ranking uses deterministic impact/evidence/confidence scoring.
6. AI receives only the evidence bundle and allowed fields; structured output is claim-validated.
7. Dashboard and MCP serialize the same domain results.

## Security and operations

- Encrypt refresh tokens using a dedicated application encryption key; use authenticated encryption and key-version metadata.
- Hash OAuth state/nonce where practical, expire it quickly, and bind callback to the initiating workspace/user.
- Redact authorization headers, tokens, buyer personal data, and raw import contents from logs.
- Apply least-privilege scopes and expose a capability matrix from granted scopes plus marketplace/API availability.
- Use bounded retries with jitter, `Retry-After`, request correlation IDs, and per-provider budgets.
- Retain only data permitted by eBay agreements; make purge/disconnect workflows explicit.

## MCP architecture

The MCP server calls application modules, never provider adapters directly. Initial tools are read-only: `list_seller_listings`, `get_listing_performance`, `diagnose_listing`, `compare_competitors`, `discover_products`, `calculate_profit`, `list_recommendations`, and `get_sync_health`. Each schema returns provenance, freshness, confidence, and missing evidence. Future mutation tools live in a separately enabled group and require approval plus audit metadata.

## Testing strategy

- Domain rules: table-driven unit and property-style boundary tests.
- Provider adapters: recorded/redacted fixtures for pagination, errors, scopes, and rate limits.
- Sync: database integration tests for lease expiry, retry, cursor resume, and idempotency.
- AI: contract tests with fake adapters and adversarial unsupported claims.
- End to end: OAuth callback fakes, CSV import, diagnostics, MCP reads, and guarded mutation preview.
