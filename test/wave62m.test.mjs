// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const run = 'https://github.com/owner/repo/actions/runs/62001';
const diagnosis = overrides => ({
  repo: 'owner/repo', run_url: run, real: true, run_conclusion: 'failure', run_date: '2026-12-30',
  first_seen_at: '2026-12-30T10:00:00Z', check_opened_at: '2026-12-30T10:05:00Z', elapsed_minutes: 5,
  ...overrides,
});
const setup = (overrides = {}) => ({
  trial_id: 'trial_62001', repo: 'owner/repo', real: true, instruction_version: 'guide v1',
  start_date: '2026-12-30', completion_date: '2026-12-30', ...overrides,
});

test('fixture, non-GitHub, and non-failure records cannot count as diagnosis outcomes', () => {
  const result = summarizeImpact({ diagnosis: [
    diagnosis({ real: false }), diagnosis({ run_url: 'https://example.com/owner/repo/actions/runs/62002' }),
    diagnosis({ run_conclusion: 'success' }),
  ] });
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 3);
});

test('the same GitHub run cannot be counted twice with path casing differences', () => {
  const duplicate = diagnosis({ run_url: 'https://github.com/OWNER/REPO/actions/runs/62001' });
  const result = summarizeImpact({ diagnosis: [diagnosis({}), duplicate] });
  assert.equal(result.diagnosis.observations, 1);
  assert.equal(result.diagnosis.duplicates, 1);
});

test('invalid and duplicate setup IDs cannot inflate completed owner trials', () => {
  const result = summarizeImpact({ setup: [
    setup(), setup({ trial_id: 'TRIAL_62001' }), setup({ trial_id: 'short' }),
  ] }).setup;
  assert.equal(result.trials, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.duplicates, 1);
  assert.equal(result.excluded, 2);
});

test('390px and 1280px first views show loaded trust copy and action without overflow', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const dir = join('evidence', 'tour');
    const [metrics, caption, png] = await Promise.all([
      readFile(join(dir, `${name}.viewport.json`), 'utf8').then(JSON.parse),
      readFile(join(dir, `${name}.caption.txt`), 'utf8'), readFile(join(dir, `${name}.png`)),
    ]);
    assert.equal(metrics.width, width); assert.equal(metrics.height, height);
    assert.ok(metrics.documentWidth <= width); assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sourceVisible, true); assert.equal(metrics.sweaterVisible, true);
    assert.equal(metrics.roastVisible, true); assert.equal(metrics.knitLabel, 'Knit now');
    assert.match(metrics.sourceLabel, /recorded github data.*not live/i);
    assert.match(caption, /not live/i);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), width); assert.equal(png.readUInt32BE(20), height);
  }
});

test('both builders ship the audit and export preserves the test logs cited by owner status', async () => {
  const [release, exported] = await Promise.all(['tools/build-release.mjs', 'tools/build-export.mjs'].map(path => readFile(path, 'utf8')));
  assert.match(release, /'AUDIT\.md'/);
  assert.match(exported, /'AUDIT\.md'/);
  assert.match(exported, /wave62m-release-tests\.txt/);
  assert.match(exported, /wave62m-export-tests\.txt/);
});
