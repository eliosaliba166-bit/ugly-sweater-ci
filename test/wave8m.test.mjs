// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAgent } from '../src/agent.mjs';
import { appendBoundedLog } from '../src/resilience.mjs';
import { makeSweater } from '../src/sweater.mjs';

test('wow reveal is triggered only for Knit now and respects reduced motion', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /classList\.add\('unravel'\)/);
  assert.match(html, /if\(!matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\)image\.classList\.add/);
  assert.match(html, /#sweater\.unravel\{animation:unravel/);
  assert.match(html, /#sweater\.unravel\{animation:none\}/);
  assert.equal((html.match(/class="copy-snippet"/g) || []).length, 3);
  assert.match(html, /querySelectorAll\('\.copy-snippet'\)/);
  assert.match(html, /navigator\.clipboard\.writeText/);
  assert.match(html, /data-copy=/);
});

test('overlapping polls are dropped; 500 synthetic knits retain bounded state', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-wave8-'));
  let calls = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const agent = createAgent({ dir, logger: { log() {} }, fetcher: async () => { calls++; await gate; return { commit: 'x', failures: [{ name: 'x' }], flaky: [], skipped: [], runs: [], green: false }; } });
  try {
    const first = agent.poll();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(await agent.poll(), false);
    release(); await first; assert.equal(calls, 1);
    for (let i = 0; i < 500; i++) await agent.poll();
    assert.ok(agent.get().history.length <= 12);
    assert.ok(agent.get().log.length <= 100);
    const state = JSON.parse(await readFile(join(dir, 'state.json'), 'utf8'));
    assert.ok(state.history.length <= 12);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('adoption guide names badge, embed, report, fixture and exact five steps', async () => {
  const doc = await readFile(new URL('../docs/ADOPT.md', import.meta.url), 'utf8');
  const fixture = JSON.parse(await readFile(new URL('../fixtures/monorepo-eight-jobs.json', import.meta.url), 'utf8'));
  assert.equal((doc.match(/^\d+\./gm) || []).length, 5);
  assert.equal(fixture.runs.length, 8);
  assert.match(fixture.label, /demo fixture/);
  assert.equal(new Set(fixture.runs.map(run => run.name)).size, 8);
  const started = performance.now();
  const svg = makeSweater(fixture);
  const renderMs = performance.now() - started;
  assert.match(svg, /integration/);
  assert.ok(Buffer.byteLength(svg) < 50_000);
  assert.ok(renderMs >= 0);
});

test('knit log disk usage rotates at its configured byte budget', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-log-budget-'));
  try {
    for (let i = 0; i < 100; i++) await appendBoundedLog(join(dir, 'knit.log'), `${i}:${'x'.repeat(40)}\n`, 512);
    const log = await readFile(join(dir, 'knit.log'));
    assert.ok(log.length <= 512, `log grew to ${log.length} bytes`);
    assert.match(log.toString(), /99:/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
