// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const read = path => readFile(path, 'utf8');

test('impact output keeps missing outcomes visibly unmeasured', () => {
  const result = summarizeImpact();
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.diagnosis.median_minutes, null);
  assert.equal(result.setup.status, 'not measured');
  assert.equal(result.setup.completion_rate, null);
  assert.equal(result.coverage.status, 'not measured');
  assert.equal(result.coverage.mismatch_rate, null);
  assert.equal(result.verification, 'not independently verified');
});

test('impact setup cohorts keep protocol versions and repository denominators separate', () => {
  const setup = [
    { trial_id: 'trial_0001', repo: 'owner/repo', real: true, instruction_version: 'guide v1', start_date: '2026-12-30', completion_date: '2026-12-30' },
    { trial_id: 'trial_0002', repo: 'owner/repo', real: true, instruction_version: 'guide v2', start_date: '2026-12-30', stopped_at_step: 'connect', reason: 'Could not grant access.' },
  ];
  const cohorts = summarizeImpact({ setup }).setup.by_repo_and_instruction_version['owner/repo'];
  assert.deepEqual(cohorts, {
    'guide v1': { trials: 1, completed: 1, completion_rate: 1 },
    'guide v2': { trials: 1, completed: 0, completion_rate: 0 },
  });
});

test('public setup docs offer measurement without presenting synthetic checks as outcomes', async () => {
  const readme = await read('README.md');
  const adopt = await read('docs/ADOPT.md');
  const study = await read('evidence/study/STUDY.md');
  assert.match(readme, /adoption and measurement guide/);
  assert.doesNotMatch(readme, /Quick start \(60 seconds\)/);
  assert.match(adopt, /blank record format, not collected results/i);
  assert.match(adopt, /No maintainer outcome has been measured/i);
  assert.match(study, /Recorded: 2026-12-30 \(not live\)/);
  assert.match(study, /No maintainer validation\./);
  assert.doesNotMatch(study, /Study not run yet\./);
  assert.doesNotMatch(study, /Ã|Â|â€|ï¿½/);
});

test('phone and desktop first-view tour captures match their viewport evidence', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(join('evidence', 'tour', `${name}.png`));
    const metrics = JSON.parse(await read(join('evidence', 'tour', `${name}.viewport.json`)));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.ok(metrics.documentWidth <= width);
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.equal(metrics.sourceVisible, true);
    assert.equal(metrics.knitVisible, true);
    assert.equal(metrics.roastVisible, true);
  }
});
