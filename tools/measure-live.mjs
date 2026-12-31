// SPDX-License-Identifier: MIT
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const args = process.argv.slice(2), baseArg = args.find(x => !x.startsWith('--')) || process.env.MEASURE_BASE_URL;
if (!baseArg) throw new Error('usage: node tools/measure-live.mjs BASE_URL [--requests=30] [--idle-ms=300000] [--repo=owner/name]');
const base = new URL(baseArg), requests = Number(args.find(x => x.startsWith('--requests='))?.split('=')[1] || 30), idleMs = Number(args.find(x => x.startsWith('--idle-ms='))?.split('=')[1] || 300000), repo = args.find(x => x.startsWith('--repo='))?.slice(7) || process.env.SWEATER_REPO || 'demo/sweater';
if (!['http:', 'https:'].includes(base.protocol) || !Number.isInteger(requests) || requests < 1 || requests > 30 || !Number.isFinite(idleMs) || idleMs < 0 || idleMs > 300000) throw new Error('invalid base URL or measurement limits');
const endpoints = [['/', '/'], ['/api/v1/health', '/api/v1/health'], ['/api/v1/sweater.svg', '/api/v1/sweater.svg'], ['repo lookup', '/api/v1/repo?name=' + encodeURIComponent(repo)]];
const rows = [];
async function measure(label, path, index) {
  const started = performance.now();
  try { const response = await fetch(new URL(path, base), { redirect: 'manual' }), ttfb = performance.now() - started;
    const body = new Uint8Array(await response.arrayBuffer()), total = performance.now() - started;
    rows.push({ label, index, status: response.status, bytes: Number(response.headers.get('content-length')) || body.byteLength, ttfb, total });
  } catch (error) { rows.push({ label, index, status: 'ERR', bytes: 0, ttfb: null, total: performance.now() - started, error: String(error.message).slice(0,120) }); }
}
for (const [label, path] of endpoints) {
  const warm = label === '/' ? requests - 1 : requests;
  for (let i = 0; i < warm; i++) await measure(label, path, i + 1);
  if (label === '/') {
    await new Promise(resolveWait => setTimeout(resolveWait, idleMs));
    await measure(label + ' (after idle)', path, requests);
  }
}
const lines = ['# Live HTTP measurements', '', `- Date: ${new Date().toISOString()}`, `- Base URL: ${base.origin}`, `- Requests: ${requests} per endpoint; one root request follows ${idleMs} ms idle.`, '- Method: sequential fetch; byte counts use Content-Length when present, otherwise downloaded body bytes.', '', '| Endpoint | Requests | Status | Mean bytes | Mean TTFB ms | Mean total ms |', '|---|---:|---:|---:|---:|---:|'];
for (const [label] of endpoints) { const values = rows.filter(x => x.label === label || label === '/' && x.label === '/ (after idle)'), avg = key => { const numbers=values.map(x=>x[key]).filter(Number.isFinite);return numbers.length?(numbers.reduce((sum,x)=>sum+x,0)/numbers.length).toFixed(key==='bytes'?0:2):'not measured' }; lines.push(`| ${label} | ${values.length} | ${[...new Set(values.map(x => x.status))].join(', ')} | ${avg('bytes')} | ${avg('ttfb')} | ${avg('total')} |`); }
const cold = rows.find(x => x.label.endsWith('(after idle)')); lines.push('', `Cold-wake root request after idle: ${cold.total.toFixed(2)} ms total, ${cold.ttfb===null?'TTFB not measured':cold.ttfb.toFixed(2)+' ms TTFB'}, ${cold.status}, ${cold.bytes} bytes${cold.error?` (${cold.error})`:''}.`, '', 'Limits: this records HTTP responses from the supplied URL only. It does not establish user-perceived render time or attribute latency to the Sprite without a controlled comparison.', '');
const output = resolve(process.env.MEASURE_OUTPUT || 'evidence/live-measurements.md'); await mkdir(dirname(output), { recursive: true }); await writeFile(output, lines.join('\n')); console.log(lines.slice(0, 13).join('\n'));
