// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { makeSweater } from '../src/sweater.mjs';

test('long failure names fit their patch while the full name remains available', () => {
  const svg = makeSweater({ failures: [{ name: 'always-red integration test', detail: 'always-red integration test' }] });
  assert.match(svg, /textLength="84" lengthAdjust="spacingAndGlyphs"/);
  assert.match(svg, />always-red</);
  assert.match(svg, /<title>always-red integration test<\/title>/);
});

test('Impact timing rejects inconsistent and future timestamps without inventing an outcome', () => {
  const row = { repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/63001', real: true,
    run_conclusion: 'failure', run_date: '2026-12-30', first_seen_at: '2026-12-30T10:00:00Z',
    check_opened_at: '2026-12-30T10:05:00+00:00', elapsed_minutes: 5 };
  const result = summarizeImpact({ diagnosis: [row, { ...row, run_url: 'https://github.com/owner/repo/actions/runs/63002', elapsed_minutes: 4 },
    { ...row, run_url: 'https://github.com/owner/repo/actions/runs/63003', first_seen_at: '2026-12-30T10:00:00Z', check_opened_at: '2026-12-30T10:05:00Z', elapsed_minutes: 5 }],
    asOf: new Date('2026-12-30T10:04:00Z') });
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 3);
  assert.equal(result.diagnosis.status, 'not measured');
});

test('Impact setup deduplicates trial IDs across repository casing and preserves all limits', () => {
  const row = { trial_id: 'trial_63001', repo: 'Owner/Repo', real: true, instruction_version: 'guide v1',
    start_date: '2026-12-30', completion_date: '2026-12-30' };
  const result = summarizeImpact({ setup: [row, { ...row, repo: 'owner/repo' }] }).setup;
  assert.equal(result.trials, 1);
  assert.equal(result.duplicates, 1);
  assert.equal(result.status, 'records supplied; not independently verified');
});

test('Impact coverage duplicate Actions URLs cannot dilute mismatch rates', () => {
  const row = { repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/63001', real: true,
    run_conclusion: 'failure', run_date: '2026-12-30', review_notes: 'Compared all sampled checks manually.',
    failures: 1, flaky: 0, skipped: 0, checks_compared: 2, mismatches: 1 };
  const result = summarizeImpact({ coverage: [row, { ...row, repo: 'OWNER/REPO', run_url: 'https://github.com/OWNER/REPO/actions/runs/63001', mismatches: 0 }] }).coverage;
  assert.equal(result.comparisons, 0);
  assert.equal(result.duplicates, 1);
  assert.equal(result.ambiguous, 1);
  assert.equal(result.mismatch_rate, null);
});

test('Wave 63 evidence is included in both clean package builders', async () => {
  const [release, exported] = await Promise.all(['tools/build-release.mjs', 'tools/build-export.mjs'].map(path => readFile(path, 'utf8')));
  assert.match(release, /'AUDIT\.md'/);
  assert.match(exported, /'AUDIT\.md'/);
});
