// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {startMock} from '../mock-gateway.mjs';
import {fetchRepo} from '../src/gateway.mjs';
import {makeSweater} from '../src/sweater.mjs';

test('default recorded responses preserve run-one jobs and normalize the sweater outcomes',async()=>{
  const mock=await startMock();
  try{
    const data=await fetchRepo({base:mock.base,ttl:0});
    const first=data.runs.find(run=>run.id===52330147329);
    assert.ok(first);
    assert.deepEqual(first.jobs,[
      {name:'always-red',conclusion:'failure'},
      {name:'always-green',conclusion:'success'},
      {name:'sometimes-red',conclusion:'failure'},
      {name:'never-runs',conclusion:'skipped'},
    ]);
    assert.equal(first.jobs.filter(job=>job.conclusion==='failure').length,2);
    assert.equal(first.jobs.filter(job=>job.conclusion==='skipped').length,1);
    assert.equal(first.jobs.filter(job=>job.conclusion==='success').length,1);
    assert.deepEqual(data.flaky.map(item=>item.name),['sometimes-red']);
    assert.deepEqual(data.failures.map(item=>item.name),['always-red']);
    assert.deepEqual(data.skipped.map(item=>item.name),['never-runs']);
    assert.ok(data.calls.some(path=>path.includes('/actions/runs/52330147329/jobs')));
    const svg=makeSweater(data);
    assert.match(svg,/>always-red</);
    assert.match(svg,/>sometimes-red</);
    assert.match(svg,/<title>never-runs<\/title>/);
  }finally{await new Promise(resolve=>mock.server.close(resolve))}
});

test('compact recorded source label replaces old demo-fixture wording in public materials',async()=>{
  const page=await readFile('public/index.html','utf8');
  assert.match(page,/Recorded GitHub data \(not live\)/);
  assert.doesNotMatch(page,/demo fixture/i);
  const readme=await readFile('README.md','utf8');
  assert.match(readme,/recorded fixture data/i);
  assert.match(readme,/fixture data/i);
  assert.doesNotMatch(await readFile('SUBMISSION.md','utf8'),/demo fixture/i);
});

test('served default page labels the recorded repository as not live',async()=>{
  const mock=await startMock(),portServer=createServer(),dir=await mkdtemp(path.join(os.tmpdir(),'sweater-19m-'));
  await new Promise(resolve=>portServer.listen(0,'127.0.0.1',resolve));const port=portServer.address().port;await new Promise(resolve=>portServer.close(resolve));
  const app=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),stdio:'ignore',env:{...process.env,PORT:String(port),GATEWAY_BASE:`${mock.base}/v1/gateway`,GITHUB_CONNECTION_ID:'recorded-test',SWEATER_REPO:'eliosaliba166-bit/sweater-test-lab',SWEATER_DATA_DIR:path.join(dir,'data'),SWEATER_EVERY_MIN:'999'}});
  try{let page='';for(let i=0;i<100;i++){try{const response=await fetch(`http://127.0.0.1:${port}/`);if(response.ok){page=await response.text();if(page.includes('Last checked:'))break}}catch{}await new Promise(resolve=>setTimeout(resolve,50))}assert.match(page,/Recorded GitHub data \(not live\)/);assert.doesNotMatch(page,/demo fixture/i)}
  finally{app.kill();await new Promise(resolve=>mock.server.close(resolve));await rm(dir,{recursive:true,force:true})}
});

test('current phone and desktop first-view screenshots have matching viewport evidence',async()=>{
  for(const [name,width,height] of [['00-first-view-390',390,844],['01-first-view-1280x720',1280,720],['01-first-view',1280,900]]){
    const png=await readFile(`evidence/tour/${name}.png`);
    assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.equal(png.readUInt32BE(16),width);assert.equal(png.readUInt32BE(20),height);
    const metrics=JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`,'utf8'));
    assert.equal(metrics.width,width);assert.equal(metrics.height,height);assert.ok(metrics.documentWidth<=width);
    assert.ok(metrics.bodyFont>=16);assert.ok(metrics.sweaterVisible&&metrics.knitVisible&&metrics.sourceVisible&&metrics.roastVisible);
    assert.match(await readFile(`evidence/tour/${name}.caption.txt`,'utf8'),/fixture|local|recorded/i);
  }
});

