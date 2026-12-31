// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

test('Wave 71 Impact: fixture evidence, owner outcomes, and independent review stay distinct', async () => {
  const [adopt, impact, readme, review] = await Promise.all([
    readFile('docs/ADOPT.md', 'utf8'), readFile('docs/IMPACT.md', 'utf8'),
    readFile('README.md', 'utf8'), readFile('tools/impact-review.mjs', 'utf8'),
  ]);
  assert.match(adopt, /not an owner trial or an outcome measurement/i);
  assert.match(adopt, /Keep setup completion separate from diagnosis time and repository coverage/i);
  assert.match(adopt, /Record incomplete and in-progress starts too/i);
  assert.match(adopt, /do not describe it as verified unless this separate comparison is recorded/i);
  assert.match(impact, /have not been measured/i);
  assert.match(readme, /recorded fixture responses; this does not demonstrate a live connector or owner outcome/i);
  assert.match(review, /reviewer observations not independently verified/);
});

test('Wave 71 Design: refreshed target captures show the complete demo path without overflow', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    const metric = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    assert.ok(metric.documentWidth <= width);
    assert.equal(metric.imageLoaded, true);
    assert.equal(metric.sourceLabel, 'Recorded GitHub data (not live)');
    assert.equal(metric.scoreLabel, 'CI score (run summary)');
    assert.equal(metric.roastVisible, true);
    assert.equal(metric.knitLabel, 'Knit now');
  }
  for (const name of ['03-failure-patch', '04-judge-mode']) {
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1_000);
    assert.match(await readFile(`evidence/tour/${name}.caption.txt`, 'utf8'), /local mock|fixture/i);
  }
});

test('Wave 71 audit and regressions ship in release and export', async () => {
  const [release, exported] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(release, /'AUDIT-71M\.md'/);
  assert.match(exported, /'AUDIT-71M\.md'/);
  assert.match(release, /'test'/);
  assert.match(exported, /'test'/);
});
