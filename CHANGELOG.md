# Changelog

## v0.1.0 — 2026-11-29
First public release. Developed over five audit runs on a large multi-tenant application; the following were learned in the field and are part of this version:
- Coverage ledger with deterministic unit IDs, journey units, and prior-run carry-over
- Hunter sizing counts surfaces (all classes per surface), not surface × class units
- Candidates are deduplicated against prior runs before any verifier is spent
- Critic passes capped at three in `standard` (a fourth only if the third accepted more than two units)
- Signatures must compile and hit their own origin before they are stored; sweeps run over every source file by glob, never over barrel re-exports
- Recon enumerates route handlers by all framework globs (`route.ts`, `route.tsx`, `route.js`) and reports counts so gaps are visible
- Reachability reads of out-of-scope clients are allowed, read-only and disclosed
- Model table per role and prompt-caching layout to keep cost bounded
- Zero-dependency validators for the ledger and findings
