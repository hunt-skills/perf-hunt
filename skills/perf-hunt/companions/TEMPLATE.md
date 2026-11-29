# Companion — <your application>

Copy this file to `companions/<app>.md`, fill every section, and select it (with `multi-tenant-db.md` if your database is shared across tenants) when hunting that application. Keep it short; hunters receive it verbatim. Update the scale reference on a schedule and keep the date and source line — a stale or fixture-based N is the most common way a cost model goes wrong.

## Scale reference (<source>, <date>; aggregate counts only)
| Driver | Largest tenant / account | Note |
|---|---|---|
| <top-level entity, e.g. sites> | | |
| <main record, e.g. users> | | next largest: |
| <high-volume child, e.g. events> | | |
| <other hot tables> | | |

| Stress case | Value |
|---|---|
| <a tenant shaped differently from the largest — many sites, few records> | |
| <reach of one admin, if permissions compute reach> | |
| Median tenant | |
| Platform totals for cross-tenant tables | |

Say which case to use for which classes (data volume for C1/C3/C4/C5/C13; reach or breadth for M2/M4 and anything looping over the top-level entity). State which tables are not available locally so findings depending on their size become `needs_validation`.

## Known patterns (from past incidents and fixes, with refs)
One line each: the shape, the class it maps to, the multiplier seen. Hunters search for the same shape elsewhere and emit its signature.

## Hot paths and tables (start here)
The pages, routes, jobs and tables that serve the largest tenant or carry the most traffic.

## Existing guards (mitigations, not preventing controls)
Statement timeouts, admission pools, alarms, existing lints or perf tests and their data sizes.

## Structural fixes to recommend when a pattern recurs
e.g. large-tenant fixture in CI · statement-count budget per route in integration tests · await-in-loop lint for service reads · tenant-predicate lint for RLS tables · duration metric on every route and job.
