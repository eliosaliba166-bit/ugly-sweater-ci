// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpactReviews } from '../tools/impact-review.mjs';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

test('Impact: reviewer must differ from the recorded source-row submitter', () => {
  const url = 'https://github.com/owner/repo/actions/runs/75';
  const result = summarizeImpactReviews({
    records: [{ run_url: url, entered_by: 'owner_1' }],
    reviews: [{ run_url: url, reviewer_id: 'OWNER_1', reviewed_at: '2026-12-31T10:00:00Z', fields_checked: 'conclusion;date;check categories', disposition: 'match', note: 'The conclusion and named checks agree.' }],
    asOf: new Date('2026-12-31T11:00:00Z'),
  });
  assert.equal(result.match, 0);
  assert.equal(result.invalid, 1);
  assert.equal(result.unreviewed, 1);
  assert.match(result.verification, /not independently verified/);
});

test('Impact: started trial denominator retains complete, stopped, and unfinished starts', () => {
  const setup = [
    { trial_id: 'trial_0001', repo: 'owner/repo', real: true, instruction_version: 'v1.0', start_date: '2026-12-30', completion_date: '2026-12-30' },
    { trial_id: 'trial_0002', repo: 'owner/repo', real: true, instruction_version: 'v1.0', start_date: '2026-12-30', stopped_at_step: 'open', reason: 'Could not continue.' },
    { trial_id: 'trial_0003', repo: 'owner/repo', real: true, instruction_version: 'v1.0', start_date: '2026-12-30' },
  ];
  const result = summarizeImpact({ setup, asOf: new Date('2026-12-31T11:00:00Z') });
  assert.deepEqual([result.setup.trials, result.setup.completed, result.setup.stopped, result.setup.in_progress], [3, 1, 1, 1]);
});

test('Impact: empty owner, diagnosis, and coverage evidence stays not measured', async () => {
  const result = summarizeImpact({ asOf: new Date('2026-12-31T11:00:00Z') });
  assert.deepEqual([result.diagnosis.status, result.setup.status, result.coverage.status], ['not measured', 'not measured', 'not measured']);
  const docs = await readFile('docs/IMPACT.md', 'utf8');
  assert.match(docs, /all three evidence streams remain unmeasured/i);
  assert.match(docs, /owner-reported and this does not prove who opened a run/i);
  assert.match(docs, /not a before-and-after comparison/i);
  assert.match(docs, /no benefit or project quality claim follows/i);
});

test('Design: reviewer detail separator renders cleanly; first-view evidence is current and fits', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.ok(!page.includes('\uFFFD'), 'served page must not contain a replacement glyph');
  assert.match(page, /item\.name\+" — "/);
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.ok(metrics.documentWidth <= width);
    assert.match(metrics.sourceLabel, /recorded github data.*not live/i);
    assert.equal(metrics.knitLabel, 'Knit now');
  }
});

test('package builders carry this wave audit into release and export', async () => {
  for (const path of ['tools/build-release.mjs', 'tools/build-export.mjs']) {
    assert.match(await readFile(path, 'utf8'), /AUDIT-75M\.md/);
  }
  assert.match(await readFile('tools/audit-release.mjs', 'utf8'), /malformed text encoding/);
});
