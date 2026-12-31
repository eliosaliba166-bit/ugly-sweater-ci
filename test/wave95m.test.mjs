// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');
const trial = (id, real = true) => ({ trial_id: id, repo: 'owner/repo', real, instruction_version: 'v1.1', cohort: 'baseline', start_date: '2026-12-30' });

test('Impact 95-1: empty and synthetic trials never become measured human impact', () => {
  const empty = summarizeImpact({ asOf });
  const synthetic = summarizeImpact({ asOf, setup: [trial('fixture_001', false)] });
  assert.equal(empty.setup.status, 'not measured');
  assert.equal(empty.setup.completion_rate, null);
  assert.equal(synthetic.setup.status, 'not measured');
  assert.equal(synthetic.setup.trials, 0);
  assert.equal(synthetic.setup.invalid, 1);
});

test('Impact 95-2: missing owner outcomes remain in denominators and rates stay descriptive', () => {
  const result = summarizeImpact({ asOf, setup: [trial('baseline_01'), { ...trial('postuse_01'), cohort: 'post-use', completion_date: '2026-12-31' }] });
  assert.deepEqual(result.setup.matched_comparisons[0].baseline, { completed: 0, trials: 1, completion_rate: 0 });
  assert.deepEqual(result.setup.matched_comparisons[0].post_use, { completed: 1, trials: 1, completion_rate: 1 });
  assert.equal(result.setup.matched_comparisons[0].causal_claim, 'not established');
});

test('Impact 95-3: conflicting same-run coverage reviews are excluded independent of row order', () => {
  const row = { real: true, repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/95', run_conclusion: 'failure', run_date: '2026-12-30', failures: 1, flaky: 0, skipped: 0, checks_compared: 4, mismatches: 1, review_notes: 'Compared all four named checks with the Actions run.' };
  const first = summarizeImpact({ asOf, coverage: [row, { ...row, mismatches: 0 }] });
  const reversed = summarizeImpact({ asOf, coverage: [{ ...row, mismatches: 0 }, row] });
  assert.equal(first.coverage.comparisons, 0);
  assert.equal(first.coverage.duplicates, 1);
  assert.equal(first.coverage.ambiguous, 1);
  assert.equal(first.coverage.mismatch_rate, null);
  assert.deepEqual(first.coverage, reversed.coverage);
  assert.equal(first.verification, 'not independently verified');
});

test('Design 95-1: refreshed 390 and 1280 first-view screenshots have exact dimensions and honest captions', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    const caption = (await readFile(`evidence/tour/${name}.caption.txt`, 'utf8')).toLowerCase();
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.match(caption, /recorded/);
    assert.match(caption, /not live/);
  }
});

test('Design 95-2: the demo tour opens with source, Knit now, named patch, then Judge mode', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  const steps = [...tour.matchAll(/\['(?:0[1-4]-[^']+)',\s*'([^']+)'/g)].slice(0, 4).map(match => match[1]);
  assert.deepEqual(steps, ['/', 'knit', 'patch', 'judge']);
  for (const phrase of ['recorded response', 'Knit now', 'failing checks', 'gateway paths only']) assert.match(tour, new RegExp(phrase, 'i'));
});

test('PM: both clean package builders ship this wave audit', async () => {
  const [release, exported] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(release, /AUDIT-95M\.md/);
  assert.match(exported, /AUDIT-95M\.md/);
});
