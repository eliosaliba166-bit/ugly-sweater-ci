// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Wave 69 Impact 1: public score is a CI run summary, not project health', async () => {
  const home = await readFile('public/index.html', 'utf8');
  const health = await readFile('docs/HEALTH.md', 'utf8');
  const study = await readFile('public/study.html', 'utf8');
  assert.match(home, /CI score \(run summary\).*<b id="score">/);
  assert.match(health, /not a rating of a project/i);
  assert.match(study, /not a rating of a project/i);
});

test('Wave 69 Impact 2: an empty flaky sample makes no accuracy claim', async () => {
  const copy = await Promise.all(['README.md', 'SUBMISSION.md', 'docs/IMPACT.md'].map(path => readFile(path, 'utf8')));
  const joined = copy.join('\n');
  assert.doesNotMatch(joined, /does not cry wolf|no false positives|proves? (?:the )?accuracy/i);
  assert.match(joined, /does not measure the tool.s accuracy/i);
  assert.match(joined, /no flaky candidates/i);
});

test('Wave 69 Impact 3: no user outcome or independent verification is implied', async () => {
  const [impact, adopt, home] = await Promise.all(['docs/IMPACT.md', 'docs/ADOPT.md', 'public/index.html'].map(path => readFile(path, 'utf8')));
  assert.match(impact, /have not been measured/i);
  assert.match(impact, /cannot confirm the reviewer opened the run/i);
  assert.match(adopt, /do not describe it as verified unless this separate comparison is recorded/i);
  assert.match(home, /Not measured: real users/);
});

test('Wave 69 Design 1: the first view names its value as a run summary', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  for (const name of ['00-first-view-390', '01-first-view-1280x720']) {
    const metric = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metric.scoreLabel, 'CI score (run summary)');
  }
  assert.match(tour, /scoreLabel/);
});

test('Wave 69 Design 2: current exact phone and desktop captures retain the full demo path', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    const metric = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    assert.ok(metric.documentWidth <= width);
    assert.equal(metric.imageLoaded, true);
    assert.equal(metric.sourceVisible, true);
    assert.equal(metric.roastVisible, true);
    assert.equal(metric.knitLabel, 'Knit now');
    assert.equal(metric.scoreLabel, 'CI score (run summary)');
  }
});

test('Wave 69 hostile audit is retained by both package builders', async () => {
  const [release, exported] = await Promise.all(['tools/build-release.mjs', 'tools/build-export.mjs'].map(path => readFile(path, 'utf8')));
  assert.match(release, /'AUDIT-69M\.md'/);
  assert.match(exported, /'AUDIT-69M\.md'/);
});
