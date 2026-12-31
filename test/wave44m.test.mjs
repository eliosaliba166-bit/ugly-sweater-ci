// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('Wave 44 audit ships in both clean packages and tour evidence covers phone and desktop', async () => {
  const [releaseBuilder, exportBuilder] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(releaseBuilder, /AUDIT\.md/);
  assert.match(exportBuilder, /AUDIT\.md/);
  assert.match(releaseBuilder, /wave44m-release-tests\.txt/);
  assert.match(releaseBuilder, /wave44m-export-tests\.txt/);
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of ['00-first-view-390', '01-first-view-1280x720']) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.ok(metrics.documentWidth <= metrics.width);
  }
});
