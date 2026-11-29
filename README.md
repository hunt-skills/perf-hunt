# perf-hunt

A coding-agent skill for repository-wide performance and scalability audits. It finds code whose cost grows with something the request did not ask for — the whole tenant, every site, all history — or that repeats per item what should run once, or that has no bound at all: the bugs that are invisible on fixture data and appear only when one real customer gets big.

The orchestration borrows from [Cloudflare's security-audit skill](https://github.com/cloudflare/security-audit-skill): a deterministic coverage ledger so "scanned the whole repo" is a checkable claim, isolated hunter agents with structured results, coverage critics that argue for what was missed, and adversarial verifiers that try to disprove every candidate. The content is performance: the evidence for a finding is a cost model — the driver, N at production scale, the multiplier per request, and an estimate — backed where possible by a query plan from a local database seeded at production scale.

## What it produces
- `REPORT.md` — findings ranked by impact × likelihood, grouped by root-cause family, with a coverage statement
- `FINDINGS-DETAIL.md` — the trace, cost model, plan evidence and verification for each finding
- `TICKETS.md` — one block per confirmed finding with an acceptance check
- `SIGNATURES.md` — every confirmed pattern as a grep/AST rule with its hit count across the repo: your lint-rule candidates
- `NEEDS-VALIDATION.md` — findings waiting on one production fact, with how to obtain it read-only
- `coverage-ledger.json`, `findings.json` — machine-readable, validated by the included scripts

## Install

**Claude Code** (2.1.275 or later), one step:

    /plugin install perf-hunt --marketplace hunt-skills/perf-hunt

Older versions, two steps: `/plugin marketplace add hunt-skills/perf-hunt`, then
`/plugin install perf-hunt@hunt-skills`.

**claude.ai**: Plugins → Add → Add marketplace → `https://github.com/hunt-skills/perf-hunt`,
then install perf-hunt from it.

**Manual**: unzip the release `.skill` into `~/.claude/skills/`, or copy `skills/perf-hunt/`
into `<repo>/.claude/skills/` for a project.

**For a whole team**, commit this to the project's `.claude/settings.json` and everyone
who opens the repo is prompted to install:

    {
      "extraKnownMarketplaces": {
        "hunt-skills": { "source": { "source": "github", "repo": "hunt-skills/perf-hunt" } }
      },
      "enabledPlugins": { "perf-hunt@hunt-skills": true }
    }

## Use

Installed as a plugin, the skill is `/perf-hunt:perf-hunt`; copied into a skills folder,
it is `/perf-hunt`. It also loads on its own when you ask for a performance audit.

    /perf-hunt:perf-hunt quick, scope to services/orders, output ~/perf-hunt/<repo>/run-1
## Use
```
/perf-hunt quick, scope to app/orders and services/orders, output ~/perf-hunt/<repo>/run-1
/perf-hunt standard, whole repo, prior_run ~/perf-hunt/<repo>/run-1
```
Start with reconnaissance only on a large repo — it reports the unit count so you can choose batches before spending agent time. A `standard` run on a hot subsystem of a few hundred units takes about an hour and a few million tokens with the default model table; see "Models and cost controls" in `SKILL.md`.

## Make it yours
1. Copy `companions/TEMPLATE.md` to `companions/<app>.md` and fill in the production scale reference (aggregate counts only). Without real numbers the cost model is fiction.
2. If your database is shared across tenants with a tenant column or row-level security, select `companions/multi-tenant-db.md` as well.
3. Stand up a local database seeded with synthetic data at those sizes, and give the hunters an `explain` script that runs as the application role. Plan shape is only meaningful with data; an empty database prefers sequential scans regardless of indexes.

## Safety
Read-only against the target. Nothing runs against staging or production; bounded local observation only. No package installs. Outputs are written outside the repository by default.

## Results
Used on a multi-tenant healthcare application (~630 entry surfaces, 6,900 coverage units): four batched runs and one consolidation produced 120+ confirmed findings, with four root causes covering most of them, and 161 signatures of which the top few became lint rules.

## License
MIT. See `LICENSE`.
