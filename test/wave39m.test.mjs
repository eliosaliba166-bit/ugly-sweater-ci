// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FIRST_VIEW_ROUTE } from '../tools/tour.mjs';

test('Impact protocol matches case-insensitive repository-scoped trial deduplication', async () => {
  const doc = await readFile('docs/IMPACT.md', 'utf8');
  const code = await readFile('tools/summarize-impact.mjs', 'utf8');
  assert.match(doc, /scoped to their repository and compared case-insensitively/i);
  assert.match(code, /row\.trial_id\.toLowerCase\(\)/);
  assert.match(doc, /separate repositories can use the same ID/i);
});

test('Impact protocol separates owner-reported records from verified evidence', async () => {
  const doc = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(doc, /owner-reported and are not independently checked/i);
  assert.match(doc, /open each canonical Actions run URL/i);
  assert.match(doc, /a valid row by itself is not verified evidence/i);
});

test('Impact rates state their event, denominator, and limits', async () => {
  const doc = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(doc, /first-seen timestamp to the owner's check-opened timestamp/i);
  assert.match(doc, /including stopped and in-progress trials/i);
  assert.match(doc, /mismatches divided by checks compared/i);
  assert.match(doc, /do not establish time saved, adoption, or benefit/i);
});

test('primary tour opens the direct default first view', async () => {
  assert.equal(FIRST_VIEW_ROUTE, '/');
  const page = await readFile('public/index.html', 'utf8');
  for (const selector of ['id="sweater"', 'id="source-chip"', 'id="knit"', 'id="hero-roast"']) assert.ok(page.includes(selector), `missing ${selector}`);
});

test('voice lint covers the four requested public documents', async () => {
  const lint = await readFile('scripts/voice-lint.mjs', 'utf8');
  for (const file of ['README.md', 'SUBMISSION.md', 'DEPLOY.md', 'RUNBOOK-MORNING.md']) assert.ok(lint.includes(`'${file}'`), `voice lint must include ${file}`);
});
