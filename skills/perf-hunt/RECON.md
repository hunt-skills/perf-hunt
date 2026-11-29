# Phase 1 — Reconnaissance

Goal: `architecture.md` and `coverage-ledger.json` in the run directory. Four parallel reconnaissance agents, each read-only, each returning structured notes; the parent synthesises. If a prior run exists, read its ledger and findings first (see "Prior runs").

## Recon agents
**R1 — Data and tenancy.** Schema files, ORM models, migrations. Output: every table with its partition/tenant column, primary and secondary indexes, row-level-security policies and how they compare the tenant key, JSON/blob columns, soft-delete columns, foreign keys that imply fan-out (account → users → events). Mark hot tables: those referenced by the most read paths or with the largest scale-reference counts.

**R2 — Entry surfaces.** Enumerate by file glob first, then by reading, and report the glob counts in `architecture.md` so gaps are visible: route handlers include every `route.ts`, `route.tsx`, `route.js` and framework equivalents; pages include every `page.*` and `layout.*` with data loading; server actions include every file with the framework's server directive. A surface kind with zero matches for a glob the framework supports is a recon error to investigate, not an empty category. Every way a request enters: API routes, server actions, page loaders, components that fetch on mount or on interaction, websocket/realtime handlers, workers, queue consumers, scheduled jobs, CLI tasks. Output: a table `surface_id | kind | path | handler | auth | natural unit of work | interactions exposed`. For pages, list the interactions (sort, filter, tab, paginate, expand) and what each one calls.

**R3 — Shared services and cross-cutting reads.** Permission resolution, tenant resolution, configuration/rule lookups, placement or reach computation, caches, data loaders, the HTTP client, the ORM wrapper. Output: for each, what it queries, whether it memoises, and every call site count (`grep -c`). These are the functions most often called per item.

**R4 — Scale, instrumentation and history.** Production scale reference (from a companion file, the user, or an analytics extract — ask if absent; fixtures are never a substitute), timing/metric wrappers and their sampling, existing performance tests or load tests and their data sizes, past performance incidents and fixes (`git log` for perf/slow/timeout/N+1/index/CPU; prior `INCIDENTS.md` if the user has one). Output: the scale table, the instrumentation gaps, and a list of fixed patterns with PR refs.

## architecture.md
Sections, in order: Overview · Scale reference (largest tenant, median tenant, stress cases, platform totals, growth rate; date and source) · Data model and tenancy (hot tables, indexes, RLS behaviour) · Entry surfaces table · Shared resolvers and their call counts · Instrumentation and its gaps · Known past patterns · Selected companions and why · Out-of-scope paths and why.

## Coverage units
A unit is `surface × class` (from `PERF-CLASSES.md` and companions) or a journey. IDs are deterministic: `<surface_id>/<class_id>` and `journey/<slug>`. Seed:
- For every surface: the classes that can apply to its kind (a page gets C1–C5, C8–C12, C14; a job gets C1–C3, C7, C8, C13, C16; a query gets C1, C3, C4, C13, C15; companions add theirs).
- For every page with interactions: one journey unit per realistic sequence of 2–4 interactions, derived from R2 (open → switch tab → sort → paginate). `deep` splits journeys per interaction; `quick` coarsens to surface × class only.
- Priority order: (1) interactive paths serving the largest tenant's hot tables; (2) shared resolvers with the highest call-site counts; (3) surfaces touched by past incidents; (4) changed source since the prior run; (5) everything else. Ties break by ID.

`coverage-ledger.json`:
```json
{
  "run_id": "...", "profile": "standard", "scope_paths": ["."], "prior_run": null,
  "units": [
    {"coverage_id": "api/orders.list/C1", "surface": "api/orders.list", "class": "C1",
     "starting_paths": ["app/api/orders/route.ts"], "priority": 1,
     "status": "planned", "wave": 0, "agent_id": null,
     "reviewed_paths": [], "checks": [], "candidate_fingerprints": [], "unresolved_facts": [],
     "reason": null, "attempts": []}
  ]
}
```
Statuses: `planned`, `in_progress`, `covered`, `candidate`, `blocked`, `deferred`, `out_of_scope`. Only the parent writes the ledger. Run `scripts/validate-ledger.cjs` after creating it and after every update.

## Prior runs
Read every prior `coverage-ledger.json` and `findings.json`. For each prior `confirmed` finding, compare current source: unchanged → carry as a candidate for re-verification only (exclude its root cause from hunters so they don't re-find it, but still verify it); changed → a planned revalidation unit. Prior `needs_validation`, `deferred`, `blocked` and changed-source units become current work. A prior `quick` or scoped run contributes evidence and gaps only, never "the rest is fine". If no prior run exists, say so in the report.
