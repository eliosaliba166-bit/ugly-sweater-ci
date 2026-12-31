// SPDX-License-Identifier: MIT
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAgent } from '../src/agent.mjs';

const dir = await mkdtemp(join(tmpdir(), 'sweater-soak-'));
let generation = 0;
const agent = createAgent({ dir, fetcher: async () => {
  generation++;
  return { commit: `soak-${generation}`, green: false, runs: [], flaky: [], skipped: [], failures: [{ name: `synthetic failure ${generation}` }] };
}, logger: { log() {} } });
try {
  const before = process.memoryUsage().heapUsed, start = performance.now();
  for (let i = 0; i < 500; i++) await agent.poll();
  const elapsed = performance.now() - start, heapDelta = process.memoryUsage().heapUsed - before;
  console.log(JSON.stringify({ cycles: generation, elapsedMs: +elapsed.toFixed(1), meanMs: +(elapsed / generation).toFixed(3), heapDeltaBytes: heapDelta, historyEntries: agent.get().history.length, logEntries: agent.get().log.length, scope: 'local synthetic fixture; Node process heap, not Sprite memory' }));
} finally { await rm(dir, { recursive: true, force: true }); }
