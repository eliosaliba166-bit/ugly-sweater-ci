// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-30T23:59:59Z');
const run = 'https://github.com/owner/repo/actions/runs/123';
const diagnosis = (overrides = {}) => ({ repo: 'owner/repo', run_url: run, real: true, run_conclusion: 'failure', run_date: '2026-12-30', first_seen_at: '2026-12-30T10:00:00Z', check_opened_at: '2026-12-30T10:05:00Z', elapsed_minutes: 5, ...overrides });

test('fixture and mismatched-run rows cannot raise real impact counts', () => {
  const result = summarizeImpact({ asOf, diagnosis: [diagnosis({ real: false }), diagnosis({ run_url: `${run}?fixture=1` })] });
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 2);
});

test('setup completion keeps stopped and in-progress owner trials in the denominator', () => {
  const setup = [
    { trial_id: 'trial_0001', repo: 'owner/repo', real: true, instruction_version: 'guide v1', start_date: '2026-12-30', completion_date: '2026-12-30' },
    { trial_id: 'trial_0002', repo: 'owner/repo', real: true, instruction_version: 'guide v1', start_date: '2026-12-30', stopped_at_step: 'connector', reason: 'Access was unavailable.' },
    { trial_id: 'trial_0003', repo: 'owner/repo', real: true, instruction_version: 'guide v1', start_date: '2026-12-30' },
  ];
  const result = summarizeImpact({ asOf, setup }).setup;
  assert.deepEqual({ trials: result.trials, completed: result.completed, stopped: result.stopped, inProgress: result.in_progress, rate: result.completion_rate },
    { trials: 3, completed: 1, stopped: 1, inProgress: 1, rate: 1 / 3 });
});

test('future-dated observations stay excluded from the reviewed cohort', () => {
  const result = summarizeImpact({ asOf, diagnosis: [diagnosis({ run_date: '2026-12-31', first_seen_at: '2026-12-31T10:00:00Z', check_opened_at: '2026-12-31T10:05:00Z' })] });
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.diagnosis.excluded, 1);
});

test('phone and desktop tour evidence is current, labelled, and fits the viewport', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(join('evidence', 'tour', `${name}.viewport.json`), 'utf8'));
    const caption = await readFile(join('evidence', 'tour', `${name}.caption.txt`), 'utf8');
    const image = await readFile(join('evidence', 'tour', `${name}.png`));
    assert.equal(metrics.width, width);
    assert.equal(metrics.height, height);
    assert.ok(metrics.documentWidth <= width);
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.equal(metrics.roastVisible, true);
    assert.equal(metrics.knitLabel, 'Knit now');
    assert.match(metrics.sourceLabel, /recorded github data.*not live/i);
    assert.match(caption, /not live/i);
    assert.equal(image.readUInt32BE(16), width);
    assert.equal(image.readUInt32BE(20), height);
  }
});

test('public impact docs keep the evidence protocol distinct from measured outcomes', async () => {
  const [adopt, impact, study] = await Promise.all(['docs/ADOPT.md', 'docs/IMPACT.md', 'evidence/study/STUDY.md'].map(path => readFile(path, 'utf8')));
  assert.match(adopt, /no maintainer outcome has been measured/i);
  assert.match(adopt, /Include successful and incomplete attempts/);
  assert.match(impact, /Synthetic fixtures, screenshots, and local timings are not evidence of user benefit/);
  assert.match(study, /Recorded: 2026-12-30 \(not live\)/);
  assert.match(study, /No maintainer validation\./);
});

test('both package builders retain the current Wave 64 hostile audit', async () => {
  const [releaseBuilder, exportBuilder, audit] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
    readFile('AUDIT.md', 'utf8'),
  ]);
  assert.match(releaseBuilder, /'AUDIT\.md'/);
  assert.match(exportBuilder, /'AUDIT\.md'/);
  assert.match(audit, /hostile audit/i);
});
