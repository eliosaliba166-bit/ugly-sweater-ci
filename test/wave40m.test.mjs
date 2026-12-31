// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('impact stays unmeasured until owner observations exist', async () => {
  const summary = summarizeImpact();
  assert.equal(summary.diagnosis.status, 'not measured');
  assert.equal(summary.diagnosis.observations, 0);
  assert.equal(summary.setup.trials, 0);
  assert.equal(summary.coverage.comparisons, 0);
  const guide = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(guide, /There are no owner trials, maintainer outcomes, or real-repository comparisons/i);
  assert.match(guide, /Synthetic fixtures, screenshots, and local timings.*not evidence of user benefit/i);
});

test('impact records distinguish owner reports from independently verified runs', async () => {
  const guide = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(guide, /reviewer must open each canonical Actions run URL/i);
  assert.match(guide, /A valid row by itself is not verified evidence/i);
  assert.match(guide, /review outside this summary/i);
});

test('impact rates retain cohort denominators and reject pooled outcome claims', async () => {
  const guide = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(guide, /completed trials divided by all unique started trials/i);
  assert.match(guide, /mismatches divided by checks compared/i);
  assert.match(guide, /do not establish time saved, adoption, or benefit/i);
  assert.match(guide, /Keep cohorts separate/i);
});

test('phone and desktop first-view evidence is refreshed and matches required dimensions', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 10_000);
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.width, width);
    assert.equal(metrics.height, height);
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.documentWidth <= width, true);
    assert.equal(metrics.sourceVisible && metrics.knitVisible && metrics.roastVisible && metrics.sweaterVisible, true);
  }
});

test('all ten tour scenes retain fixture labels and useful screenshots', async () => {
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of TOUR_CAPTURE_NAMES) {
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1_000, name);
    assert.match(await readFile(`evidence/tour/${name}.caption.txt`, 'utf8'), /fixture|local|unravel/i, name);
  }
});

test('plain-language lint covers the four owner-facing documents', async () => {
  const lint = await readFile('scripts/voice-lint.mjs', 'utf8');
  for (const name of ['README.md', 'SUBMISSION.md', 'DEPLOY.md', 'RUNBOOK-MORNING.md']) assert.ok(lint.includes(name), name);
});

test('both package builders ship the current audit and Wave 40 regressions', async () => {
  const release = await readFile('tools/build-release.mjs', 'utf8');
  const exportBuild = await readFile('tools/build-export.mjs', 'utf8');
  assert.match(release, /'AUDIT\.md'/);
  assert.match(exportBuild, /'AUDIT\.md'/);
  assert.match(release, /'test'/);
  assert.match(exportBuild, /'test'/);
  assert.match(release, /'wave40mr-release-tests\.txt'/);
  assert.match(release, /'wave40mr-export-tests\.txt'/);
});
