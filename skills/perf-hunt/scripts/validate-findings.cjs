#!/usr/bin/env node
// Zero-dependency validator for findings.json. Usage: node validate-findings.cjs findings.json
const fs = require('fs');
const file = process.argv[2];
if (!file) { console.error('usage: validate-findings.cjs <findings.json>'); process.exit(2); }
const errs = [];
let doc;
try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('invalid JSON: ' + e.message); process.exit(1); }
const FP = /^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$/;
for (const k of ['run_id', 'profile', 'run_status', 'records']) if (!(k in doc)) errs.push(`missing top-level ${k}`);
if (!['quick', 'standard', 'deep'].includes(doc.profile)) errs.push('profile must be quick|standard|deep');
if (!['complete', 'incomplete'].includes(doc.run_status)) errs.push('run_status must be complete|incomplete');
if (doc.run_status === 'incomplete' && !doc.incomplete_reason) errs.push('incomplete run needs incomplete_reason');
const seen = new Set();
(doc.records || []).forEach((r, i) => {
  const at = `records[${i}] (${r.fingerprint || 'no fingerprint'})`;
  for (const k of ['fingerprint', 'verdict', 'class', 'title', 'trace', 'coverage_ids']) if (!(k in r)) errs.push(`${at}: missing ${k}`);
  if (r.fingerprint && !FP.test(r.fingerprint)) errs.push(`${at}: bad fingerprint`);
  if (r.fingerprint && /:\d+$/.test(r.fingerprint)) errs.push(`${at}: fingerprint must not end in a line number`);
  if (seen.has(r.fingerprint)) errs.push(`${at}: duplicate fingerprint`); seen.add(r.fingerprint);
  if (!Array.isArray(r.trace) || r.trace.length === 0) errs.push(`${at}: trace must be non-empty`);
  if (!Array.isArray(r.coverage_ids) || r.coverage_ids.length === 0) errs.push(`${at}: coverage_ids must be non-empty`);
  if (r.verdict === 'confirmed') {
    for (const k of ['driver', 'n_at_scale', 'n_source', 'multiplier_per_request', 'estimate', 'threshold', 'severity', 'smallest_fix', 'verified_by']) if (!(k in r) || r[k] === null || r[k] === '') errs.push(`${at}: confirmed needs ${k}`);
    if (!['critical', 'high', 'medium', 'low'].includes(r.severity)) errs.push(`${at}: bad severity`);
    if (/fixture|seed|test data/i.test(r.n_source || '')) errs.push(`${at}: n_source must not be fixture data`);
    if (!Array.isArray(r.verified_by) || r.verified_by.length === 0) errs.push(`${at}: confirmed needs verified_by`);
  } else if (r.verdict === 'needs_validation') {
    if (!r.missing_fact) errs.push(`${at}: needs_validation needs missing_fact`);
    if ('severity' in r) errs.push(`${at}: needs_validation must not have severity`);
  } else if (r.verdict === 'rejected') {
    if (!r.rejection_reason) errs.push(`${at}: rejected needs rejection_reason`);
  } else errs.push(`${at}: bad verdict`);
});
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
const c = doc.records.filter(r => r.verdict === 'confirmed').length, n = doc.records.filter(r => r.verdict === 'needs_validation').length, j = doc.records.filter(r => r.verdict === 'rejected').length;
console.log(`ok: ${c} confirmed, ${n} needs_validation, ${j} rejected`);
