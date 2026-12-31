// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { summarizeImpactReviews } from '../tools/impact-review.mjs';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('Impact gap 1: empty owner evidence stays unmeasured', () => {
  const result = summarizeImpact();
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.setup.status, 'not measured');
  assert.equal(result.coverage.status, 'not measured');
});

test('Impact gap 2: setup cohorts preserve denominators and protocol versions', () => {
  const result = summarizeImpact({ setup: [
    { trial_id: 'trial_0001', real: true, repo: 'owner/repo', instruction_version: 'guide v1', start_date: '2026-12-29', completion_date: '2026-12-29' },
    { trial_id: 'trial_0002', real: true, repo: 'owner/repo', instruction_version: 'guide v1', start_date: '2026-12-29' },
    { trial_id: 'trial_0003', real: true, repo: 'owner/repo', instruction_version: 'guide v2', start_date: '2026-12-29', stopped_at_step: 'connect', reason: 'Could not grant access.' },
  ] });
  assert.equal(result.setup.trials, 3);
  assert.equal(result.setup.completed, 1);
  assert.equal(result.setup.in_progress, 1);
  assert.equal(result.setup.completion_rate, 1 / 3);
  assert.deepEqual(Object.keys(result.setup.by_repo_and_instruction_version['owner/repo']), ['guide v1', 'guide v2']);
});

test('Impact gap 3: reviews reconcile exact runs and leave mismatches unresolved', () => {
  const url = 'https://github.com/owner/repo/actions/runs/43';
  const result = summarizeImpactReviews({ records: [{ run_url: url, entered_by: 'owner_1' }, { run_url: 'https://github.com/owner/repo/actions/runs/44', entered_by: 'owner_1' }], reviews: [
    { run_url: url, reviewer_id: 'reviewer_a1', reviewed_at: '2026-12-30T16:00:00Z', fields_checked: 'conclusion;date;check categories', disposition: 'mismatch', note: 'Conclusion differs from supplied record.' },
  ], asOf: new Date('2026-12-30T17:00:00Z') });
  assert.equal(result.supplied_runs, 2);
  assert.equal(result.unreviewed, 1);
  assert.equal(result.unresolved_mismatches, 1);
});

test('Design gap 1: refreshed phone and desktop first views prove loaded, unclipped hero content', async () => {
  for (const name of ['00-first-view-390', '01-first-view-1280x720']) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.ok(metrics.documentWidth <= metrics.width);
    assert.equal(metrics.knitLabel, 'Knit now');
    assert.match(metrics.sourceLabel, /recorded github data.*not live/i);
  }
});

test('Design gap 2 and package integrity: all scenes disclose fixture limits and both builds include this audit', async () => {
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of TOUR_CAPTURE_NAMES) assert.match(await readFile(`evidence/tour/${name}.caption.txt`, 'utf8'), /fixture|local|not live|recorded/i, name);
  const release = await readFile('tools/build-release.mjs', 'utf8');
  const exportBuild = await readFile('tools/build-export.mjs', 'utf8');
  assert.match(release, /AUDIT\.md/);
  assert.match(exportBuild, /AUDIT\.md/);
  for (const name of ['wave43m-release-tests.txt', 'wave43m-export-tests.txt', 'wave43m-focused.txt']) assert.ok(release.includes(name), `${name} must stay out of release`);
});
