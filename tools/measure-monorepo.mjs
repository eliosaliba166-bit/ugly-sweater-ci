// SPDX-License-Identifier: MIT
import { readFile } from 'node:fs/promises';
import { makeSweater } from '../src/sweater.mjs';

const fixture = JSON.parse(await readFile(new URL('../fixtures/monorepo-eight-jobs.json', import.meta.url), 'utf8'));
const samples = [];
let svg = '';
for (let i = 0; i < 101; i++) {
  const start = performance.now();
  svg = makeSweater(fixture);
  const elapsed = performance.now() - start;
  if (i) samples.push(elapsed);
}
samples.sort((a, b) => a - b);
const meanMs = samples.reduce((sum, value) => sum + value, 0) / samples.length;
console.log(JSON.stringify({ label: fixture.label, jobs: fixture.runs.length, measuredRenders: samples.length, meanMs: +meanMs.toFixed(3), p95Ms: +samples[Math.floor(samples.length * 0.95)].toFixed(3), svgBytes: Buffer.byteLength(svg), scope: 'local Node render only; excludes Fly Sprite/network time' }));
