// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Impact gaps have usable records and stay labelled unmeasured', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  for (const phrase of [
    'same task for each observation',
    'no maintainer outcome has been measured for this project',
    'No owner trials have been recorded',
    'No real-repository comparison has been recorded',
    'repo,run_url,real,run_conclusion,run_date,failures,flaky,skipped,checks_compared,mismatches',
  ]) assert.ok(guide.includes(phrase), `missing Impact evidence: ${phrase}`);
});

test('first-view proof ships exact phone and desktop captures without overflow', async () => {
  for (const [name, width, height] of [
    ['00-first-view-390', 390, 844],
    ['01-first-view', 1280, 900],
  ]) {
    const png = await readFile(`evidence/tour/${name}.png`);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', `${name} is a PNG`);
    assert.equal(png.readUInt32BE(16), width, `${name} width`);
    assert.equal(png.readUInt32BE(20), height, `${name} height`);
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.width, width);
    assert.equal(metrics.height, height);
    assert.ok(metrics.documentWidth <= width, `${name} has no horizontal overflow`);
    assert.match(await readFile(`evidence/tour/${name}.caption.txt`, 'utf8'), /fixture|local|not measured/i);
  }
});
