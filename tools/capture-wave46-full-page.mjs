// SPDX-License-Identifier: MIT
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { startMock } from '../mock-gateway.mjs';

const root = process.cwd();
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const port = () => new Promise(resolve => { const server = createServer(); server.listen(0, '127.0.0.1', () => { const value = server.address().port; server.close(() => resolve(value)); }); });
const wait = async url => { for (let i = 0; i < 100; i++) { try { const response = await fetch(url); if (response.ok) return response; } catch {} await new Promise(resolve => setTimeout(resolve, 100)); } throw new Error(`timed out: ${url}`); };
const scratch = await mkdtemp(join(root, '.wave46-fullpage-'));
const appPort = await port(), debugPort = await port(), mock = await startMock(0);
const app = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT: String(appPort), GATEWAY_BASE: mock.base, GITHUB_CONNECTION_ID: 'fixture', SWEATER_REPO: 'eliosaliba166-bit/sweater-test-lab', SWEATER_EVERY_MIN: '999', SWEATER_DATA_DIR: join(scratch, 'data') }, stdio: 'ignore' });
const browser = spawn(edge, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${join(scratch, 'edge')}`, 'about:blank'], { stdio: 'ignore' });
let ws;
try {
  await wait(`http://127.0.0.1:${appPort}/api/health`);
  await wait(`http://127.0.0.1:${debugPort}/json/version`);
  const target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0; const pending = new Map();
  ws.onmessage = event => { const message = JSON.parse(event.data); if (message.id && pending.has(message.id)) { const item = pending.get(message.id); pending.delete(message.id); message.error ? item.reject(Error(message.error.message)) : item.resolve(message.result); } };
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const key = ++id; pending.set(key, { resolve, reject }); ws.send(JSON.stringify({ id: key, method, params })); });
  const evaluate = expression => cdp('Runtime.evaluate', { expression, returnByValue: true });
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: `http://127.0.0.1:${appPort}/` });
  let ready = false;
  for (let i = 0; i < 100; i++) { ready = (await evaluate("document.readyState==='complete'&&document.querySelector('#sweater')?.complete&&document.querySelector('#sweater')?.naturalWidth>0")).result.value; if (ready) break; await new Promise(resolve => setTimeout(resolve, 100)); }
  if (!ready) throw new Error('fixture sweater did not load');
  const { cssContentSize } = await cdp('Page.getLayoutMetrics');
  const shot = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: cssContentSize.width, height: cssContentSize.height, scale: 1 } });
  await mkdir(join(root, 'evidence', 'wave46'), { recursive: true });
  const file = join(root, 'evidence', 'wave46', 'wave46-full-page-1366.png');
  await writeFile(file, Buffer.from(shot.data, 'base64'));
  console.log(`captured full page ${cssContentSize.width}x${cssContentSize.height}: ${file}`);
} finally {
  ws?.close();
  if (process.platform === 'win32' && browser.pid) spawnSync('taskkill', ['/pid', String(browser.pid), '/t', '/f'], { stdio: 'ignore', timeout: 5000 });
  browser.kill();
  app.kill(); mock.server.close();
  let removed = false;
  for (let i = 0; i < 20 && !removed; i++) { try { await rm(scratch, { recursive: true, force: true }); removed = true; } catch { await new Promise(resolve => setTimeout(resolve, 250)); } }
  if (!removed) throw new Error(`could not remove scratch profile: ${scratch}`);
}
