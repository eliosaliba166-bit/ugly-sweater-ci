// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpactReviews } from '../tools/impact-review.mjs';
import { TOUR_CAPTURE_NAMES, TOUR_STEPS } from '../tools/tour.mjs';

const run = 'https://github.com/owner/repo/actions/runs/970';
const source = [{ run_url: run, entered_by: 'owner_1' }];
const review = (fields_checked, overrides = {}) => ({
  run_url: run, reviewer_id: 'reviewer_a', reviewed_at: '2026-12-31T10:00:00Z', fields_checked,
  disposition: 'match', note: 'Run conclusion and categories agree.', ...overrides,
});
const asOf = new Date('2026-12-31T12:00:00Z');

test('Impact 98-1: checklist duplicates and unknown fields cannot count as a complete independent review', () => {
  for (const fields of [
    'conclusion;conclusion;date;check categories',
    'conclusion;date;check categories;extra',
  ]) {
    const result = summarizeImpactReviews({ records: source, reviews: [review(fields)], asOf });
    assert.equal(result.referenced_reviews, 0);
    assert.equal(result.invalid, 1);
    assert.equal(result.unreviewed, 1);
  }
});

test('Impact 98-2: no submitted independent reviews stays explicitly unreviewed', () => {
  const result = summarizeImpactReviews({ records: source, reviews: [], asOf });
  assert.deepEqual([result.reviewable_runs, result.referenced_reviews, result.unreviewed], [1, 0, 1]);
  assert.match(result.verification, /not independently verified/);
});

test('Impact 98-3: reviewer checklist order and casing normalize without changing the result', () => {
  const a = summarizeImpactReviews({ records: source, reviews: [review('conclusion;date;check categories')], asOf });
  const b = summarizeImpactReviews({ records: source, reviews: [review(' CHECK CATEGORIES ; CONCLUSION ; DATE ')], asOf });
  assert.equal(a.match, 1);
  assert.deepEqual([b.match, b.unreviewed, b.invalid], [1, 0, 0]);
});

test('Design 98-1: first two demo steps lead with the sweater and Knit now action', () => {
  assert.deepEqual(TOUR_STEPS.slice(0, 2).map(step => step[1]), ['/', 'knit']);
  assert.match(TOUR_STEPS[0][2], /sweater/i);
  assert.match(TOUR_STEPS[1][2], /knit now/i);
});

test('Design 98-2: phone and desktop captures stay exact, readable and honestly labelled', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const image = await readFile(`evidence/tour/${name}.png`);
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    const caption = (await readFile(`evidence/tour/${name}.caption.txt`, 'utf8')).toLowerCase();
    assert.equal(image.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [width, height]);
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.documentWidth <= width && metrics.sweaterVisible && metrics.sourceVisible && metrics.knitVisible);
    assert.match(caption, /recorded/);
    assert.match(caption, /not live/);
  }
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
});

test('PM: fresh release and export builders include this wave audit', async () => {
  for (const file of ['tools/build-release.mjs', 'tools/build-export.mjs']) {
    assert.match(await readFile(file, 'utf8'), /AUDIT-98M\.md/);
  }
});
