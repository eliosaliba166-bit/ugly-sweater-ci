// SPDX-License-Identifier: MIT
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOUR_STEPS = [
  ['01-first-view', '/', 'First view: recorded response label, current health, and complete sweater (local mock); recorded data, not live; owner outcomes not measured.'],
  ['02-knit-now', 'knit', 'Knit now: the local recorded-response mock refreshes and the sweater briefly unravels, then settles; recorded data, not live.'],
  ['03-failure-patch', 'patch', 'Failure patch: the recorded sweater names its failing checks from the local mock; fixture examples, not live.'],
  ['04-judge-mode', 'judge', 'Judge mode: gateway paths only, recorded data source, and unmeasured limits (local mock fixture); not live.'],
  ['05-badge', '/badge.svg', 'Badge: generated health badge from recorded responses served locally; not live.'],
  ['06-report', '/api/report.md', 'Report: read-only failure, flaky, skipped, and recent-run summary from the local mock; recorded fixture, not live.'],
  ['07-study', '/study', 'CI seasons: recorded 2026-12-30 sample, not live; public score ignores skips and is not a project rating.'],
];
export const TOUR_CAPTURE_NAMES = [
  '00-first-view-390', '01-first-view-1280x720', '01-first-view', '02-knit-before', '02-knit-unravel',
  '01-first-view-1366x720', '02-knit-now', '03-failure-patch', '04-judge-mode', '05-badge', '06-report',
];
export const FIRST_VIEW_ROUTE = '/';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const edge = process.env.BROWSER_PATH || process.env.EDGE_PATH || (process.platform === 'win32'
  ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  : process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : 'chromium');
const run = (command, args, options = {}) => new Promise((resolveRun, reject) => {
  const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  child.on('error', reject);
  child.on('close', code => code ? reject(new Error(`${command} exited ${code}: ${stderr.slice(-300)}`)) : resolveRun());
});
const stop = async child => {
  if (!child || child.exitCode !== null) return;
  const closed = new Promise(resolveStop => child.once('close', resolveStop));
  child.kill();
  await Promise.race([closed, new Promise(resolveStop => setTimeout(resolveStop, 3000))]);
};
const waitFor = async (url, predicate = response => response.ok) => {
  for (let i = 0; i < 100; i++) {
      try { const response = await fetch(url); if (await predicate(response)) return response; } catch {}
    await new Promise(resolveWait => setTimeout(resolveWait, 100));
  }
  throw new Error(`Timed out waiting for ${url}`);
};

