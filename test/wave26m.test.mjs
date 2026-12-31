// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

test('Impact protocols reduce observer, setup-version, and category-audit ambiguity', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /Before the first observation, write down the task, start\/stop definitions/);
  assert.match(guide, /record their version\/date in `instruction_version`/);
  assert.match(guide, /`review_notes` naming the checks and expected\/observed categories/);
  assert.match(guide, /run_conclusion` to the observed `failure`/);
  assert.match(guide, /run_date` matching the date in `first_seen_at`/);
  assert.match(guide, /record their version\/date in `instruction_version`/);
  assert.match(guide, /no maintainer outcome has been measured/i);
  assert.match(guide, /No owner trials have been recorded/i);
  assert.match(guide, /No real-repository comparison has been recorded/i);
});

test('first-view evidence is current and the ordered demo contains every capture', async () => {
  const tour = await readFile('tools/tour.mjs', 'utf8');
  const manifest = await readFile('test/tour.test.mjs', 'utf8');
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view', 1280, 900]]) {
    const image = await readFile(`evidence/tour/${name}.png`);
    assert.equal(image.readUInt32BE(16), width);
    assert.equal(image.readUInt32BE(20), height);
    assert.ok((await stat(`evidence/tour/${name}.png`)).size > 1000);
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.width, width);
    assert.equal(metrics.documentWidth <= width, true);
    assert.equal(metrics.sourceVisible && metrics.sweaterVisible && metrics.roastVisible && metrics.knitVisible, true);
  }
  assert.match(tour, /judge tour:.*screenshots and captions written/);
  assert.match(manifest, /TOUR_CAPTURE_NAMES/);
});

test('voice lint covers every requested owner-facing document', async () => {
  const lint = await readFile('scripts/voice-lint.mjs', 'utf8');
  for (const file of ['README.md', 'SUBMISSION.md', 'DEPLOY.md', 'RUNBOOK-MORNING.md']) assert.match(lint, new RegExp(`'${file}'`));
  assert.match(lint, /AUDIT\.md/);
});
