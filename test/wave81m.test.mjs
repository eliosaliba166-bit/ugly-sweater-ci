// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOUR_STEPS } from '../tools/tour.mjs';

test('Impact protocol keeps unavailable and declined tasks outside the started denominator with reasons', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /canonical run is unavailable, access is denied, or the participant declines before starting/);
  assert.match(protocol, /record an exclusion with its reason/);
  assert.match(protocol, /If the participant starts and then stops, keep that attempt in the denominator/);
  assert.match(protocol, /Report exclusions beside \(not inside\) the started-attempt denominator/);
});

test('Impact comparison predeclares its measure and forbids causal or general claims', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /Predeclare the primary measure and comparison before collecting either cohort/);
  assert.match(protocol, /completed unique starts \/ all valid unique starts/);
  assert.match(protocol, /does not establish that the tool caused the difference or that the result generalizes/);
});

test('Impact reporting preserves raw cohort counts and distinguishes verified secondary timing', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /Show the raw numerator and denominator for each cohort/);
  assert.match(protocol, /diagnosis time is secondary/);
  assert.match(protocol, /independently checked real-run records/);
  const summary = await readFile('docs/impact-trial-template.json', 'utf8');
  assert.match(summary, /"status": "empty template; no observations recorded"/);
});

test('Design tour starts with the source and refresh action before decision details', () => {
  assert.match(TOUR_STEPS[0][2], /recorded response label/);
  assert.match(TOUR_STEPS[1][1], /^knit$/);
  assert.match(TOUR_STEPS[3][1], /judge/);
  assert.ok(TOUR_STEPS.findIndex(step => step[1] === 'knit') < TOUR_STEPS.findIndex(step => /judge/.test(step[1])));
});

test('Design first-view capture records exact phone and desktop evidence with honest source and actions', async () => {
  for (const [file, width, height] of [['00-first-view-390.viewport.json', 390, 844], ['01-first-view-1280x720.viewport.json', 1280, 720]]) {
    const metric = JSON.parse(await readFile(`evidence/tour/${file}`, 'utf8'));
    assert.deepEqual([metric.width, metric.height], [width, height]);
    assert.ok(metric.documentWidth <= width, `${file} overflows horizontally`);
    assert.match(metric.sourceLabel, /Recorded GitHub data \(not live\)/);
    assert.equal(metric.knitLabel, 'Knit now');
    assert.equal(metric.sweaterVisible, true);
    assert.equal(metric.sourceVisible, true);
  }
});
