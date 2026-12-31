// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { TOUR_STEPS } from '../tools/tour.mjs';

const setup = { trial_id: 'trial_1000', repo: 'owner/repo', real: true, instruction_version: 'version-1', start_date: '2026-12-30' };
const task = { trial_id: 'trial_1000', repo: 'owner/repo', real: true, instruction_version: 'version-1', run_url: 'https://github.com/owner/repo/actions/runs/1000', run_conclusion: 'failure', run_date: '2026-12-30', expected_check: 'unit', reported_check: 'unit', disposition: 'match' };

test('Impact 100-1: empty evidence states that human impact is not measured', () => {
  const result = summarizeImpact({ asOf: new Date('2026-12-31T23:59:59Z') });
  assert.deepEqual(result.human_impact, {
    status: 'not measured', owner_trial_starts: 0, task_results: 0,
    claim: 'No causal or general user-benefit conclusion is established by these records.',
  });
});

test('Impact 100-2: supplied trial/task records cannot imply a benefit result', () => {
  const result = summarizeImpact({ setup: [setup], task_results: [task], asOf: new Date('2026-12-31T23:59:59Z') });
  assert.deepEqual([result.human_impact.status, result.human_impact.owner_trial_starts, result.human_impact.task_results], ['not measured', 1, 1]);
  assert.match(result.human_impact.claim, /No causal or general user-benefit conclusion/);
});

test('Impact 100-3: cohort differences remain descriptive and do not change impact status', () => {
  const rows = [
    { ...setup, trial_id: 'trial_1001', cohort: 'baseline', completion_date: '2026-12-31' },
    { ...setup, trial_id: 'trial_1002', cohort: 'post-use', instruction_version: 'version-1' },
  ];
  const result = summarizeImpact({ setup: rows, asOf: new Date('2026-12-31T23:59:59Z') });
  assert.equal(result.setup.matched_comparisons.length, 1);
  assert.equal(result.setup.matched_comparisons[0].causal_claim, 'not established');
  assert.equal(result.human_impact.status, 'not measured');
});

test('Design 100-1: first-view demo links target source, action, and Judge mode', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.deepEqual(TOUR_STEPS.slice(0, 4).map(step => step[1]), ['/', 'knit', 'patch', 'judge']);
  assert.match(html, /href="#source-chip"/);
  assert.match(html, /href="#knit"/);
  assert.match(html, /href="#judge"/);
  assert.match(html, /id="source-chip"/);
  assert.match(html, /id="knit"/);
  assert.match(html, /id="judge"/);
});

test('Design 100-2: tour captures use the approved phone and desktop first-view sizes', async () => {
  for (const [file, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${file}.viewport.json`, 'utf8'));
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.documentWidth <= width && metrics.sweaterVisible && metrics.sourceVisible && metrics.knitVisible);
  }
});

test('PM: both package builders include the current audit and impact implementation', async () => {
  const release = await readFile('tools/build-release.mjs', 'utf8');
  const exported = await readFile('tools/build-export.mjs', 'utf8');
  assert.match(release, /AUDIT-100M\.md/);
  assert.match(release, /'tools'/);
  assert.match(exported, /AUDIT-100M\.md/);
  assert.match(exported, /summarize-impact\.mjs/);
});
