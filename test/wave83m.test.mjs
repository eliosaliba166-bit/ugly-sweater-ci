// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { TOUR_STEPS } from '../tools/tour.mjs';

test('Impact trial rows use non-identifying random IDs and freeze cohort role before results', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /random study ID with no name, email, account handle, or key that can identify a participant/);
  assert.match(protocol, /cohort, and whether it is baseline or post-use before the attempt/);
  assert.match(protocol, /Do not combine cohorts after changing instructions or reclassify a cohort after seeing its results/);
});

test('Impact claims remain gated on matched evidence and outside review', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /same task and event definitions/);
  assert.match(protocol, /independent reviewer must open each canonical Actions run/);
  assert.match(protocol, /does not establish that the tool caused the difference/);
  const summary = await readFile('docs/impact-trial-template.json', 'utf8');
  assert.equal(JSON.parse(summary).status, 'empty template; no observations recorded');
});

test('Design tour evidence has refreshed phone and desktop captures and ordered demo steps', async () => {
  assert.match(TOUR_STEPS[0][2], /recorded response label/);
  assert.match(TOUR_STEPS[1][1], /^knit$/);
  assert.match(TOUR_STEPS[3][1], /judge/);
  for (const file of ['00-first-view-390.png', '01-first-view-1280x720.png']) {
    const info = await stat(`evidence/tour/${file}`);
    assert.ok(info.size > 10_000, `${file} should be a real refreshed screenshot`);
  }
});