async function main() {
  const out = join(root, 'evidence', 'tour');
  await mkdir(out, { recursive: true });
  const scratch = await mkdtemp(join(tmpdir(), 'sweater-tour-'));
  const mockPort = 18881, appPort = 18880, debugPort = 19283;
  const mock = spawn(process.execPath, ['mock-gateway.mjs'], { cwd: root, env: { ...process.env, MOCK_PORT: String(mockPort) }, stdio: 'ignore' });
const app = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT: String(appPort), GATEWAY_BASE: `http://127.0.0.1:${mockPort}`, GITHUB_CONNECTION_ID: 'fixture', SWEATER_REPO: 'eliosaliba166-bit/sweater-test-lab', SWEATER_EVERY_MIN: '999', SWEATER_DATA_DIR: join(scratch, 'data'), SWEATER_STUDY_RESULTS: join(root, 'evidence', 'study', 'results.json') }, stdio: 'ignore' });
  const browser = spawn(edge, ['--headless', '--disable-gpu', '--no-sandbox', '--no-first-run', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${join(scratch, 'edge')}`, 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    const base = `http://127.0.0.1:${appPort}`;
    await waitFor(`${base}/api/health`);
    await waitFor(`${base}/api/state.json`, async response => (await response.json()).dataSource === 'recorded real repo');
    const version = await (await waitFor(`http://127.0.0.1:${debugPort}/json/version`)).json();
    const target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json();
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let sequence = 0;
    const pending = new Map();
    const pageErrors = [];
    ws.onmessage = event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') pageErrors.push(`${message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text} @${message.params.exceptionDetails.lineNumber}:${message.params.exceptionDetails.columnNumber}`); if (message.id && pending.has(message.id)) { const item = pending.get(message.id); pending.delete(message.id); message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result); } };
    const cdp = (method, params = {}) => new Promise((ok, no) => { const id = ++sequence; pending.set(id, { resolve: ok, reject: no }); ws.send(JSON.stringify({ id, method, params })); });
    await cdp('Page.enable'); await cdp('Runtime.enable');
    const navigate = async url => {
      await cdp('Page.navigate', { url });
      for (let i = 0; i < 100; i++) { const result = await cdp('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true }); if (result.result.value === 'complete') return; await new Promise(resolveWait => setTimeout(resolveWait, 50)); }
      throw new Error(`Page did not load: ${url}`);
    };
    const waitForPageEvidence = async () => {
      let latest;
      for (let i = 0; i < 100; i++) {
        const ready = await cdp('Runtime.evaluate', { expression: "({source:document.querySelector('#source')?.textContent,calls:document.querySelector('#calls')?.textContent,imageReady:document.querySelector('#sweater')?.complete&&document.querySelector('#sweater')?.naturalWidth>0,patchesReady:/No failure patches|Patch names load/.test(document.querySelector('#patch-list')?.textContent||'')===false&&!!document.querySelector('#patch-list')?.textContent.trim(),revealFinished:window.__revealFinished===true})", returnByValue: true });
        latest = ready.result.value;
        if (latest.source?.includes('recorded real repo') && latest.calls !== 'Loading...' && latest.imageReady && latest.patchesReady && latest.revealFinished) { await cdp('Runtime.evaluate', { expression: "document.querySelector('#sweater').decode()", awaitPromise: true }); await new Promise(resolveWait => setTimeout(resolveWait, 100)); return; }
        await new Promise(resolveWait => setTimeout(resolveWait, 50));
      }
      throw new Error(`Page fixture evidence did not finish loading: ${JSON.stringify(latest)}; page errors: ${pageErrors.join('; ')}`);
    };
    const capture = async (name, caption, directory = out) => {
      const result = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const image = join(directory, `${name}.png`);
      await writeFile(image, Buffer.from(result.data, 'base64'));
      await writeFile(join(directory, `${name}.caption.txt`), `${caption}\n`);
    };
    const checkViewport = async (name, width, height, directory = out) => {
      const result = await cdp('Runtime.evaluate', { expression: `(() => { let visibleText=''; const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let textArea=0; while(walker.nextNode()){const range=document.createRange();range.selectNodeContents(walker.currentNode);for(const rect of range.getClientRects()){const width=Math.max(0,Math.min(innerWidth,rect.right)-Math.max(0,rect.left));const height=Math.max(0,Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top));if(width>0&&height>0){textArea+=width*height;visibleText+=' '+walker.currentNode.textContent}}} const words=visibleText.toLowerCase();const sweater=document.querySelector('#sweater');const box=sweater?.getBoundingClientRect();const visible=selector=>{const el=document.querySelector(selector),r=el?.getBoundingClientRect();return Boolean(r&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth)};const card=document.querySelector('.controls').getBoundingClientRect();const hero=document.querySelector('.sweater-card').getBoundingClientRect();const secondary=[...document.querySelectorAll('.layout-secondary>.card')].map(el=>el.getBoundingClientRect().height);const edges=[...document.querySelectorAll('.controls .hero-meta .tag,.controls #hero-roast,.controls #knit,.controls #theme,.controls #jingle,.controls a[href="/api/report.md"],.controls a[href="/docs/ADOPT.md"]')].filter(el=>el.getClientRects().length).map(el=>{const r=el.getBoundingClientRect();return {left:r.left-card.left,right:card.right-r.right}});return {width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,lastKnitFont:parseFloat(getComputedStyle(document.querySelector('#last-knit')).fontSize),bodyFont:parseFloat(getComputedStyle(document.body).fontSize),imageLoaded:sweater.complete&&sweater.naturalWidth>0,imageNaturalWidth:sweater.naturalWidth,imageOpacity:getComputedStyle(sweater).opacity,imageVisibility:getComputedStyle(sweater).visibility,imageFilter:getComputedStyle(sweater).filter,sweaterWidth:box?.width,sweaterTop:box?.top,sweaterBottom:box?.bottom,cardTop:card.top,heroControlHeightDelta:Math.abs(hero.height-card.height),secondaryHeightSpread:secondary.length?Math.max(...secondary)-Math.min(...secondary):999,heroKnitTop:document.querySelector('#knit').getBoundingClientRect().top,textAreaRatio:textArea/(innerWidth*innerHeight),sweaterVisible:Boolean(box&&box.width>0&&box.height>0&&box.top>=0&&box.bottom<=innerHeight),sourceVisible:visible('#source-chip'),sourceChipHeight:document.querySelector('#source-chip').getBoundingClientRect().height,sourceLabel:document.querySelector('#source-chip')?.textContent.trim(),scoreLabel:document.querySelector('.hero-meta .tag:nth-child(2)')?.childNodes[0]?.textContent.trim(),knitVisible:visible('#knit'),knitLabel:document.querySelector('#knit')?.textContent.trim(),roastVisible:visible('#hero-roast'),jingleVisible:visible('#jingle'),reportVisible:visible('.controls a[href="/api/report.md"]'),setupVisible:visible('.controls a[href="/docs/ADOPT.md"]'),edgeSpread:edges.length?Math.max(...edges.flatMap(x=>[x.left,x.right]))-Math.min(...edges.flatMap(x=>[x.left,x.right])):999,visibleInteractiveControls:[...document.querySelectorAll('.controls button,.controls a,.controls summary,.controls input,.controls select,.controls textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.top<Math.min(innerHeight,900)&&r.bottom>0&&r.left<innerWidth&&r.right>0&&!e.closest('details:not([open])')}).length,moreOpen:document.querySelector('#more').open,keywords:['recorded github data','knit now'].filter(word=>words.includes(word))};})()`, returnByValue: true });
      const metrics = result.result.value;
      if (metrics.width !== width || metrics.height !== height || metrics.documentWidth > width) throw new Error(`${name} viewport overflow or mismatch: ${JSON.stringify(metrics)}`);
      // The two-column first view gives the sweater a 600px max box at 1280x900;
      // use a threshold it can actually satisfy while still checking real prominence.
      const sweaterTarget = width > 650 ? (height <= 720 ? 450 : (directory === out ? 580 : 450)) : 270;
      if (metrics.textAreaRatio < 0.025 || metrics.keywords.length < 2 || metrics.lastKnitFont < 16 || metrics.bodyFont < 16 || (width > 650 && metrics.heroControlHeightDelta > 2) || metrics.documentWidth > width || metrics.edgeSpread > 1 || metrics.sweaterWidth < sweaterTarget || !metrics.sweaterVisible || !metrics.sourceVisible || metrics.scoreLabel !== 'CI score (run summary)' || metrics.sourceChipHeight > 48 || !/recorded github data.*not live/i.test(metrics.sourceLabel || '') || !metrics.knitVisible || metrics.knitLabel !== 'Knit now' || !metrics.roastVisible || metrics.visibleInteractiveControls > 6 || metrics.moreOpen) throw new Error(`${name} lacks visible first-view content or actions: ${JSON.stringify(metrics)}`);
      await writeFile(join(directory, `${name}.viewport.json`), `${JSON.stringify(metrics)}\n`);
    };
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await navigate(`${base}/`);
    await waitForPageEvidence();
    const visualOut = join(root, 'evidence', '19m');
    await mkdir(visualOut, { recursive: true });
    for (const [theme, label] of [['grandma', 'grandma'], ['neon', 'neon-rave'], ['corporate', 'corporate-sad']]) {
      for (const [width, height] of [[390, 844], [1366, 2400]]) {
        await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 650 });
        await navigate(`${base}/?theme=${theme}`);
        await waitForPageEvidence();
        await checkViewport(`19m-${theme}-${width}`, width, height, visualOut);
        await capture(`${label}-${width}`, `${theme} theme at ${width}x${height}; recorded real-repo response, not live.`, visualOut);
      }
    }
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await checkViewport('19m-first-view-1280x720', 1280, 720, join(root, 'evidence', '19m'));
    await capture('19m-first-view-1280x720', 'Desktop first view at 1280x720, recorded real-repo responses labelled not live.', join(root, 'evidence', '19m'));
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate(`${base}${FIRST_VIEW_ROUTE}`);await waitForPageEvidence();
    const wave46Out = join(root, 'evidence', 'wave46'); await mkdir(wave46Out, { recursive: true });
    for (const [width, height] of [[1366, 900], [390, 844]]) { await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 650 }); await navigate(`${base}${FIRST_VIEW_ROUTE}`); await waitForPageEvidence(); const name = `wave46-first-screen-${width}`; await checkViewport(name, width, height, wave46Out); await capture(name, `First screen at ${width}px; local recorded GitHub responses, not live.`, wave46Out); }
    await checkViewport('00-first-view-390', 390, 844);
    await capture('00-first-view-390', 'Phone first view at 390px: local recorded real-repo response, not live; user outcomes are not measured.');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await navigate(`${base}${FIRST_VIEW_ROUTE}`);await waitForPageEvidence();
    await checkViewport('01-first-view-1280x720', 1280, 720);
    await capture('01-first-view-1280x720', 'Desktop first view at 1280x720: local recorded real-repo response, not live; outcomes are not measured.');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 720, deviceScaleFactor: 1, mobile: false });
    await navigate(`${base}${FIRST_VIEW_ROUTE}`);await waitForPageEvidence();
    await checkViewport('01-first-view-1366x720', 1366, 720);
    await capture('01-first-view-1366x720', 'Desktop first view at 1366x720: local recorded response, not live; decision summary explains the displayed checks.');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await navigate(`${base}${FIRST_VIEW_ROUTE}`);await waitForPageEvidence();
    await checkViewport('01-first-view', 1280, 900);
    await capture('01-first-view', TOUR_STEPS[0][2]);
    await capture('02-knit-before', 'Before Knit now: complete recorded-response sweater is visible in the local mock; not live, owner outcomes unmeasured.');
    await cdp('Runtime.evaluate', { expression: "document.querySelector('#knit').click()" });
    await waitFor(`${base}/api/knit-log`);
    await new Promise(resolveWait => setTimeout(resolveWait, 200));
    await capture('02-knit-unravel', 'After Knit now: the local recorded-response mock shows a brief unravel reveal; motion is off for reduced-motion users; not live.');
    await new Promise(resolveWait => setTimeout(resolveWait, 650));
    await capture('02-knit-now', TOUR_STEPS[1][2]);
    await navigate(`${base}/api/sweater.svg`);
    await capture('03-failure-patch', TOUR_STEPS[2][2]);
    await navigate(`${base}/`);
    await waitForPageEvidence();
    await cdp('Runtime.evaluate', { expression: "const panel=document.querySelector('#judge');panel.open=true;panel.scrollIntoView({block:'center'})" });
    await new Promise(resolveWait => setTimeout(resolveWait, 200));
    await capture('04-judge-mode', TOUR_STEPS[3][2]);
    await navigate(`${base}/badge.svg`);
    await capture('05-badge', TOUR_STEPS[4][2]);
    await navigate(`${base}/api/report.md`);
    await capture('06-report', TOUR_STEPS[5][2]);
    for (const [width,height,name] of [[390,844,'07-study-390'],[1366,720,'08-study-1366']]) { await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<650}); await navigate(`${base}/study`); await waitFor(`${base}/api/study`); await new Promise(resolveWait=>setTimeout(resolveWait,250)); const metric=await cdp('Runtime.evaluate',{expression:'({scroll:document.documentElement.scrollWidth,inner:innerWidth,rows:document.querySelectorAll("tbody tr").length,copy:document.body.innerText})',returnByValue:true}); if(metric.result.value.scroll>width||metric.result.value.rows!==10||!metric.result.value.copy.includes("Recorded 2026-12-30")||!metric.result.value.copy.includes("snapshot of 8 runs, not a rating of a project"))throw Error(`study viewport evidence failed: ${JSON.stringify(metric.result.value)}`); await capture(name,`CI seasons: recorded 2026-12-30, 10 repositories, 8 runs each, not live; public score does not penalize skips.`); }
    console.log(`judge tour: ${TOUR_CAPTURE_NAMES.length} screenshots and captions written to evidence/tour/`);
    void version;
  } finally {
    ws?.close();
    if (process.platform === 'win32' && browser?.pid) await run('taskkill', ['/pid', String(browser.pid), '/t', '/f']).catch(() => {});
    await Promise.all([stop(browser), stop(app), stop(mock)]);
    // Chromium can keep its profile lock briefly after the process tree exits.
    for (let attempt = 0; attempt < 100; attempt++) {
      try { await rm(scratch, { recursive: true, force: true }); break; }
      catch (error) { if (attempt === 99) throw error; await new Promise(resolveWait => setTimeout(resolveWait, 250)); }
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
