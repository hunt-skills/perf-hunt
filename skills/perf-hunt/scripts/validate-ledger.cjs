#!/usr/bin/env node
// Zero-dependency validator for coverage-ledger.json. Usage: node validate-ledger.cjs coverage-ledger.json
const fs = require('fs');
const file = process.argv[2];
if (!file) { console.error('usage: validate-ledger.cjs <coverage-ledger.json>'); process.exit(2); }
let doc;
try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('invalid JSON: ' + e.message); process.exit(1); }
const errs = [];
const STATUS = ['planned', 'in_progress', 'covered', 'candidate', 'blocked', 'deferred', 'out_of_scope'];
for (const k of ['run_id', 'profile', 'scope_paths', 'units']) if (!(k in doc)) errs.push(`missing top-level ${k}`);
const ids = new Set();
(doc.units || []).forEach((u, i) => {
  const at = `units[${i}] (${u.coverage_id || 'no id'})`;
  for (const k of ['coverage_id', 'surface', 'class', 'starting_paths', 'priority', 'status', 'wave']) if (!(k in u)) errs.push(`${at}: missing ${k}`);
  if (ids.has(u.coverage_id)) errs.push(`${at}: duplicate coverage_id`); ids.add(u.coverage_id);
  if (!STATUS.includes(u.status)) errs.push(`${at}: bad status ${u.status}`);
  if (['covered', 'candidate'].includes(u.status)) {
    if (!u.agent_id) errs.push(`${at}: ${u.status} needs agent_id`);
    if (!Array.isArray(u.reviewed_paths) || u.reviewed_paths.length === 0) errs.push(`${at}: ${u.status} needs reviewed_paths`);
    if (!Array.isArray(u.checks) || u.checks.length === 0) errs.push(`${at}: ${u.status} needs checks`);
  }
  if (u.status === 'candidate' && (!u.candidate_fingerprints || u.candidate_fingerprints.length === 0)) errs.push(`${at}: candidate needs fingerprints`);
  if (['deferred', 'blocked', 'out_of_scope'].includes(u.status) && !u.reason) errs.push(`${at}: ${u.status} needs reason`);
  if (u.status === 'in_progress' && !u.agent_id) errs.push(`${at}: in_progress needs agent_id`);
});
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
const tally = {}; for (const u of doc.units) tally[u.status] = (tally[u.status] || 0) + 1;
console.log('ok: ' + Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(', '));
