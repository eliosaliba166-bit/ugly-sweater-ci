// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Wave 68 Impact gap 1: public copy states that maintainer outcomes are not measured', async () => {
  const [home, study, impact] = await Promise.all([
    readFile('public/index.html', 'utf8'), readFile('public/study.html', 'utf8'), readFile('docs/IMPACT.md', 'utf8'),
  ]);
  assert.match(home, /Not measured: real users/);
  assert.match(study, /No maintainer validation or developer outcomes have been recorded/);
  assert.match(impact, /Users, adoption, time saved, investigation time, maintainer agreement, and changes to CI reliability have not been measured/);
});

test('Wave 68 Impact gap 2: recorded sample method and all reported totals match source data', async () => {
  const data = JSON.parse(await readFile('evidence/study/results.json', 'utf8'));
  const text = await readFile('docs/IMPACT.md', 'utf8');
  const totals = data.repos.reduce((sum, repo) => ({ runs: sum.runs + repo.runs, failed: sum.failed + repo.failedJobs, flaky: sum.flaky + repo.flakyCandidates }), { runs: 0, failed: 0, flaky: 0 });
  assert.equal(data.date, '2026-12-30'); assert.equal(data.recorded, true); assert.equal(data.live, false);
  assert.equal(data.repos.length, 10); assert.deepEqual(totals, { runs: 80, failed: 2, flaky: 0 });
  assert.match(data.method, /up to the last 8 completed runs/); assert.match(data.method, /at most 12 gateway calls per repository/);
  for (const phrase of ['2026-12-30', '10 selected public repositories', '80 runs total', '2 failed jobs', '0 flaky candidates', 'recorded rather than live', 'nothing about project quality']) assert.ok(text.toLowerCase().includes(phrase.toLowerCase()), `impact copy missing ${phrase}`);
});

test('Wave 68 Impact gap 3: owner measurement protocol separates self-entry from independent review', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /No maintainer outcome has been measured/i);
  assert.match(guide, /give a reviewer read-only access/i);
  assert.match(guide, /do not describe it as verified unless this separate comparison is recorded/i);
  assert.match(guide, /blank record format, not collected results/i);
});

test('Wave 68 Design gap 1: refreshed exact phone and compact desktop first views fit and show the demo path', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    const metric = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    assert.deepEqual([metric.width, metric.height], [width, height]);
    assert.ok(metric.documentWidth <= width); assert.equal(metric.imageLoaded, true);
    assert.equal(metric.sweaterVisible, true); assert.equal(metric.sourceVisible, true);
    assert.equal(metric.roastVisible, true); assert.equal(metric.knitLabel, 'Knit now');
  }
});

test('Wave 68 Design gap 2: refreshed judge tour includes current first-view and study evidence', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  const names = ['00-first-view-390', '01-first-view-1280x720', '07-study-390', '08-study-1366'];
  for (const name of names) {
    const record = name.startsWith('07-') || name.startsWith('08-') ? `evidence/study/${name.replace(/^\d+-/, '')}.txt` : `evidence/tour/${name}.caption.txt`;
    const content = await readFile(record, 'utf8');
    assert.ok(content.length > 20, `${name} must have refreshed evidence and a caption/record`);
  }
  assert.match(tour, /01-first-view-1280x720/);
  assert.match(tour, /07-study-390/);
});

test('Wave 68 hostile audit is retained in both fresh package builders', async () => {
  const [release, exportBuilder] = await Promise.all([readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8')]);
  assert.match(release, /'AUDIT-68M\.md'/); assert.match(exportBuilder, /'AUDIT-68M\.md'/);
});
