// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { TOUR_STEPS } from '../tools/tour.mjs';

const setup = { trial_id: 'trial_1010', repo: 'owner/repo', real: true, instruction_version: 'version-1', start_date: '2026-12-30' };
const task = { trial_id: 'trial_1010', repo: 'owner/repo', real: true, instruction_version: 'version-1', run_url: 'https://github.com/owner/repo/actions/runs/1010', run_conclusion: 'failure', run_date: '2026-12-30', expected_check: 'unit', reported_check: 'unit', disposition: 'match' };

test('Impact 101-1: empty owner and independent evidence gaps stay explicit', () => {
  const result = summarizeImpact({ asOf: new Date('2026-12-31T23:59:59Z') });
  assert.deepEqual(result.evidence_gaps, {
    owner_trials: 'not measured', independent_run_review: 'not established by this summary', diagnosis_time: 'not measured',
    matched_baseline: 'not measured', maintainer_outcome: 'not measured', adoption: 'not measured',
  });
});

test('Impact 101-2: submitted task rows do not count as independent review or adoption', () => {
  const result = summarizeImpact({ setup: [setup], task_results: [task], asOf: new Date('2026-12-31T23:59:59Z') });
  assert.equal(result.human_impact.status, 'not measured');
  assert.equal(result.evidence_gaps.owner_trials, 'owner-reported; not independently verified');
  assert.equal(result.evidence_gaps.independent_run_review, 'not established by this summary');
  assert.equal(result.evidence_gaps.adoption, 'not measured');
});

test('Impact 101-3: baseline comparisons stay descriptive and maintainer outcomes stay separate', () => {
  const rows = [
    { ...setup, trial_id: 'baseline101', cohort: 'baseline', completion_date: '2026-12-31' },
    { ...setup, trial_id: 'postuse101', cohort: 'post-use', completion_date: '2026-12-31' },
  ];
  const result = summarizeImpact({ setup: rows, asOf: new Date('2026-12-31T23:59:59Z') });
  assert.equal(result.evidence_gaps.matched_baseline, 'descriptive only; causal effect not established');
  assert.equal(result.evidence_gaps.maintainer_outcome, 'not measured');
  assert.equal(result.human_impact.status, 'not measured');
});

test('Design 101-1: opening tour identifies the page, action and evidence limit immediately', async () => {
  const first = TOUR_STEPS.slice(0, 2).map(step => step[2]).join(' ').toLowerCase();
  assert.match(first, /recorded data, not live/);
  assert.match(first, /owner outcomes not measured/);
  assert.match(first, /knit now/);
  const html = await readFile('public/index.html', 'utf8');
  for (const selector of ['id="source-chip"', 'id="sweater"', 'id="knit"']) assert.ok(html.includes(selector), `missing first-view ${selector}`);
});

test('Design 101-2: refreshed first-view images and viewport records agree with their honest captions', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    const png = await readFile(`evidence/tour/${name}.png`);
    const caption = await readFile(`evidence/tour/${name}.caption.txt`, 'utf8');
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.documentWidth <= width && metrics.sweaterVisible && metrics.sourceVisible && metrics.knitVisible);
    assert.match(caption, /local recorded.*not live/i);
    assert.match(caption, /outcomes are not measured/i);
  }
});

test('PM: current wave audit and regression ship in both fresh package builders', async () => {
  const [release, exported] = await Promise.all([readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8')]);
  assert.match(release, /AUDIT-101M\.md/);
  assert.match(exported, /AUDIT-101M\.md/);
  assert.match(release, /'test'/);
  assert.match(exported, /'test'/);
});
