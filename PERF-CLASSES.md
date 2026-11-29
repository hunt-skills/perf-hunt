# Performance classes

Copy the selected class blocks verbatim into every hunter prompt. Each block is self-contained: what to look for, how to confirm from source, what the cost model needs, and the shape signature to emit on confirmation. Companion files add target-specific classes on top of these.

## Shared method (include in every hunter prompt)
For every entry in your assigned unit — route handler, server action, page loader, component fetch, job, scheduled task, or query — do this in order:
1. Name the request's natural unit of work: what did the caller ask for? (one account, one page of orders, one report, three fields of a summary.)
2. Trace every loop, query, and outbound call from the entry to its end: into called services, into the ORM call, into the table definition and its indexes, into the external contract.
3. For each, write the driver: the thing its count or size scales with. Fill N from the scale reference in `architecture.md`, never from fixtures.
4. Compare driver to the unit of work. Any driver larger than what was asked for, any per-item repetition of per-request work, and any driver with no bound is a candidate.
5. Estimate: `count × unit cost` with these anchors — in-process ~1 µs, DB point read ~1–3 ms, DB query ~2–10 ms, internal HTTP ~5–20 ms, external API ~100 ms+, per 10k rows serialised ~10–50 ms.
6. Record the strongest preventing control you can see (cache, bound, index, batch) and why it does or doesn't apply.

## C1 — Unbounded read
**Look for:** a list query with no `LIMIT`/`take`, a `findMany`/`SELECT` returning all rows for a tenant, site, or table; a stream consumed into an array; an export without chunking.
**Confirm:** no bound in the query itself; a page size applied after the fetch does not count.
**Cost model:** N = row count of the table or partition at the largest tenant; cost = N × per-row serialisation + transfer.
**Signature:** ORM list call without a limit argument, by call name and path.

## C2 — Per-item work in a loop (N+1)
**Look for:** `await` inside `for`/`map`/`forEach` over rows, sites, members, records; a service called once per item that itself queries; permission, tenant, or configuration resolution inside the loop.
**Confirm:** the awaited call issues at least one query or HTTP call; it is not memoised across iterations.
**Cost model:** N = loop length at production scale; multiplier = queries per iteration; cost = N × multiplier × unit cost.
**Signature:** `await` inside a loop construct within service/data paths, by directory.

## C3 — Scope applied after the work
**Look for:** fetch everything, then `.filter()`, `.find()`, or a conditional in code to what the user asked for; a `where` that binds the tenant but not the site/record/date the UI requested.
**Confirm:** the filter condition is available before the query and could have been in `WHERE`.
**Cost model:** N = unscoped set size; the scoped size is what it should have been; report both.
**Signature:** list fetch immediately followed by an in-memory filter on a column that exists in the table.

## C4 — Over-fetching and over-returning
**Look for:** `SELECT *` or a full entity read when the caller uses a few fields; API responses carrying nested objects the client ignores; a "full view" assembled to read a summary; large JSON columns pulled on list pages.
**Confirm:** compare fields read vs fields used at the call site or client.
**Cost model:** bytes per row × rows; add query count if the full view triggers joins or sub-queries.
**Signature:** full-entity read in a list or summary path; response type far wider than client usage.

## C5 — Missing pagination
**Look for:** list endpoints, infinite scroll backed by "load all", tables rendered from an unpaged array, dropdown options loaded in full.
**Confirm:** no cursor or offset in the request contract.
**Cost model:** N at largest tenant × per-row cost, plus client render cost.
**Signature:** list route without page parameters.

## C6 — Serial awaits that could be parallel
**Look for:** independent queries or calls awaited one after another.
**Confirm:** no data dependency between them.
**Cost model:** sum vs max of their latencies; only a finding on interactive paths or when the difference is material.
**Signature:** consecutive independent `await`s in one function.

## C7 — Whole result in memory
**Look for:** reports, exports, batch jobs loading an entire set into memory; `Promise.all` over thousands of items; buffering a stream.
**Confirm:** no chunking or streaming.
**Cost model:** rows × bytes per row against the process memory limit; concurrency multiplies it.
**Signature:** collect-then-process over an unbounded source.

## C8 — Statement count per request
**Look for:** total queries and transactions for one request or page load; transactions opened per item; repeated resolution of the same value within one request.
**Confirm:** count them from the trace; use a test with query logging locally if available.
**Cost model:** count × round-trip; growth with N is the finding, a high constant is a lesser one.
**Signature:** none generic; report the count.

## C9 — Caching absent or wrong
**Look for:** expensive derived values recomputed per request (permissions, configuration, lookups); caches keyed too narrowly or invalidated never; caches that hide a cross-tenant read.
**Confirm:** no memoisation across the request or across requests where the value is stable.
**Cost model:** recompute cost × request rate.
**Signature:** repeated call to the same resolver with the same arguments within one request.

## C10 — UI interaction triggers a full refetch
**Look for:** sort, filter, tab switch, or pagination that refetches the whole dataset or re-runs the page loader; one server action or fetch per rendered item.
**Confirm:** trace the event handler to the data call.
**Cost model:** the page's full load cost × interaction frequency; per-item calls = items × unit cost.
**Signature:** state change bound to a loader that ignores the changed parameter.

## C11 — Large list rendering
**Look for:** lists or tables rendering every row at production sizes without virtualisation; heavy per-row components.
**Confirm:** no windowing; row count from the scale reference.
**Cost model:** rows × per-row render cost; main-thread blocking.
**Signature:** `.map` over a data array into DOM rows with no virtual list.

## C12 — Dormant until a threshold
**Look for:** branches that cost nothing on empty configuration (no types configured, no rules, no feature enabled) and loop over configured items × reachable entities once enabled.
**Confirm:** the branch is reachable; estimate at the largest tenant assuming the configuration is enabled.
**Cost model:** as C2 or C3 with the enabled state; likelihood reflects how close tenants are to enabling it.
**Signature:** loop guarded by a non-empty configuration check.

## C13 — Growth with platform history
**Look for:** reads that walk an index or table across all tenants or all time: global counters, "latest N" without a partition key, cross-tenant uniqueness checks, admin dashboards.
**Confirm:** the query's leading predicate is not the tenant or a bounded time window.
**Cost model:** N = platform-wide row count, growing at ingestion rate; cost at today's size and in 12 months.
**Signature:** query on a tenant-scoped table without the tenant predicate.

## C14 — Missing duration instrumentation
**Look for:** hot paths with no timer, metric, or structured log of duration; sampling set to zero outside dev.
**Confirm:** no emission in the path or its middleware.
**Cost model:** none; severity is detection risk — found by users instead of alarms.
**Signature:** route or job without the standard timing wrapper.

## C15 — Lock and contention
**Look for:** `SELECT ... FOR UPDATE` on hot rows, long transactions holding locks across external calls, advisory locks in loops, serialised writers.
**Confirm:** what is locked, for how long, and what else wants it.
**Cost model:** lock hold time × contending request rate.
**Signature:** transaction containing an outbound call.

## C16 — Background and scheduled work scaling
**Look for:** jobs that process all tenants or all rows per run; cron fan-out without concurrency limits; retries without backoff; queues with no consumer scaling.
**Confirm:** the run's unit of work vs its driver.
**Cost model:** driver at scale × unit cost vs the job's window; growth rate.
**Signature:** job iterating a top-level tenant or table list without batching.
