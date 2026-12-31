// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { summarizeImpactReviews } from '../tools/impact-review.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');

test('Impact evidence does not turn an empty owner trial into a benefit claim', () => {
  const result = summarizeImpact({ asOf });
  assert.equal(result.setup.status, 'not measured');
  assert.equal(result.setup.trials, 0);
  assert.equal(result.setup.completion_rate, null);
  assert.equal(result.verification, 'not independently verified');
});

test('Impact setup denominator retains stopped and in-progress starts and rejects duplicate IDs', () => {
  const result = summarizeImpact({ asOf, setup: [
    { trial_id: 'trial_0001', repo: 'owner/repo', real: true, instruction_version: 'v1.0', start_date: '2026-12-01', completion_date: '2026-12-02' },
    { trial_id: 'trial_0002', repo: 'owner/repo', real: true, instruction_version: 'v1.0', start_date: '2026-12-03', stopped_at_step: 'connector', reason: 'Permission was not available.' },
    { trial_id: 'trial_0003', repo: 'owner/repo', real: true, instruction_version: 'v2.0', start_date: '2026-12-04' },
    { trial_id: 'TRIAL_0001', repo: 'OWNER/REPO', real: true, instruction_version: 'v1.0', start_date: '2026-12-05', completion_date: '2026-12-05' },
  ] });
  assert.deepEqual([result.setup.trials, result.setup.completed, result.setup.stopped, result.setup.in_progress, result.setup.duplicates, result.setup.ambiguous, result.setup.completion_rate], [2, 0, 1, 1, 1, 1, 0]);
});

test('Impact coverage excludes fixture rows and only accepts a repo-matched failed run', () => {
  const row = { repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/78', real: true, run_conclusion: 'failure', run_date: '2026-12-30', failures: 1, flaky: 0, skipped: 0, checks_compared: 1, mismatches: 0, review_notes: 'Compared the named failed check to the run details.' };
  const result = summarizeImpact({ asOf, coverage: [{ ...row, real: false }, { ...row, repo: 'other/repo' }, row] });
  assert.deepEqual([result.coverage.comparisons, result.coverage.excluded, result.coverage.mismatch_rate], [1, 2, 0]);
  assert.equal(result.coverage.status, 'records supplied; not independently verified');
});

test('Impact independent review rejects owner review while retaining a later independent reviewer', () => {
  const run = 'https://github.com/owner/repo/actions/runs/78';
  const base = { run_url: run, reviewed_at: '2026-12-31T10:00:00Z', fields_checked: 'conclusion;date;check categories', disposition: 'match', note: 'Compared the named check conclusion and date.' };
  const result = summarizeImpactReviews({ records: [{ run_url: run, entered_by: 'owner_a' }], reviews: [{ ...base, reviewer_id: 'OWNER_A' }, { ...base, reviewer_id: 'reviewer_b' }], asOf });
  assert.deepEqual([result.invalid, result.match, result.unreviewed], [1, 1, 0]);
  assert.match(result.verification, /not independently verified/);
});

test('Design first-view evidence is current at exact phone and desktop sizes', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    const image = await readFile(`evidence/tour/${name}.png`);
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.sweaterVisible && metrics.sourceVisible && metrics.knitVisible && metrics.documentWidth <= width);
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1000);
  }
});

test('Design demo cue and action lead to inspectable Judge mode', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.match(page, /aria-label="Three-step demo"/);
  assert.match(page, /href="#source-chip"[\s\S]*href="#knit"[\s\S]*href="#judge"/);
  assert.match(page, /Recorded GitHub data \(not live\)/);
});

