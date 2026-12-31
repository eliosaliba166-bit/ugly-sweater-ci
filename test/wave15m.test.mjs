// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

test('outsider score states the current estimate and remaining evidence gaps', async () => {const score=await readFile('SCORE.md','utf8');for(const phrase of ['Impact | 2/10','Technology | 7/10','recorded responses','no live Sprite'])assert.ok(score.toLowerCase().includes(phrase.toLowerCase()),phrase)});

test('Wave 15M README and adoption guide explain typed CSV summaries plainly', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /For one CSV sheet, run/);
  assert.match(guide, /Diagnosis and coverage count each run URL once/);
  assert.match(guide, /No owner trials have been recorded/);
  assert.match(guide, /No real-repository comparison has been recorded/);
});

test('package builders include the current wave evidence', async()=>{const builder=await readFile('tools/build-export.mjs','utf8');assert.match(builder,/scenarios.mjs/);assert.match(builder,/doc-check.mjs/);assert.match(builder,/AUDIT.md/);const release=await readFile('tools/build-release.mjs','utf8');assert.match(release,/AUDIT.md/)});

test('tour cleanup terminates Edge descendants and retries temporary profile locks', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  assert.ok(tour.indexOf("run('taskkill'") < tour.indexOf('await Promise.all([stop(browser)'));
  assert.match(tour, /attempt < 100/);
});

