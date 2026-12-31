// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Impact trial readiness covers owner starts, independent review, and baseline without claiming results', async () => {
  const impact = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(impact, /Owner-trial readiness \(not results\)/);
  assert.match(impact, /every started attempt, including stopped and in-progress attempts/i);
  assert.match(impact, /independent reviewer to open each cited Actions run/i);
  assert.match(impact, /baseline collected before the tool is shown/i);
  assert.match(impact, /all three evidence streams remain unmeasured/i);
});

test('first view offers an honest three-step path from source to Judge mode', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.match(page, /aria-label="Three-step demo"/);
  assert.match(page, /Check the recorded-data label above/);
  assert.match(page, /Press <b>Knit now<\/b> to refresh the sweater/);
  assert.match(page, /Open Judge mode to inspect request paths/);
  assert.match(page, /href="#source-chip"/);
  assert.match(page, /href="#knit"/);
  assert.match(page, /href="#judge"/);
});
