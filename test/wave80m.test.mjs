// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

test('Impact trial protocol fixes a repeatable prompt and separates changed cohorts', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /Use this exact task prompt:/);
  assert.match(protocol, /Do not combine cohorts after changing instructions/);
  assert.match(protocol, /Create one copy of the template per cohort and instruction version/);
  assert.match(protocol, /This checklist does not prove that a participant or reviewer did the recorded work/);
});

test('Impact remains unmeasured with empty evidence and does not claim an outcome', () => {
  const result = summarizeImpact({ asOf: new Date('2026-12-31T23:59:59Z') });
  assert.equal(result.setup.status, 'not measured');
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.coverage.status, 'not measured');
  assert.equal(result.verification, 'not independently verified');
});

test('Impact documentation template stays empty and versioned', async () => {
  const template = JSON.parse(await readFile('docs/impact-trial-template.json', 'utf8'));
  assert.equal(template.protocol_version, 'owner-trial-v1.1');
  assert.deepEqual([template.setup.length, template.diagnosis.length, template.coverage.length, template.reviews.length], [0, 0, 0, 0]);
});

test('Design first view explains sweater marks and points through the demo path', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.match(page, /Start at the data label, press Knit now, then open Judge mode/);
  assert.match(page, /patches are failed checks, blinking lights are flaky checks, and holes are skipped checks/);
  assert.match(page, /href="#source-chip"[\s\S]*href="#knit"[\s\S]*href="#judge"/);
});
