// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

test('Wave 66 impact stays unmeasured when no verified owner evidence exists', () => {
  const result = summarizeImpact({ diagnosis: [], setup: [], coverage: [] });
  assert.equal(result.verification, 'not independently verified');
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.diagnosis.median_minutes, null);
  assert.equal(result.setup.completion_rate, null);
  assert.equal(result.coverage.mismatch_rate, null);
});

test('Wave 66 adoption guide separates task outcomes, setup friction, and coverage evidence', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /include successful and incomplete attempts/i);
  assert.match(guide, /include incomplete trials in the denominator/i);
  assert.match(guide, /Do not claim adoption from a checklist/i);
  assert.match(guide, /No real-repository comparison has been recorded/i);
  assert.match(guide, /not independently verified/i);
  assert.match(guide, /give a reviewer read-only access/i);
  assert.match(guide, /do not describe it as verified unless this separate comparison is recorded/i);
});

test('Wave 66 first-view evidence keeps the sweater, source, roast, and action in both target widths', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.documentWidth <= width);
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.equal(metrics.sourceVisible, true);
    assert.match(metrics.sourceLabel, /Recorded GitHub data \(not live\)/i);
    assert.equal(metrics.roastVisible, true);
    assert.equal(metrics.knitLabel, 'Knit now');
  }
});

test('Wave 66 review is retained by both fresh package builders', async () => {
  const releaseBuilder = await readFile('tools/build-release.mjs', 'utf8');
  const exportBuilder = await readFile('tools/build-export.mjs', 'utf8');
  assert.match(releaseBuilder, /'AUDIT-67M\.md'/);
  assert.match(exportBuilder, /'AUDIT-67M\.md'/);
  assert.match(exportBuilder, /'audit-release\.mjs'/);
});

test('Wave 66 preserves the dated public Actions sample without counting it as maintainer impact', async () => {
  const study = JSON.parse(await readFile('evidence/study/results.json', 'utf8'));
  assert.equal(study.recorded, true);
  assert.equal(study.live, false);
  assert.equal(study.date, '2026-12-30');
  assert.equal(study.repos.length, 10);
  assert.ok(study.limits.includes('No maintainer validation.'));
  assert.ok(study.limits.includes('Local result is recorded, not live.'));
});

test('Wave 66 release audit validates the bundled MP4 digest before exempting its checksum', async () => {
  const audit = await readFile('tools/audit-release.mjs', 'utf8');
  assert.match(audit, /resolve\(process\.argv\[2\] \|\| 'release'\)/);
  assert.match(audit, /manifest\.mp4Sha256 === digest/);
  assert.match(audit, /manifest\.mp4Bytes === video\.byteLength/);
  assert.match(audit, /video render manifest does not match bundled MP4/);
});

test('Wave 66 documentation gate accepts the study method wording in the recorded study', async () => {
  const checker = await readFile('tools/doc-check.mjs', 'utf8');
  assert.match(checker, /2 repositories \(\?:processed \)\?concurrently/);
});
