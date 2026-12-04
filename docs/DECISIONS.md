# Architecture and product decisions

## D-001 — Evolve the existing modular monolith

Status: accepted, 4 December 2026.

Keep Next.js, TypeScript, Prisma/Postgres, Supabase auth, Vitest, and the companion extension. No current requirement justifies a framework rewrite or microservices. Add durable workers through the existing HTTP/cron deployment seam first.

## D-002 — Database/dashboard is the system of record

Status: accepted.

The extension contributes user-authorized context only. Domain qualification, provenance, recommendations, and audit history live in the application. This prevents divergent status between browser and dashboard.

## D-003 — Evidence precedes AI

Status: accepted.

Deterministic rules create diagnostics and allowed-claim bundles before AI runs. AI is provider-independent, optional for core calculations, and cannot promote missing evidence to fact.

## D-004 — New qualification defaults supersede old copy

Status: accepted.

Use three distinct comparable eBay sellers with at least 30 verified sales each in the rolling 30-day period and an AliExpress rating of at least 4.7 on an explicit compatible scale. Existing 20/4.5 results remain historical under their rule version and are not silently reclassified.

## D-005 — Separate active, historical, and estimated market facts

Status: accepted.

Browse active listings, imported historical Product Research sales, and derived demand estimates have different semantics. They remain separate evidence classes through persistence, UI, exports, and MCP.

## D-006 — Authorization-code OAuth for seller data

Status: accepted.

Application tokens remain valid for public Browse use, but seller inventory, fulfilment, traffic, and marketing data use user consent, least-privilege scopes, encrypted refresh tokens, explicit disconnect, and a capability report.

## D-007 — Read-only seller analytics first

Status: accepted.

Listing modification is a separate module and deployment capability. It is deferred until preview, validation, explicit approval, idempotency, stale-data protection, sandbox coverage, and audit history exist.

## D-008 — Do not expand protected-page automation

Status: accepted.

The purchase-history extension workflow is documented as conflicting with eBay's user agreement. It may be migrated or disabled after impact review; it is not a supported foundation for new analytics or qualification.

## D-009 — Restore data models incrementally

Status: accepted.

Historical migrations contain many removed models. They are not the active domain design. Add models only when a current invariant, interface, migration, caller, and test justify them.

## D-010 — MCP reuses application modules

Status: accepted.

MCP is a second delivery interface over the same domain modules as the dashboard, not a parallel provider integration. Read tools ship first; write tools are separately enabled later.

## Open decisions before implementation

The first optimizer accepts seller-selected comparisons. It flags conflicts in known identity fields and leaves equivalence for seller review. This keeps the evidence traceable while automated comparable selection is still pending.

The first connection uses eBay's documented RuName and authorization-code flow, a workspace-bound state challenge, and encrypted refresh credentials. It defaults to Sandbox and requests only Inventory read access. Disconnect deletes the application's credential record. Sellers can manage the eBay-side grant in their eBay account.

1. Deployment target for durable workers (Vercel cron within limits versus a dedicated local/hosted worker).
2. Encryption key management and rotation mechanism for eBay refresh tokens.
3. Exact eBay production scopes/capabilities granted to the application after developer-account verification.
4. Legal/operational migration plan for legacy purchase-history observations and extension behaviour.
5. Retention periods for orders, buyer-related fields, imported reports, raw provider payloads, and recommendation evidence.
6. AI providers supported in the first slice and the local-only fallback experience.
