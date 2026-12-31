// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');
const setup = { trial_id: 'trial_1030', repo: 'owner/repo', real: true, instruction_version: 'v1.0', start_date: '2026-12-30' };
const diagnosis = { repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/1030', real: true, run_conclusion: 'failure', run_date: '2026-12-30', first_seen_at: '2026-12-30T10:00:00Z', check_opened_at: '2026-12-30T10:05:00Z', elapsed_minutes: 5 };

test('Impact 103-1: empty evidence points to an owner trial and diagnosis timing', () => {
  const steps = summarizeImpact({ asOf }).next_evidence_steps;
  assert.equal(steps.length, 3);
  assert.match(steps[0], /documented owner trial/);
  assert.match(steps[2], /timestamps/);
});

test('Impact 103-2: submitted owner trial changes next action but does not claim benefit', () => {
  const result = summarizeImpact({ setup: [setup], asOf });
  assert.equal(result.human_impact.status, 'not measured');
  assert.equal(result.next_evidence_steps.length, 2);
  assert.match(result.next_evidence_steps[0], /independent reviewer/);
});

test('Impact 103-3: recorded diagnosis time removes only its collection step', () => {
  const result = summarizeImpact({ diagnosis: [diagnosis], asOf });
  assert.equal(result.diagnosis.median_minutes, 5);
  assert.equal(result.next_evidence_steps.length, 2);
  assert.ok(result.next_evidence_steps.every(step => !/timestamps/.test(step)));
});

test('Design 103-1: sweater explanation is programmatically associated with its image', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.match(html, /id="patch-list"[^>]*aria-live="polite"/);
  assert.match(html, /id="sweater"[^>]*aria-describedby="patch-list"/);
});

test('Design 103-2: Knit feedback is programmatically associated with its action', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.match(html, /id="knit"[^>]*aria-describedby="status"/);
  assert.match(html, /id="status" role="status"/);
});

test('PM 103: both package builders carry this wave audit and regressions', async () => {
  const [release, exported] = await Promise.all([readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8')]);
  assert.match(release, /AUDIT-103M\.md/);
  assert.match(exported, /AUDIT-103M\.md/);
});

test('Hostile review 103: public video instructions have clean encoding and the audit detects mojibake', async () => {
  const [readme, audit] = await Promise.all([readFile('video/README.md', 'utf8'), readFile('tools/audit-release.mjs', 'utf8')]);
  assert.match(readme, /1920×1080/);
  assert.match(readme, /4×3 contact sheet/);
  assert.doesNotMatch(readme, /[\uFFFD]|\u00C3.|\u00C2.|\u00E2[\u0080-\u00BF]{1,2}/);
  assert.match(audit, /\\u00C3\.\|\\u00C2\./);
});
