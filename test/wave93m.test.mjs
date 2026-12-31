// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');
const setup = { trial_id: 'trial_0001', repo: 'owner/repo', real: true, instruction_version: 'v1.1', cohort: 'baseline', start_date: '2026-12-30' };
const result = run_date => ({ trial_id: setup.trial_id, repo: setup.repo, real: true, instruction_version: setup.instruction_version, run_url: `https://github.com/${setup.repo}/actions/runs/12`, run_conclusion: 'failure', run_date, expected_check: 'unit', reported_check: 'unit', disposition: 'match' });

test('Impact: a task result after trial completion is invalid and stays missing', () => {
  const summary = summarizeImpact({ asOf, setup: [{ ...setup, completion_date: '2026-12-30' }], task_results: [result('2026-12-31')] });
  assert.equal(summary.task_correctness.matched, 0);
  assert.equal(summary.task_correctness.missing, 1);
  assert.equal(summary.task_correctness.invalid, 1);
});

test('Impact: stopped trial task results are excluded when stop date is not recorded', () => {
  const summary = summarizeImpact({ asOf, setup: [{ ...setup, stopped_at_step: 'Knit now', reason: 'could not continue' }], task_results: [result('2026-12-30')] });
  assert.equal(summary.task_correctness.matched, 0);
  assert.equal(summary.task_correctness.missing, 1);
  assert.equal(summary.task_correctness.invalid, 1);
});

test('Design: regenerated 390 and 1280 first-view captures are real PNGs with matching viewport evidence', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const [png, record] = await Promise.all([
      readFile(`evidence/tour/${name}.png`),
      readFile(`evidence/tour/${name}.viewport.json`, 'utf8').then(JSON.parse),
    ]);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.equal(record.width, width);
    assert.equal(record.height, height);
    assert.ok(record.documentWidth <= width);
    assert.equal(record.sweaterVisible, true);
    assert.equal(record.sourceVisible, true);
    assert.equal(record.knitVisible, true);
  }
});

test('Design: tour screenshot readiness waits for source, sweater, patch data, and reveal completion', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  assert.match(tour, /latest\.imageReady && latest\.patchesReady && latest\.revealFinished/);
});
