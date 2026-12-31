// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('current first-view layout is readable and overflow free at 390px and 1280px', async () => {
  const page = await readFile('public/index.html', 'utf8');
  assert.match(page, /footer\{background:var\(--color-bg\);color:var\(--color-ink\);font-size:16px/);
  assert.match(page, /\.layout\{display:grid;grid-template-columns:minmax\(0,1\.65fr\) minmax\(250px,1fr\);gap:16px;align-items:stretch\}/);
  assert.match(page, /\.layout>aside>\.card\{margin:0;width:100%;height:100%\}/);
  assert.match(page, /\.controls\{justify-content:flex-start;gap:var\(--space-2\)\}/);
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    const png = await readFile(`evidence/tour/${name}.png`);
    assert.deepEqual([metrics.width, metrics.height], [width, height]);
    assert.ok(metrics.documentWidth <= width, `${width}px horizontal overflow`);
    assert.ok(metrics.bodyFont >= 16, `${width}px body text below 16px`);
    assert.ok(metrics.sweaterVisible, `${width}px sweater not visible`);
    assert.ok(metrics.sourceVisible && metrics.roastVisible && metrics.knitVisible, `${width}px demo path is incomplete`);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
});
