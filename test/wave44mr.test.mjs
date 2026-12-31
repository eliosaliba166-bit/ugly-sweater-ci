// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('Wave 44Mr audit and refreshed fixture tour ship without verification logs', async () => {
  const [audit, releaseBuilder, exportBuilder] = await Promise.all([
    readFile('AUDIT.md', 'utf8'),
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(audit, /Wave 64M hostile audit/);
  assert.match(audit, /Physical-device rendering/);
  assert.match(audit, /Remaining doubt:/);
  assert.match(releaseBuilder, /AUDIT\.md/);
  assert.match(exportBuilder, /AUDIT\.md/);
  assert.doesNotMatch(exportBuilder, /wave7m-tests\.txt/);
  assert.doesNotMatch(exportBuilder, /corporate-390\.png/);
  assert.match(releaseBuilder, /wave44mr-release-tests\.txt/);
  assert.match(releaseBuilder, /evidence','files\.md/);
  assert.match(releaseBuilder, /corporate-390\.png/);
  assert.match(releaseBuilder, /evidence','wave7m-tests\.txt/);
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of TOUR_CAPTURE_NAMES) {
    const caption = await readFile(`evidence/tour/${name}.caption.txt`, 'utf8');
    assert.match(caption, /local|recorded|fixture/i, `${name} discloses evidence limits`);
  }
  for (const name of ['00-first-view-390', '01-first-view-1280x720']) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.ok(metrics.documentWidth <= metrics.width);
  }
});
