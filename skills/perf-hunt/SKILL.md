---
name: perf-hunt
description: Repository-wide performance and scalability bug hunt. Use this whenever the user asks to find performance problems, latency issues, slow pages or endpoints, N+1 queries, unbounded reads, missing pagination, over-fetching, scaling risks, "what will break at a big tenant", or to audit, scan or hunt a codebase for anything that gets slow as data grows — even if they don't say "performance". Also use it for a scoped hunt (one directory, one route, one diff). Orchestrates isolated hunter, critic and verifier agents over a deterministic coverage ledger and produces verified, cost-modelled findings plus shape signatures that become lint rules.
---

# perf-hunt

Turns the agent into a performance auditor. It finds code whose cost grows with something the request did not ask for — the whole tenant, every site, all history — or that repeats per item what should run once, or that has no bound at all. These bugs are invisible on fixture data and appear only when one real customer is big enough.

The machinery is borrowed from Cloudflare's security-audit skill: a coverage ledger so "scanned the whole repo" is a checkable claim, isolated hunters with structured results, coverage critics that argue for what was missed, and adversarial verifiers that try to disprove every candidate. The content is performance: the evidence for a finding is a **cost model**, not a trust-boundary violation.

## Files
| File | Read it when |
|---|---|
| `RECON.md` | Phase 1: building `architecture.md` and the coverage ledger |
| `HUNTING.md` | Phase 2: launching hunters, shape search, critic waves |
| `PERF-CLASSES.md` | Writing any hunter prompt: the generic class catalog, copied verbatim into prompts |
| `companions/multi-tenant-db.md` | The target has a shared database with row-level tenancy |
| `companions/TEMPLATE.md` | Writing a companion for your own application (scale reference, known patterns, hot paths) |
| `VALIDATION.md` | Phases 3–5: verifying candidates, writing findings, the report |
| `report-schema.json` | Validating `findings.json` |
| `scripts/validate-ledger.cjs`, `scripts/validate-findings.cjs` | After every ledger update and before the report |

## Operating modes
- **Full hunt** — "hunt performance bugs in this repo", "find what will get slow at scale". All phases, all artifacts.
- **Scoped hunt** — a path, a subsystem, a route, a user journey, or a diff between two refs. Same phases; everything outside scope is recorded `out_of_scope`, never `covered`. A scoped run reports itself as partial.
- **Guidance** — a question about performance of a specific function or query. Apply the class catalog and the cost-model discipline inline; no ledger or artifacts unless asked.

## Execution safety
- Read-only against the target. No edits to source, no commits, no branches. Hunters write only to their own `scratch/`.
- Never run anything against staging or production. Bounded local observation only: `EXPLAIN` on a local or disposable database, statement counting in an existing test with query logging, static type-check. If none is possible, the fact stays `needs_validation`.
- Output directory outside the repository, default `~/perf-hunt/<repo>/run-<date>/`. Write inside the repo only to a path the user names that version control ignores.
- No package installs. If a check needs one, record the blocker.

## Core principles
**A finding is a cost boundary failure.** The request asked for X; the code's cost scales with Y, where Y is bigger than X and the user cannot bound it. Or the code does per-item work that belongs per-request. Or the read has no bound at all. Deviation from a best practice with no driver that grows is a hardening note, not a finding.

**Evidence is a cost model.** Every confirmed finding carries: the source trace (file:line chain from entry to the expensive operation), the driver (what N is), N at production scale from the scale reference, the multiplier per request, and a napkin estimate. Fixture sizes are never N. If N is not knowable from source plus the scale reference, the exact missing fact goes in `needs_validation` with no severity.

**Severity is impact × likelihood.** Impact: interactive path above ~1 s, shared database CPU, background job past its window. Likelihood: does a tenant already cross the threshold, or will one within a year of growth? A dormant branch that activates on a configuration no tenant has yet is real but lower likelihood; say so.

