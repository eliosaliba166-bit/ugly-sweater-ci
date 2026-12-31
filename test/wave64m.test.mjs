// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startMock } from '../mock-gateway.mjs';

test('Wave 64M video rebuild is honest, full-frame, and covers all required scenes', async()=>{
  const source=await readFile('tools/make-video.mjs','utf8');
  const checker=await readFile('tools/check-video-pack.mjs','utf8');
  for(const bad of ['Ã‚Â·','ÃƒÂ‚Ã‚Â·','ï¿½'])assert.ok(!source.includes(bad),`frame generation contains mojibake ${bad}`);
  for(const scene of ['01-opening','04-decision-log','05-share-card','09-dogfood','10-study','11-limits','12-closing'])assert.ok(source.includes(scene),`missing scene ${scene}`);
  assert.match(source,/1920×1080/);assert.match(source,/font-size:76px/);assert.match(source,/font-size:42px/);
  assert.match(source,/LOCAL BUILD · saved screenshot, not live/);assert.match(source,/github\.com\/eliosaliba166-bit\/ugly-sweater-ci/);
  assert.match(checker,/pct<6/);assert.match(checker,/r_frame_rate=30/);
  const study = JSON.parse(await readFile('evidence/study/results.json', 'utf8'));
  assert.equal(study.recorded, true);
  assert.equal(study.live, false);
  assert.ok(study.repos.length > 0, 'dated public-repository study should stay included as recorded evidence');
  assert.ok(study.limits.includes('No maintainer validation.'));
  await access('.github/workflows/test.yml');
});

test('report route, JSON, HTML, and generated frame text are clean UTF-8',async()=>{
  const mock=await startMock(),probe=createServer();await new Promise(ok=>probe.listen(0,'127.0.0.1',ok));const port=probe.address().port;await new Promise(ok=>probe.close(ok));
  const dir=await mkdtemp(join(tmpdir(),'wave64m-')),child=spawn(process.execPath,['server.mjs'],{stdio:'ignore',env:{...process.env,PORT:String(port),GATEWAY_BASE:mock.base,GITHUB_CONNECTION_ID:'fixture',SWEATER_REPO:'demo/sweater',SWEATER_DATA_DIR:dir}});
  try{let ready=false;for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/api/report.md`)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,30))}assert.ok(ready);const bodies=await Promise.all(['/api/report.md','/api/state.json','/'].map(async p=>await(await fetch(`http://127.0.0.1:${port}${p}`)).text()));bodies.push(await readFile('evidence/video-dom.json','utf8'));const bad=[String.fromCodePoint(0x00c3,0x201a,0x00c2,0x00b7),'ÃƒÆ’','ï¿½'];for(const b of bodies)for(const marker of bad)assert.ok(!b.includes(marker),`mojibake ${marker}`)}finally{child.kill();await new Promise(r=>child.exitCode!==null?r():child.once('exit',r));await new Promise(r=>mock.server.close(r));await rm(dir,{recursive:true,force:true})}
});
