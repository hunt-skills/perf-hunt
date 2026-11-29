# Phases 3–6 — Validation, output, verification, report

## Phase 3 — Candidate validation
Every unique candidate goes to a fresh verifier (Opus) that did not hunt it. The verifier receives `architecture.md`, the candidate record, and the selected class block. Its job is to disprove:
- Find the bound the hunter missed (a `LIMIT` in a lower layer, a cap in the client contract, a feature gate that limits N).
- Find the control (a cache in front of the resolver, a data loader that batches, an index whose leading column does match).
- Re-derive N from the scale reference independently; re-derive the estimate.
- Where bounded local observation is possible, do it: `EXPLAIN` on a local database for plan shape, a query-count from an existing test with logging. Never staging or production.

Verdicts:
- `confirmed` — the trace holds, no preventing control applies, N and the estimate are derived from the scale reference, and the threshold is crossed. Severity assigned here, never earlier: `critical` (shared-resource exhaustion or interactive path > 5 s at an existing tenant), `high` (interactive > 1 s at an existing tenant, or job exceeds its window), `medium` (crosses threshold only at growth or on enabling configuration; or background path linear in tenant size), `low` (material but bounded; C6, C14, constant-but-high statement counts).
- `needs_validation` — a specific fact is not source-visible: a live row count, an index's actual use, a cache's hit rate. Record the exact fact and how to obtain it. No severity.
- `rejected` — disproved; record the preventing control or the corrected N so hunters do not re-raise it.

The verifier also writes the `smallest_fix`: the narrowest source change that removes the driver (hoist the resolver, add the predicate, add `take`, select the fields), and whether a structural fix (signature → lint rule, large-tenant fixture, statement budget) should follow.

## Phase 4 — Structured output
Write every verdict to `findings.json` matching `report-schema.json`; run `scripts/validate-findings.cjs`. Update the ledger (units with a confirmed candidate stay `candidate`; rejected-only units become `covered`); run `scripts/validate-ledger.cjs`. Both must pass before Phase 5.

## Phase 5 — Independent record verification
For each `confirmed` record, one fresh agent re-reads the trace against current source and re-checks the estimate arithmetic. Corrections that change the trace or the severity get one more independent verifier. Reconcile `findings.json`; re-validate.

## Phase 6 — Report
Derive, never hand-write, from `findings.json`, `signatures.json` and the ledger:
- `REPORT.md` — opens with the coverage statement (units planned/covered/candidate/deferred/out-of-scope; prior run or none; profile; budget), then confirmed findings ranked by severity then estimate, each in six lines: title · where (trace head) · driver and N · estimate · smallest fix · structural fix. Then a section "Patterns in this codebase" that groups findings by class and names any class whose signature hit count suggests it is the default way reads are written here. Then needs_validation count and the top facts to collect. No live-probe instructions.
- `FINDINGS-DETAIL.md` — full records.
- `NEEDS-VALIDATION.md` — each unresolved fact, how to obtain it safely, and which fingerprints it unblocks.
- `SIGNATURES.md` — each signature, tool, pattern, hit count, the confirmed instance behind it, and the proposed lint/CI rule.
- `TICKETS.md` — one block per confirmed finding: title, severity, estimate, trace head, smallest fix, acceptance check (what measurement proves it fixed).

If the run is incomplete, the first section of `REPORT.md` says so, with the reason and the affected units.
