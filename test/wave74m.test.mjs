// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Impact evidence gates require complete trials, independent run checks, and a matched baseline', async () => {
  const impact = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(impact, /Keep every started attempt, including stopped and in-progress attempts/i);
  assert.match(impact, /reviewer who did not enter the row/i);
  assert.match(impact, /open the canonical public Actions run/i);
  assert.match(impact, /baseline collected before the tool is shown/i);
  assert.match(impact, /identical start\/stop definitions/i);
  assert.match(impact, /Current owner-trial, independent-review, baseline, adoption, and maintainer-outcome counts are zero recorded observations/i);
  assert.match(impact, /outcome rates and benefit remain \*\*not measured\*\*/i);
});

test('first-screen demo path names a source check, Knit action, and Judge evidence', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.match(page, /aria-label="Three-step demo"/);
  assert.match(page, /Check the recorded-data label above/);
  assert.match(page, /href="#knit"[^>]*>Press <b>Knit now<\/b>/);
  assert.match(page, /href="#judge"[^>]*>Open Judge mode to inspect request paths/);
  const tour = await readFile('tools/tour.mjs', 'utf8');
  assert.match(tour, /00-first-view-390/);
  assert.match(tour, /01-first-view-1280x720/);
  assert.match(tour, /sourceVisible/);
  assert.match(tour, /knitVisible/);
  assert.match(tour, /documentWidth > width/);
});
