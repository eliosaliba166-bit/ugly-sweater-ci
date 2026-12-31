// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpactReviews } from '../tools/impact-review.mjs';

const run = 'https://github.com/owner/repo/actions/runs/960';
const source = [{ run_url: run, entered_by: 'owner_1' }];
const review = (overrides = {}) => ({
  run_url: run, reviewer_id: 'reviewer_a', reviewed_at: '2026-12-31T10:00:00Z',
  fields_checked: 'conclusion;date;check categories', disposition: 'match', note: 'Run date and categories agree.', ...overrides,
});
const asOf = new Date('2026-12-31T12:00:00Z');

test('Impact 96-1: conflicting valid reviews cannot be decided by row order', () => {
  const rows = [review(), review({ reviewer_id: 'reviewer_b', disposition: 'mismatch', note: 'Run categories differ from the submitted row.' })];
  const forward = summarizeImpactReviews({ records: source, reviews: rows, asOf });
  const reverse = summarizeImpactReviews({ records: source, reviews: [...rows].reverse(), asOf });
  assert.deepEqual(forward, reverse);
  assert.equal(forward.referenced_reviews, 0);
  assert.equal(forward.unreviewed, 1);
  assert.equal(forward.ambiguous_reviews, 1);
  assert.equal(forward.duplicates, 1);
});

test('Impact 96-2: exact repeated review is counted once and disclosed', () => {
  const result = summarizeImpactReviews({ records: source, reviews: [review(), review()], asOf });
  assert.equal(result.match, 1);
  assert.equal(result.referenced_reviews, 1);
  assert.equal(result.duplicates, 1);
  assert.equal(result.ambiguous_reviews, 0);
  assert.equal(result.unreviewed, 0);
});

test('Impact 96-3: conflicting dispositions stay unresolved even with identical reviewer metadata', () => {
  const rows = [review(), review({ disposition: 'unavailable', note: 'The run was not accessible for comparison.' })];
  const a = summarizeImpactReviews({ records: source, reviews: rows, asOf });
  const b = summarizeImpactReviews({ records: source, reviews: [...rows].reverse(), asOf });
  assert.deepEqual(a, b);
  assert.deepEqual([a.match, a.mismatch, a.unavailable, a.unreviewed, a.ambiguous_reviews], [0, 0, 0, 1, 1]);
});

test('Design 96-1: refreshed phone and desktop first views match exact viewport evidence', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const image = await readFile(`evidence/tour/${name}.png`);
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    const caption = (await readFile(`evidence/tour/${name}.caption.txt`, 'utf8')).toLowerCase();
    assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [width, height]);
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.documentWidth <= width);
    assert.ok(metrics.sweaterVisible && metrics.sourceVisible && metrics.knitVisible);
    assert.match(caption, /recorded/);
    assert.match(caption, /not live/);
  }
});

test('Design 96-2: each refreshed tour scene labels its recorded and unmeasured limits', async () => {
  const names = ['00-first-view-390', '01-first-view-1280x720', '01-first-view', '02-knit-before', '02-knit-unravel', '01-first-view-1366x720', '02-knit-now', '03-failure-patch', '04-judge-mode', '05-badge', '06-report'];
  for (const name of names) {
    const caption = (await readFile(`evidence/tour/${name}.caption.txt`, 'utf8')).toLowerCase();
    assert.match(caption, /recorded/);
    assert.match(caption, /not live/);
  }
});

test('PM: clean release and export builders include this wave audit', async () => {
  const [release, exported] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(release, /AUDIT-96M\.md/);
  assert.match(exported, /AUDIT-96M\.md/);
});
