// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('Impact review ledger explains its inputs and does not claim independent proof', async () => {
  const [guide, implementation] = await Promise.all([
    readFile('docs/IMPACT.md', 'utf8'), readFile('tools/impact-review.mjs', 'utf8'),
  ]);
  for (const phrase of ['summarizeImpactReviews', 'unreferenced', 'cannot confirm the reviewer opened the run', 'not as proof of product impact']) assert.ok(guide.includes(phrase), phrase);
  for (const phrase of ['unresolved_mismatches', 'unreviewed', 'review bookkeeping only', 'not independently verified']) assert.ok(implementation.includes(phrase), phrase);
});

test('tour regression checks phone and desktop first-view evidence and all source captions', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    const view = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    assert.equal(view.imageLoaded, true);
    assert.ok(view.sourceVisible && view.sweaterVisible && view.roastVisible && view.knitVisible);
    assert.ok(view.documentWidth <= width);
  }
  for (const name of TOUR_CAPTURE_NAMES) {
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1_000);
    assert.match(await readFile(`evidence/tour/${name}.caption.txt`, 'utf8'), /recorded|fixture|local|not live/i, name);
  }
});

test('release and export builders retain Wave 42 audit, review tool, and its tests', async () => {
  const [release, exportBuild] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(release, /AUDIT\.md/);
  assert.match(exportBuild, /AUDIT\.md/);
  assert.match(exportBuild, /impact-review\.mjs/);
  assert.match(release, /wave42m-release-tests\.txt/);
  for (const log of ['wave42m-final-release-focused.txt', 'wave42m-final-export-focused.txt', 'wave42m-final-release-doc-check.txt', 'wave42m-final-export-doc-check.txt', 'wave42mr-release-tests.txt', 'wave42mr-export-tests.txt', 'wave42mr-final-release-focused.txt', 'wave42mr-final-export-focused.txt', 'wave42mr-final-release-doc-check.txt', 'wave42mr-final-export-doc-check.txt']) assert.match(release, new RegExp(log));
});
