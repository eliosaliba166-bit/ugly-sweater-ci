// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { TOUR_STEPS } from '../tools/tour.mjs';

test('pre-start exclusions are counted beside starts and invalid rows stay visible', () => {
  const result = summarizeImpact({
    asOf: new Date('2026-12-31T23:59:59Z'),
    setup: [{ trial_id: 'trial_0082', repo: 'owner/repo', real: true, instruction_version: 'guide v1', start_date: '2026-12-31', completion_date: '2026-12-31' }],
    exclusions: [
      { repo: 'owner/repo', date: '2026-12-31', reason: 'Access denied before start.' },
      { repo: 'owner/repo', date: '2026-12-31', reason: 'x' },
    ],
  });
  assert.equal(result.setup.trials, 1);
  assert.equal(result.exclusions.records, 1);
  assert.equal(result.exclusions.invalid, 1);
  assert.deepEqual(result.exclusions.by_repo, { 'owner/repo': { records: 1 } });
});

test('empty exclusions remain not measured and do not change the start denominator', () => {
  const result = summarizeImpact();
  assert.deepEqual(result.exclusions, { records: 0, invalid: 0, by_repo: {}, status: 'not measured' });
  assert.equal(result.setup.completion_rate, null);
});

test('impact template initializer creates a separate exclusions CSV without observations', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-wave82-'));
  try {
    const run = spawnSync(process.execPath, ['tools/summarize-impact.mjs', '--init-templates', dir], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(await readFile(join(dir, 'exclusions.csv'), 'utf8'), 'repo,date,reason\n');
    assert.match(run.stdout, /no observations were added/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('first-view demo steps state the recorded source, then Knit now, then Judge mode', () => {
  assert.match(TOUR_STEPS[0][2], /recorded response label/);
  assert.equal(TOUR_STEPS[1][1], 'knit');
  assert.match(TOUR_STEPS[3][1], /judge/);
  assert.ok(TOUR_STEPS[1][2].includes('local recorded-response mock'));
});

test('trial protocol explains exclusions file and preserves the not-measured boundary', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /record an exclusion with its reason in `exclusions\.csv`/);
  assert.match(protocol, /Report exclusions beside \(not inside\) the started-attempt denominator/);
  assert.match(protocol, /If no rows exist, say [“"]?not measured/);
});
