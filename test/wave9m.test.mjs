// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgent} from '../src/agent.mjs';

test('agent re-knits when flaky or skipped checks change and caps retained gateway data',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sweater-wave9-'));
  let data={commit:'many',green:false,runs:Array.from({length:140},(_,i)=>({name:`job-${i}`,status:'completed'})),calls:Array.from({length:130},(_,i)=>`repos/demo/repo/path-${i}`),failures:[],flaky:[],skipped:[]};
  const agent=createAgent({dir,fetcher:async()=>data,logger:{log(){}}});
  try {
    assert.equal(await agent.poll(),true);
    assert.equal(agent.get().data.runs.length,100);
    assert.equal(agent.get().data.calls.length,100);
    data={...data,flaky:[{name:'test flicker',sha:'abc'}]};
    assert.equal(await agent.poll(),true);
    const sweaterWithFlaky=agent.get().sweater;
    data={...data,skipped:[{name:'not run',sha:'abc'}]};
    assert.equal(await agent.poll(),true);
    assert.notEqual(agent.get().sweater,sweaterWithFlaky);
    data={...data,failures:Array.from({length:250},(_,i)=>({name:`failure-${i}`.repeat(80),detail:'z'.repeat(1000)}))};
    assert.equal(await agent.poll(),true);
    assert.equal(agent.get().data.failures.length,200);
    assert.ok(agent.get().data.failures.every(x=>x.name.length<=180&&x.detail.length<=500));
    assert.equal(agent.get().history.length,4);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('wave 9M proof surfaces the wow sequence, all three copy actions, and reduced motion',async()=>{
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
  assert.equal((html.match(/class="copy-snippet"/g)||[]).length,3);
  assert.match(html,/navigator\.clipboard\.writeText/);
  for(const label of ['Copy badge','Copy embed','Copy report link']) assert.ok(html.includes(label),`missing ${label}`);
  for(const payload of ['badge.svg','&lt;iframe','/api/report.md']) assert.ok(html.includes(payload),`missing copy payload ${payload}`);
  assert.match(html,/prefers-reduced-motion:reduce/);
  for(const name of ['02-knit-before','02-knit-unravel','02-knit-now']) {
    const png=await readFile(new URL(`../evidence/tour/${name}.png`,import.meta.url));
    assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.ok(png.length>1000);
  }
  const before=await readFile(new URL('../evidence/tour/02-knit-before.png',import.meta.url));
  const unravel=await readFile(new URL('../evidence/tour/02-knit-unravel.png',import.meta.url));
  const settled=await readFile(new URL('../evidence/tour/02-knit-now.png',import.meta.url));
  assert.notDeepEqual(unravel,before,'the middle screenshot must capture a changed frame');
  assert.notDeepEqual(unravel,settled,'the final screenshot must follow the changed frame');
});

test('loading older oversized state applies the same snapshot, history, and log caps',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sweater-wave9-load-'));
  const old={data:{commit:'old',runs:Array.from({length:150},(_,i)=>({name:`old-${i}`,status:'completed'})),calls:Array(120).fill('repos/x/y/actions/runs'),failures:[],flaky:[],skipped:[]},history:Array(20).fill({green:false}),log:Array(140).fill({message:'old'})};
  try {
    const {writeFile}=await import('node:fs/promises');
    await writeFile(join(dir,'state.json'),JSON.stringify(old));
    const agent=createAgent({dir,logger:{log(){}}});
    await agent.load();
    assert.equal(agent.get().data.runs.length,100);
    assert.equal(agent.get().data.calls.length,100);
    assert.equal(agent.get().history.length,12);
    assert.equal(agent.get().log.length,100);
  } finally {await rm(dir,{recursive:true,force:true});}
});
