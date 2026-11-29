# Phase 2 — Hunting waves

The parent assigns `planned` units to isolated hunters in priority order, launches them in parallel, consolidates results, runs shape search, then spends one fresh critic. Repeat until the critic is clean (`standard`/`deep`) or once (`quick`).

## Hunter prompt (every hunter gets exactly this, in this order)
1. Two-sentence role: find cost-boundary failures in the assigned units and return exactly one JSON object matching the result contract. Opus for interactive-path and journey units; Sonnet for query-only and job units in `standard`, Opus for everything in `deep`.
2. `architecture.md` verbatim.
3. Assigned coverage IDs with surface, class, starting paths, and natural unit of work.
4. The selected class blocks copied verbatim from `PERF-CLASSES.md` and the companions, including the Shared method. Never send names alone.
5. Excluded classes with a reason each.
6. Carried prior-confirmed root causes to skip (fingerprint + title only), and peer-owned unit IDs not to duplicate.
7. The candidate gate and the result contract below.
8. Its unique `scratch/` path. It writes nowhere else and never edits target source or run artifacts.

Before spawning, the parent checks each prompt against the unit's kind table in `RECON.md`: every applicable class block is present verbatim and every excluded class has a reason that matches the kind. A prompt that fails this check is fixed before launch, not patched with a follow-up hunter.

Reachability: a hunter or verifier may read a client or caller outside the scope (a mobile app, a sibling package, a job scheduler) read-only, solely to establish whether a route or function is actually called and how often; it reports what it read and never hunts there.

Journey hunters additionally: trace each interaction in the sequence from the UI event to the data calls, record the cost of each step, and specifically look for what the later step causes that the earlier one did not (a sort that reloads everything; a tab that fires one call per item; pagination that recomputes the count).

## Candidate gate
A candidate must have:
1. A complete repository-relative source trace from entry to the expensive operation, with the strongest preventing control named and why it does not apply.
2. A cost model: driver, N from the scale reference, multiplier per request, estimate with the anchors, threshold crossed (interactive > ~1 s, scales with tenant size, grows with platform history, exceeds job window, memory beyond limit).
3. A fingerprint derived from the root cause, stable across waves: `<path-without-line>:<function>:<class>` matching `^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$`, no line numbers, wave, agent or severity.
4. If N or a control is not knowable from source plus the scale reference: `needs_validation` with the exact missing fact. No severity.
5. A missing best practice with no growing driver is `hardening`, not a candidate. A candidate disproved by source is not returned.
6. Empty candidate array when nothing survives.

## Result contract
```json
{
  "agent_id": "h-03", "units": [
    {"coverage_id": "...", "status": "covered|candidate|blocked",
     "reviewed_paths": ["..."], "checks": ["what I traced and ruled out, one line each"],
     "unresolved_facts": ["..."], "reason": null}
  ],
  "candidates": [
    {"fingerprint": "...", "class": "C2", "title": "...",
     "trace": ["file:line — step", "..."], "preventing_control": "none | <control> because <why it doesn't apply>",
     "driver": "...", "n_at_scale": 400, "n_source": "architecture.md scale reference, sites", "multiplier_per_request": 2,
     "estimate": "~800 lookups × ~5 ms ≈ 4 s on the site page", "threshold": "interactive > 1 s",
     "proposed_verdict": "confirmed|needs_validation", "missing_fact": null,
     "signature": {"tool": "ast-grep|semgrep|grep", "pattern": "...", "paths": ["services/"]},
     "smallest_fix": "one sentence"}
  ],
  "hardening": ["..."], "uncovered": [{"surface": "...", "class": "...", "starting_paths": ["..."], "reason": "..."}]
}
```

## Parent consolidation
Map each unit result to exactly one assigned ID; reject duplicates or unknown IDs. Copy reviewed paths, checks, fingerprints and unresolved facts into the ledger. Merge candidates by fingerprint, then by root cause: one root cause with several entry paths is one candidate with the strongest trace. Then compare every surviving fingerprint and root cause against the prior runs' `findings.json`: a match to a prior `confirmed` or `rejected` record is recorded on the unit as `duplicate_of: <fingerprint>` and is not sent to a verifier; a match to a prior `needs_validation` record is merged into that record's revalidation unit. Write the ledger after every merge so an interrupted or rate-limited session resumes without loss. Malformed results leave the unit `planned` for reassignment. Validate the ledger.

## Shape search (after every wave)
For every surviving candidate with a `signature`, the parent runs it across every source file in scope by file glob (never by module entry points or barrel/index re-export files, which hide the implementation); the parent checks that the file count searched matches the glob count from recon before accepting the sweep (`ast-grep --pattern`, `semgrep -e`, or `grep -rn`; use what is installed, never install). Each hit outside already-covered units becomes a new `planned` unit `<surface>/<class>` tagged `from_signature: <fingerprint>` at priority 2. Before storing a signature, test it: it must compile with its tool and must hit the confirmed instance it came from; a signature that fails either is sent back to the hunter once, then dropped with a note. Record every signature in `signatures.json` with its hit count — these become `SIGNATURES.md` in the report and are the lint-rule candidates. A signature with many hits and one confirmed instance is strong evidence the pattern is the codebase's default way to write that read; say so in the report.

## Critic wave
After consolidation and shape search, one fresh critic (Opus) receives `architecture.md`, the full ledger, candidate fingerprints and states, and prior-run gaps. It reads source; it proposes coverage, not findings. It returns:
```json
{"missing_units": [{"surface": "...", "class": "...", "starting_paths": ["..."], "reason": "source-backed gap"}],
 "reassign_ids": ["unit closed without adequate checks"], "journeys_missing": ["open X → sort → paginate"],
 "stop": false}
```
It looks for: surfaces in R2 with no unit; shared resolvers from R3 whose call sites were not traced; hot tables with no C13 unit; pages with interactions but no journey; units marked `covered` with thin `checks`; classes excluded without reason. The parent accepts in-scope proposals, derives IDs, dedupes, archives any reassigned unit's live state into `attempts` and re-plans it with a fresh owner. `standard`: at most three critic passes; a fourth runs only if the third accepted more than two units. When the cap is reached, record remaining proposals as `deferred` with reason `critic_cap` and skip the final-clean critic. `deep`: repeat until a critic returns no accepted work, then one distinct final-clean critic. `quick`: one wave, one critic, accepted proposals recorded `deferred` with reason `quick_profile`.
