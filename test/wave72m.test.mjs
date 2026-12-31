// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

test('Wave 72 Impact: selected sample, missing outcomes, and owner evidence stay separate', async () => {
  const [impact, adopt] = await Promise.all([
    readFile('docs/IMPACT.md', 'utf8'), readFile('docs/ADOPT.md', 'utf8'),
  ]);
  assert.match(impact, /selected activity, not a before-and-after comparison or a representative sample/i);
  assert.match(impact, /2 failed jobs and 0 flaky candidates describe only those 80 runs/i);
  assert.match(impact, /A local screenshot, fixture, synthetic scenario, or successful setup walkthrough cannot fill the missing owner-trial, reviewer, or outcome evidence/i);
  assert.match(impact, /report its count and denominator before stating a rate/i);
  assert.match(adopt, /Keep the raw row, exclusion count, and summary together/i);
  assert.match(adopt, /preserve that start in the denominator/i);
  assert.match(adopt, /No owner trials have been recorded/i);
});

test('Wave 72 Design: first-view evidence identifies source and demo path at both target sizes', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const image = await readFile(`evidence/tour/${name}.png`);
    const metric = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [width, height]);
    assert.ok(metric.documentWidth <= width);
    assert.match(metric.sourceLabel, /recorded github data.*not live/i);
    assert.equal(metric.sweaterVisible, true);
    assert.equal(metric.roastVisible, true);
    assert.equal(metric.knitLabel, 'Knit now');
  }
  assert.match(await readFile('README.md', 'utf8'), /First 10 seconds:.*recorded and not live/i);
});

test('Wave 72 review and regression are included by both package builders', async () => {
  for (const file of ['tools/build-release.mjs', 'tools/build-export.mjs']) {
    const source = await readFile(file, 'utf8');
    assert.match(source, /AUDIT-72M\.md/);
    assert.match(source, /'test'/);
  }
  assert.ok((await stat('test/wave72m.test.mjs')).size > 500);
});

