# Contributing

- Keep `SKILL.md` under 100 lines; put detail in the phase files.
- New performance classes go in `PERF-CLASSES.md` with all four parts: look for, confirm, cost model, signature.
- Domain-specific checks belong in a companion under `companions/`, not in the core files. Companions must not contain customer data; production scale references are aggregate counts only.
- Run both validators on a sample `findings.json` and `coverage-ledger.json` before opening a PR.
- Describe in the PR which real run surfaced the change and what it fixed.
