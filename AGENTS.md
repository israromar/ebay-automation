# Repository working agreement

## Product truth

MarketProof is an evidence-first eBay UK seller intelligence and product-discovery application. Missing evidence is `UNKNOWN` or `NEEDS_VERIFICATION`; it must never be inferred, generated, or silently replaced with sample data.

The brief in `docs/PROJECT_CONTEXT.md` is the product baseline. The newer requirement of three comparable sellers with at least 30 verified sales each in the rolling 30-day window supersedes older documents and UI copy that say 20.

## Architecture

- Preserve the existing Next.js, TypeScript, Prisma/Supabase, Vitest, and Chrome extension stack unless a measured limitation requires change.
- Keep deterministic rules in `src/lib/domain`; provider calls behind typed adapters in `src/lib/providers`; orchestration in `src/lib/services`; HTTP translation in `src/lib/api-handlers`.
- Prefer deep modules: a small interface that hides pagination, retries, provenance, rate limits, and provider-specific shapes.
- The dashboard/database is the system of record. The extension may collect user-authorized context but must not maintain a competing qualification model.
- Keep read operations separate from mutation operations. Live eBay listing changes require explicit approval, validation, preview/diff, idempotency, and an audit record.

## Data and integrations

- Default seller-optimization marketplace is `EBAY_US`, currency USD, locale en-US. Detect each listing's actual marketplace from seller metadata. UK discovery rules belong to the legacy UK workflow.
- Store raw source identity, retrieval time, marketplace, evidence method, freshness, and confidence with derived metrics.
- Never label estimates as historical sales. Never label active-listing counts as sold counts.
- OAuth tokens and provider secrets are server-side only; encrypt seller refresh tokens at rest and never log them.
- Use official APIs and user-authorized imports. Do not add scraping or bot-evasion workflows.
- AI may explain or draft from supplied evidence. Deterministic validation must reject unsupported claims, specifications, fitment, and metrics before output is accepted.

## Change discipline

- Before schema changes, document the invariant and migration/rollback path.
- Add unit tests for rules, integration tests for adapters using fixtures, and end-to-end tests for critical seller flows.
- Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` for release-ready changes.
- Update `docs/CURRENT_PROJECT_STATE.md`, `docs/DECISIONS.md`, and the relevant feasibility/data-source document when capability or limitations change.
- Do not modify live listings during initial seller-analytics development.

## Seller optimization

- Setup, diagnostics, research, revision previews, and measurement follow [the Codex seller workflow](docs/CODEX_SELLER_WORKFLOW.md). Read [MCP feasibility](docs/MCP_FEASIBILITY.md) before adding tools or OAuth scopes.
- Preserve provider attribution and evidence windows. Use seller-owned values and original copy in drafts. Competitor descriptions and proprietary images are excluded from drafts.
