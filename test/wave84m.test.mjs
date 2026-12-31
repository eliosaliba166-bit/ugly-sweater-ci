// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

test('Impact freezes task answer criteria and reports task correctness separately', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /freeze the canonical run URL and expected failed check name/);
  assert.match(protocol, /Report task correctness separately from setup completion/);
  assert.match(protocol, /match, mismatch, or unavailable/);
});

test('Impact preserves missing answers and unavailable evidence in reporting', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /never counted as correct and never silently removed from the denominator/);
  assert.match(protocol, /Withdrawals after a start remain in the started denominator/);
  assert.match(protocol, /withdrawal before the first instruction step is an exclusion/);
});

test('Impact review states what independent records cannot verify', async () => {
  const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
  assert.match(protocol, /cannot prove who performed the task or that timing was recorded accurately/);
  assert.match(protocol, /neither review rows nor a completed protocol establish user benefit/);
  assert.match(protocol, /protocol is not consent or privacy approval/);
});

test('Design phone and desktop first views show source, sweater, roast, and Knit now', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const view = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.deepEqual([view.width, view.height], [width, height]);
    assert.ok(view.documentWidth <= width, `${name} overflowed`);
    assert.equal(view.sourceVisible, true);
    assert.equal(view.sweaterVisible, true);
    assert.equal(view.roastVisible, true);
    assert.equal(view.knitVisible, true);
    assert.equal(view.knitLabel, 'Knit now');
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 10_000);
  }
});

test('Design captions label both first-view captures as recorded and not live', async () => {
  for (const name of ['00-first-view-390', '01-first-view-1280x720']) {
    const caption = await readFile(`evidence/tour/${name}.caption.txt`, 'utf8');
    assert.match(caption, /recorded/i);
    assert.match(caption, /not live/i);
  }
});