**Adversarial validation.** The agent that checks a candidate is never the one that found it. Its job is to disprove: find the bound the hunter missed, the cache in front of the query, the index that does apply.

**Shape hunting.** Every confirmed finding yields a structural signature that can be searched deterministically across the repo. The hunter finds the first instance; the signature finds the rest; the signature later becomes a lint or CI rule so the pattern stops recurring.

**Separate what was looked at from what was found.** The ledger records coverage; `findings.json` records results. Never infer "no finding" from "no unit".

**Multiple runs are additive.** Prior ledgers and findings target the next run at gaps and changed source. One run never exhausts a repo.

## Profiles and budget
`quick` (one hunter wave, one critic, one verifier per candidate — for re-runs and first looks), `standard` (the workflow as written), `deep` (units split per journey and lifecycle mode, critics to a clean pass, separate verifier and final record verifier). A profile changes breadth and redundancy, never the evidence bar. When the user sets an agent budget, reserve critic and verifier calls before assigning hunters; a unit the budget cannot reach is `deferred` with a reason, never silently skipped.

## Models and cost controls
Set per role; the orchestrator passes the model when spawning each agent.
- Orchestrator: Opus. Hunter sizing counts surfaces, not surface × class units: a hunter takes all classes for each surface it is given. Hunters on pages, interactive paths and journeys: Opus, 3–5 surfaces each. Hunters on queries, tables, jobs, scripts: Sonnet, 10–15 surfaces each.
- Verifiers: Opus for candidates whose proposed severity is critical or high; Sonnet otherwise. Final record re-check (Phase 5): Opus, critical and high only; medium and low keep the verifier's verdict.
- Critics: Opus, at most three passes per run; a fourth runs only if the third accepted more than two units. Record any remaining gap as `deferred` with reason `critic_cap`.
- Mechanical work (running explain.sh, validating JSON, formatting reports): Haiku.
- Hunter context: begin at the unit's starting paths and follow traces outward; never read a surface outside the assigned units. Keep `architecture.md` and the class blocks at the top of every prompt, unchanged, so they are cached.
- `quick` profile for signature sweeps and consolidation runs.

## Workflow
1. **Reconnaissance** (`RECON.md`) — map data model, tenancy, hot tables, entry surfaces, instrumentation and the production scale reference into `architecture.md`; seed `coverage-ledger.json` with units = surface × class, plus journey units.
2. **Hunting waves** (`HUNTING.md`, `PERF-CLASSES.md`, companions) — isolated hunters per unit; structured JSON results; shape signatures run across the repo to seed new units; a fresh critic after every wave proposes missing coverage; loop until the critic is clean or the profile/budget stops it.
3. **Candidate validation** (`VALIDATION.md`) — fresh verifier per candidate tries to disprove it and completes the cost model.
4. **Structured output** — `findings.json` with `confirmed`, `needs_validation`, `rejected`; validate with the schema and scripts.
5. **Record verification** — fresh agents re-check every confirmed source trace and estimate.
6. **Report** — `REPORT.md` ranked by impact × likelihood, `SIGNATURES.md` (lint candidates), `NEEDS-VALIDATION.md` (facts to collect), `TICKETS.md` (one block per confirmed finding, ready to file).

End only in one of two states: all artifacts written and both validators pass, or `run_status: incomplete` with its reason and the gap disclosed in the report.

## Anti-patterns
1. Reporting a best-practice deviation with no growing driver as a finding.
2. Using fixture or test data sizes as N.
3. Estimating without naming the driver and the multiplier.
4. Guessing database plan behaviour instead of reading the schema and indexes (or running `EXPLAIN` locally).
5. Treating a `LIMIT` that trims output after an unbounded read as a bound.
6. Prose-only hunter results that cannot be deduplicated.
7. Giving `needs_validation` records a severity.
8. Letting the hunter that found a candidate also confirm it.
9. Claiming complete coverage from an agent-count or budget cap.
10. Writing the report before verification, or letting prose and JSON disagree.
