# Companion — shared database with row-level tenancy

Select when one database serves many tenants and isolation is by a tenant column (with or without row-level security). Copy the Core discipline and the selected class blocks verbatim into hunter prompts alongside `PERF-CLASSES.md`.

## Core discipline
One tenant's query can degrade every tenant: shared CPU, shared buffer cache, shared connection pool. The question for every read is "which tenant's size does this scale with, and is it the requesting tenant's?" Treat the largest tenant as the test case for every path, and treat any cross-tenant scan as a platform-wide cost that grows with onboarding.

## M1 — Tenant predicate missing or unusable
**Look for:** queries on tenant-scoped tables where `tenant_id` is not in `WHERE`, is applied only by an RLS policy, or is compared through a cast or function (`tenant_id::text = current_setting(...)`) that the composite index cannot use.
**Confirm:** read the index definitions; an index on `(tenant_id, …)` is used only when the query binds `tenant_id` in a sargable form. Check the RLS policy text. `EXPLAIN` locally if possible.
**Cost model:** N = platform-wide rows of the table (not the tenant's); cost at today's size and 12-month growth.
**Signature:** query builder call on a tenant table without a tenant predicate; policy text with a cast on the tenant column.

## M2 — Reach computed per request or per item
**Look for:** "which sites/records can this user access" computed from scratch inside a request, inside a loop, or once per server action on a page with many actions.
**Confirm:** the reach function queries; no per-request memo; call count from the trace.
**Cost model:** N = reach size at the stress tenant (sites count); × calls per request.
**Signature:** reach/permission resolver invoked inside a loop or more than once per request.

## M3 — Whole-tenant read for a sub-tenant question
**Look for:** reading all of a tenant's entities to answer a question about one site, one record, one date.
**Confirm:** the narrowing key is known before the query.
**Cost model:** tenant-wide N vs scoped N; report both.
**Signature:** tenant-only `where` followed by in-memory narrowing on site/record/date.

## M4 — Configuration × reach loops
**Look for:** for each configured item (types, rules, templates) × for each reachable entity, a lookup. Zero-cost until a tenant configures items.
**Confirm:** both loops; estimate at stress tenant with configuration enabled.
**Cost model:** items × reach × unit cost; likelihood = how many tenants have configuration today.
**Signature:** nested loop over a configuration list and a reach list.

## M5 — Count queries that scan
**Look for:** `COUNT(*)` for pagination totals over tenant-wide or filtered sets without a covering index; count recomputed on every page.
**Confirm:** predicate vs index; whether the count is cached per filter.
**Cost model:** scan size × page requests.
**Signature:** count call adjacent to a paged list call with the same predicate.

## M6 — Per-tenant background work without batching
**Look for:** jobs iterating all tenants, all sites, or all rows in one process; fan-out without concurrency limit; largest tenant processed in one transaction.
**Confirm:** loop structure and transaction boundaries.
**Cost model:** largest tenant's N × unit cost vs job window; lock hold time.
**Signature:** top-level tenant/table iteration in a job without chunking.

## Validation rules
- A read that is fast today on a small-tenant-dominated platform is still a finding if its driver is the largest tenant's size or the platform total.
- The admission pool, statement timeout, or CPU alarm are mitigations, not preventing controls: a query that hits the timeout still failed the user.
- Caches keyed without the tenant are a correctness bug, not a performance control; report separately.
