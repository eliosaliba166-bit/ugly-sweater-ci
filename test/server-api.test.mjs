// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startMock } from '../mock-gateway.mjs';

test('offline server API exposes path-only connector calls and no token-like data', async () => {
  const mock = await startMock();
  const portServer = createServer();
  await new Promise(resolve => portServer.listen(0, '127.0.0.1', resolve));
  const port = portServer.address().port;
  await new Promise(resolve => portServer.close(resolve));
  const dataDir = await mkdtemp(join(tmpdir(), 'sweater-server-api-'));
  const child = spawn(process.execPath, ['server.mjs'], { cwd: process.cwd(), stdio: 'ignore', env: {
    ...process.env, PORT: String(port), GATEWAY_BASE: mock.base,
    GITHUB_CONNECTION_ID: 'fixture-connection', SWEATER_REPO: 'demo/sweater', SWEATER_DATA_DIR: dataDir,
  }});
  try {
    let response, body, state;
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        response = await fetch(`http://127.0.0.1:${port}/api/state.json`);
        body = await response.text();
        state = JSON.parse(body);
        if (Array.isArray(state.data?.calls) && Array.isArray(state.data?.runs)) break;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.ok(response, 'server should start');
    assert.ok(Array.isArray(state?.data?.calls), 'fixture gateway poll should finish');
    assert.doesNotMatch(body, /\btoken\b|gh[pousr]_[A-Za-z0-9_]{10,}/i);
    assert.equal(state.repo, 'demo/sweater');assert.equal(state.mode,'connector');
    assert.equal(state.dataSource,'sample data: local synthetic responses');assert.ok(state.data.decisions?.length);
    const page=await(await fetch(`http://127.0.0.1:${port}/`)).text();assert.match(page,/id=\"source-chip\"[^>]*>Data: sample data: local synthetic responses/);assert.match(page,/id=\"score\">[0-9]+/);assert.match(page,/class=\"score-detail\">[0-9]+/);assert.match(page,/Sweater Size: [A-Z]+/);assert.match(page,/id=\"last-knit\">Last checked:/);assert.doesNotMatch(page,/id=\"status\">The sweater unravelled/);
    const health=await (await fetch(`http://127.0.0.1:${port}/api/health`)).json();assert.equal(health.gatewayState,'reachable');assert.equal(health.mode,'connector');assert.ok(typeof health.uptime==='number');assert.ok(health.lastFetchTime);assert.ok(Number.isFinite(health.lastLatencyMs));assert.equal(Object.hasOwn(health,'llm'),false);
    const wardrobe=await(await fetch(`http://127.0.0.1:${port}/api/repos`)).json();assert.equal(wardrobe.length,1);assert.equal(wardrobe[0].repo,'demo/sweater');assert.match(wardrobe[0].sweater,/<svg/);assert.equal(wardrobe[0].dataSource,'sample data: local synthetic responses');
    const timeline=await(await fetch(`http://127.0.0.1:${port}/api/timeline`)).json();assert.deepEqual(timeline.runs.map(x=>x.run),state.data.runs.slice(0,10).map(x=>x.name));for(const failure of state.data.failures)assert.ok(timeline.frames.some(x=>x.patch===failure.name),failure.name);
    for(const path of ['/api/history','/api/v1/card.svg?repo=demo%2Fsweater','/docs/HEALTH.md','/docs/ADOPT.md'])assert.equal((await fetch(`http://127.0.0.1:${port}${path}`)).status,200,path);
    const textRoutes=['/','/study','/repo-search.js','/repo-search.css','/tokens.css','/wave51.css','/api/version','/api/health','/api/state.json','/api/study','/api/timeline','/api/repos','/api/report.md','/api/knit-log','/api/sweater.svg','/api/v1/card.svg?repo=demo%2Fsweater','/api/decisions.json','/api/decisions.md','/api/history','/badge.svg','/embed?repo=demo%2Fsweater','/docs/HEALTH.md','/docs/ADOPT.md','/api/repo?name=demo%2Fsweater'];const mojibake=['Ã¢â‚¬','Ãƒ','Ã‚','Ã¯Â¿Â½','ï¿½'];for(const route of textRoutes){const response=await fetch(`http://127.0.0.1:${port}${route}`);const body=await response.text();assert.equal(response.status,200,route);assert.ok(/charset=utf-8/i.test(response.headers.get('content-type')||''),`${route} UTF-8 charset`);for(const bad of mojibake)assert.ok(!body.includes(bad),`${route} contains ${bad}`)}    assert.match(await (await fetch(`http://127.0.0.1:${port}/docs/ADOPT.md`)).text(),/five|1\. Create a Sprite/i);
    const cardResponse=await fetch(`http://127.0.0.1:${port}/api/v1/card.svg?repo=demo%2Fsweater`),card=await cardResponse.text();assert.equal(cardResponse.status,200);assert.match(cardResponse.headers.get('cache-control'),/public, max-age=600/);assert.match(card,/width="1200" height="630"/);assert.match(card,/knit by Ugly Sweater CI/);assert.equal((await fetch(`http://127.0.0.1:${port}/api/v1/card.svg?repo=demo%2Fdenied`)).status,404);
    const sharePage=await(await fetch(`http://127.0.0.1:${port}/?repo=demo%2Fsweater`)).text();assert.match(sharePage,/property="og:image"/);assert.match(sharePage,/name="twitter:card" content="summary_large_image"/);
    const decisions=await(await fetch(`http://127.0.0.1:${port}/api/decisions.json`)).json();assert.match(decisions.ai,/Deterministic rules; no model/);assert.ok(decisions.decisions.some(x=>x.rule==='flaky-rerun'));assert.match(await(await fetch(`http://127.0.0.1:${port}/api/decisions.md`)).text(),/Evidence:/);
    const formula=await (await fetch(`http://127.0.0.1:${port}/docs/HEALTH.md`)).text();assert.match(formula,/green_runs \/ history_length/);
    assert.deepEqual(state.data.calls.slice(0, 2), [
      'repos/demo/sweater',
      'repos/demo/sweater/actions/runs?per_page=100',
    ]);
    assert.ok(state.data.calls.some(path=>path.startsWith('repos/demo/sweater/actions/runs/')&&path.endsWith('/jobs?per_page=100')));assert.ok(!state.data.calls.some(path=>path.includes('annotations')));
    const sweaterResponse=await fetch(`http://127.0.0.1:${port}/api/sweater.svg`),sweaterBody=await sweaterResponse.text();assert.ok(sweaterResponse.headers.get('content-type').includes('image/svg+xml'));assert.match(sweaterBody,/<path d="M145 70/);
    const versionResponse=await fetch(`http://127.0.0.1:${port}/api/v1/version`),version=await versionResponse.json();assert.equal(version.version,'2.1.0');assert.equal(version.apiVersion,1);assert.ok(versionResponse.headers.get('x-request-id'));
    const badgeResponse=await fetch(`http://127.0.0.1:${port}/badge.svg`,{headers:{'x-request-id':'badge-request'}});assert.equal(badgeResponse.headers.get('x-request-id'),'badge-request');assert.equal(badgeResponse.headers.get('access-control-allow-origin'),'*');assert.match(await badgeResponse.text(),/^<svg/);
    const v1state=await(await fetch(`http://127.0.0.1:${port}/api/v1/state.json`)).json();assert.equal(v1state.repo,'demo/sweater');
    const v1health=await(await fetch(`http://127.0.0.1:${port}/api/v1/health`)).json();assert.equal(v1health.ok,true);
    const v1svg=await(await fetch(`http://127.0.0.1:${port}/api/v1/sweater.svg`)).text();assert.match(v1svg,/^<svg/);
    const v1report=await(await fetch(`http://127.0.0.1:${port}/api/v1/report.md`)).text();assert.match(v1report,/^# /);
    const v1repo=await(await fetch(`http://127.0.0.1:${port}/api/v1/repo?name=demo%2Fsweater`)).json();assert.equal(v1repo.repo,'demo/sweater');assert.match(v1repo.dataSource,/sample data/);
    const schemaNames=['version','state','health','sweater','report','repo'],schemas=await Promise.all(schemaNames.map(async name=>JSON.parse(await (await import('node:fs/promises')).readFile(new URL(`../docs/schemas/${name}.schema.json`,import.meta.url),'utf8'))));
    const values=[version,v1state,v1health,v1svg,v1report,v1repo];function validate(schema,value,path='response'){const types=Array.isArray(schema.type)?schema.type:[schema.type];if(schema.type)assert.ok(types.some(type=>type==='null'?value===null:type==='array'?Array.isArray(value):typeof value===type||(type==='integer'&&Number.isInteger(value))),`${path} type`);if(schema.const!==undefined)assert.equal(value,schema.const);for(const key of schema.required||[])assert.ok(Object.hasOwn(value,key),`${path} requires ${key}`);for(const [key,rule] of Object.entries(schema.properties||{}))if(Object.hasOwn(value,key))validate(rule,value[key],path+'.'+key);if(schema.pattern)assert.match(value,new RegExp(schema.pattern));if(schema.minLength)assert.ok(value.length>=schema.minLength);if(schema.minimum!==undefined)assert.ok(value>=schema.minimum)}
    for(let i=0;i<schemas.length;i++)validate(schemas[i],values[i],schemaNames[i]);
  } finally {
    child.kill();
    await new Promise(resolve => child.exitCode !== null ? resolve() : child.once('exit', resolve));
    await new Promise(resolve => mock.server.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});


