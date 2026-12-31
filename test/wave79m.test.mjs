// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Impact trial protocol freezes definitions and starts with no invented observations', async () => {
  const template = JSON.parse(await readFile('docs/impact-trial-template.json', 'utf8'));
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.equal(template.protocol_version, 'owner-trial-v1.1');
  assert.equal(template.status, 'empty template; no observations recorded');
  assert.deepEqual([template.setup.length, template.diagnosis.length, template.coverage.length, template.reviews.length], [0, 0, 0, 0]);
  assert.match(template.definitions.started, /including stopped and in-progress/);
  assert.match(protocol, /completed unique starts divided by all valid unique starts/);
  assert.match(protocol, /independent reviewer must open each canonical Actions run/);
  assert.match(protocol, /If no rows exist, say “not measured”/);
});

test('Design tour evidence and path checks name the real patch and Judge inspection', async () => {
  const page = await readFile('public/index.html', 'utf8');
  const tour = await readFile('tools/tour.mjs', 'utf8');
  assert.match(page, /aria-label="Three-step demo"/);
  assert.match(page, /href="#source-chip"[\s\S]*href="#knit"[\s\S]*href="#judge"/);
  assert.match(page, /Recorded GitHub data \(not live\)/);
  assert.match(page, /#patch-list/);
  assert.match(page, /Evidence:/);
  assert.match(tour, /'00-first-view-390'/);
  assert.match(tour, /'01-first-view-1280x720'/);
  assert.match(tour, /'03-failure-patch'/);
  assert.match(tour, /'04-judge-mode'/);
});
