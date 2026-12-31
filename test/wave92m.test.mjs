// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');
const setup = { trial_id: 'trial_0001', repo: 'owner/repo', real: true, instruction_version: 'v1.1', cohort: 'baseline', start_date: '2026-12-30' };
const result = (run_date, extra = {}) => ({ trial_id: setup.trial_id, repo: setup.repo, real: true, instruction_version: setup.instruction_version, run_url: `https://github.com/${setup.repo}/actions/runs/12`, run_conclusion: 'failure', run_date, expected_check: 'unit', reported_check: 'unit', disposition: 'match', ...extra });

test('Impact: task outcomes dated before trial start are excluded', () => {
  const summary = summarizeImpact({ asOf, setup: [setup], task_results: [result('2026-12-29')] });
  assert.equal(summary.task_correctness.matched, 0);
  assert.equal(summary.task_correctness.missing, 1);
  assert.equal(summary.task_correctness.invalid, 1);
});

test('Impact: same-day task outcome remains valid at the trial boundary', () => {
  const summary = summarizeImpact({ asOf, setup: [setup], task_results: [result('2026-12-30')] });
  assert.equal(summary.task_correctness.matched, 1);
  assert.equal(summary.task_correctness.missing, 0);
});

test('Impact: task outcome from another instruction version cannot count', () => {
  const summary = summarizeImpact({ asOf, setup: [setup], task_results: [result('2026-12-30', { instruction_version: 'v2.0' })] });
  assert.equal(summary.task_correctness.matched, 0);
  assert.equal(summary.task_correctness.invalid, 1);
});

test('Impact: completed trial cannot also carry an abandoned reason', () => {
  const summary = summarizeImpact({ asOf, setup: [{ ...setup, completion_date: '2026-12-31', reason: 'owner stopped early' }] });
  assert.equal(summary.setup.trials, 0);
  assert.equal(summary.setup.invalid, 1);
});

test('Impact: unavailable outcomes without reported text deduplicate safely', () => {
  const unavailable = result('2026-12-30', { disposition: 'unavailable', reported_check: undefined });
  const summary = summarizeImpact({ asOf, setup: [setup], task_results: [unavailable, { ...unavailable }] });
  assert.equal(summary.task_correctness.unavailable, 1);
  assert.equal(summary.task_correctness.duplicates, 1);
});

test('Design: tour waits for named patch data before saving first-view captures', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  assert.match(tour, /patchesReady/);
  assert.match(tour, /latest\.imageReady && latest\.patchesReady && latest\.revealFinished/);
});

test('Design: first-view source and patch legend are announced accessibly before sweater art', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.match(page, /id="patch-list"[^>]*aria-live="polite"/);
  assert.match(page, /\.patch-list\{[^}]*font:700 16px\/1\.35 Arial,sans-serif\}/);
  assert.ok(page.indexOf('id="source-chip"') < page.indexOf('id="patch-list"'));
  assert.ok(page.indexOf('id="patch-list"') < page.indexOf('id="sweater"'));
});
