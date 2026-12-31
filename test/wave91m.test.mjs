// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');
const trial = (id, cohort, extra = {}) => ({
  trial_id: id, repo: 'owner/repo', real: true, instruction_version: 'v1.1', cohort,
  start_date: '2026-12-30', ...extra,
});

test('Impact stays unmeasured when no human records exist', () => {
  const result = summarizeImpact({ asOf });
  assert.equal(result.setup.status, 'not measured');
  assert.equal(result.setup.completion_rate, null);
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.task_correctness.status, 'not measured');
  assert.equal(result.setup.matched_comparisons.length, 0);
});

test('fixture or unverified starts cannot inflate human trial denominators', () => {
  const result = summarizeImpact({ asOf, setup: [
    trial('fixture_01', 'baseline', { real: false, completion_date: '2026-12-31' }),
    trial('realtrial1', 'baseline'),
  ] });
  assert.equal(result.setup.trials, 1);
  assert.equal(result.setup.completion_rate, 0);
  assert.equal(result.setup.invalid, 1);
});

test('missing task outcomes remain in the started cohort denominator', () => {
  const result = summarizeImpact({ asOf, setup: [trial('baseline1', 'baseline'), trial('postuse01', 'post-use')] });
  assert.deepEqual(result.task_correctness.by_cohort.baseline, { trials: 1, matched: 0, mismatched: 0, unavailable: 0, missing: 1 });
  assert.deepEqual(result.task_correctness.by_cohort['post-use'], { trials: 1, matched: 0, mismatched: 0, unavailable: 0, missing: 1 });
});

test('matched cohort comparisons show raw denominators and make no causal claim', () => {
  const result = summarizeImpact({ asOf, setup: [
    trial('baseline1', 'baseline', { completion_date: '2026-12-31' }),
    trial('postuse01', 'post-use'),
    trial('postuse02', 'post-use', { completion_date: '2026-12-31' }),
  ] });
  assert.deepEqual(result.setup.matched_comparisons[0].baseline, { completed: 1, trials: 1, completion_rate: 1 });
  assert.deepEqual(result.setup.matched_comparisons[0].post_use, { completed: 1, trials: 2, completion_rate: 0.5 });
  assert.equal(result.setup.matched_comparisons[0].causal_claim, 'not established');
});

test('first screen shows named patch labels before the sweater artwork', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.ok(page.indexOf('id="patch-list"') < page.indexOf('id="sweater"'));
  assert.match(page, /patches are failed checks, blinking lights are flaky checks, and holes are skipped checks/);
  assert.match(page, /@media\(max-height:950px\)/);
  assert.match(page, /@media\(max-height:760px\) and \(min-width:651px\)\{\.sweater\{width:min\(100%,450px\)\}\}/);
  assert.doesNotMatch(page, /width:min\(100%,490px\)/);
});

test('demo path and refreshed tour keep source, sweater, action, and viewport in view', async () => {
  const [page, phone, desktop] = await Promise.all([
    readFile('public/index.html', 'utf8'),
    readFile('evidence/tour/00-first-view-390.viewport.json', 'utf8').then(JSON.parse),
    readFile('evidence/tour/01-first-view-1280x720.viewport.json', 'utf8').then(JSON.parse),
  ]);
  assert.match(page, /Start at the data label, press Knit now, then open Judge mode/);
  for (const view of [phone, desktop]) {
    assert.ok(view.documentWidth <= view.width, `document width ${view.documentWidth} must not exceed viewport ${view.width}`);
    assert.equal(view.sweaterVisible, true);
    assert.equal(view.sourceVisible, true);
    assert.equal(view.knitVisible, true);
  }
});

test('clean release excludes stale video artifacts and the checker accepts that package state', async () => {
  const [builder, exportBuilder, videoCheck, docCheck] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8'), readFile('tools/check-video-pack.mjs', 'utf8'), readFile('tools/doc-check.mjs', 'utf8'),
  ]);
  assert.match(builder, /rm\(join\(target,'video','ugly-sweater-ci-demo\.mp4'\)/);
  assert.match(builder, /rm\(join\(target,'video','render-manifest\.json'\)/);
  assert.match(builder, /checked PNG tour has 12 scenes/);
  assert.match(builder, /AUDIT-91M\.md/);
  assert.match(exportBuilder, /AUDIT-91M\.md/);
  assert.match(videoCheck, /stale MP4 and render manifest excluded/);
  assert.match(docCheck, /stale MP4 excluded from package/);
});
