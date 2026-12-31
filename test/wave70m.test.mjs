// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

test('Wave 70 Impact 1: the local demo ends in inspectable evidence and is not an outcome', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  const readme = await readFile('README.md', 'utf8');
  assert.match(guide, /press \*\*Knit now\*\*, inspect one named patch, then open Judge mode/i);
  assert.match(guide, /not an owner trial or an outcome measurement/i);
  assert.match(readme, /recorded fixture responses; this does not demonstrate a live connector or owner outcome/i);
});

test('Wave 70 Impact 2: owner trials remain separate from setup, diagnosis, and coverage', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /Count a trial only when its repository owner actually starts/i);
  assert.match(guide, /Keep setup completion separate from diagnosis time and repository coverage/i);
  assert.match(guide, /Record incomplete and in-progress starts too/i);
  assert.match(guide, /No owner trials or maintainer outcomes have been recorded/i);
});

test('Wave 70 Impact 3: independent evidence boundaries remain explicit', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /self-entered summary is bookkeeping only/i);
  assert.match(guide, /do not describe it as verified unless this separate comparison is recorded/i);
  assert.match(guide, /blank record format, not collected results/i);
  assert.match(guide, /tool cannot independently confirm the observer or source data/i);
});

test('Wave 70 Design 1: current local phone and desktop first views fit and expose the demo action', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    assert.ok(metrics.documentWidth <= width);
    assert.equal(metrics.sweaterVisible, true);
    assert.equal(metrics.sourceVisible, true);
    assert.equal(metrics.roastVisible, true);
    assert.equal(metrics.knitLabel, 'Knit now');
  }
});

test('Wave 70 Design 2: the refreshed tour contains the patch and Judge mode steps', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  for (const name of ['03-failure-patch', '04-judge-mode']) {
    const caption = await readFile(`evidence/tour/${name}.caption.txt`, 'utf8');
    assert.match(caption, /local mock|fixture/i);
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1_000);
  }
  assert.match(tour, /Failure patch/);
  assert.match(tour, /Judge mode/);
});
