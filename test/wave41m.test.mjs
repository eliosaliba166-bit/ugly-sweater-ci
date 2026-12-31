// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('Impact protocol defines auditable review rows and a fixed, complete trial cohort', async () => {
  const guide = await readFile('docs/IMPACT.md', 'utf8');
  for (const field of ['canonical `run_url`', 'pseudonymous reviewer ID', '`reviewed_at`', '`conclusion`, `date`, and check categories', '`match`, `mismatch`, or `unavailable`']) assert.ok(guide.includes(field), field);
  assert.match(guide, /include every eligible attempt in that window, including incomplete attempts/i);
  assert.match(guide, /start a separately named cohort/i);
  assert.match(guide, /do not prove the product caused a faster diagnosis or a successful setup/i);
  assert.match(guide, /No owner trials, maintainer outcomes, or real-repository comparisons/i);
});

test('first-view evidence is exact-size, loaded, useful, and free of horizontal overflow', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 10_000);
    const view = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([view.width, view.height], [width, height]);
    assert.equal(view.imageLoaded, true);
    assert.ok(view.documentWidth <= width);
    assert.ok(view.sourceVisible && view.sweaterVisible && view.roastVisible && view.knitVisible);
  }
});

test('all ten refreshed tour captures keep honest local-data captions', async () => {
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of TOUR_CAPTURE_NAMES) {
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1_000, name);
    assert.match(await readFile(`evidence/tour/${name}.caption.txt`, 'utf8'), /recorded|fixture|local|not live/i, name);
  }
});

test('fresh package builders include this audit and the Wave 41M regressions', async () => {
  const [release, exportBuild] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8'),
  ]);
  for (const source of [release, exportBuild]) {
    assert.match(source, /AUDIT\.md/);
    assert.doesNotMatch(source, /AUDIT-22M\.md/);
    assert.match(source, /'test'/);
  }
  for (const log of ['wave41mr-release-tests.txt', 'wave41mr-export-tests.txt', 'wave41mr-release-doc-check.txt', 'wave41mr-export-doc-check.txt', 'wave41mr-final-release-focused.txt', 'wave41mr-final-export-focused.txt', 'wave41mr-final-release-doc-check.txt', 'wave41mr-final-export-doc-check.txt']) assert.ok(release.includes(log), log);
  for (const log of ['wave41m-release-tests.txt', 'wave41m-export-tests.txt', 'wave41m-release-doc-check.txt', 'wave41m-export-doc-check.txt', 'wave41m-final-release-focused.txt', 'wave41m-final-export-focused.txt']) assert.ok(release.includes(log), log);
});
