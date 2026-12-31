// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { startMock } from '../mock-gateway.mjs';

test('measure-live measures a local stub and writes tidy bounded evidence',async()=>{
 const counts=new Map(),stub=createServer((req,res)=>{const key=new URL(req.url,'http://stub').pathname;counts.set(key,(counts.get(key)||0)+1);const body=key.endsWith('.svg')?'<svg/>':JSON.stringify({ok:true});res.writeHead(200,{'content-type':key.endsWith('.svg')?'image/svg+xml':'application/json','content-length':Buffer.byteLength(body)});res.end(body)});
 await new Promise(resolve=>stub.listen(0,'127.0.0.1',resolve));const dir=await mkdtemp(join(tmpdir(),'measure-live-')),output=join(dir,'measure.md');
 try{const child=spawn(process.execPath,['tools/measure-live.mjs',`http://127.0.0.1:${stub.address().port}`,'--requests=2','--idle-ms=1','--repo=demo/sweater'],{cwd:process.cwd(),stdio:['ignore','pipe','pipe'],env:{...process.env,MEASURE_OUTPUT:output}});let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);const code=await new Promise(resolve=>child.on('close',resolve));assert.equal(code,0,stderr);assert.match(stdout,/Endpoint/);const report=await readFile(output,'utf8');assert.match(report,/Cold-wake root request/);assert.equal(counts.get('/'),2);assert.equal(counts.get('/api/v1/health'),2);assert.equal(counts.get('/api/v1/sweater.svg'),2);assert.equal(counts.get('/api/v1/repo'),2);assert.match(report,/\| \/ \| 2 \| 200 \|/);assert.match(report,/\| repo lookup \| 2 \| 200 \|/)}finally{await new Promise(resolve=>stub.close(resolve));await rm(dir,{recursive:true,force:true})}
});

test('measure-live also works against the local application and mock gateway',async()=>{
 const mock=await startMock(),probe=createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const dir=await mkdtemp(join(tmpdir(),'measure-app-')),output=join(dir,'measure.md'),app=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),stdio:'ignore',env:{...process.env,PORT:String(port),GATEWAY_BASE:mock.base,GITHUB_CONNECTION_ID:'measure-test',SWEATER_REPO:'demo/sweater',SWEATER_DATA_DIR:join(dir,'data')}});
 try{for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/api/v1/health`)).ok)break}catch{}await new Promise(r=>setTimeout(r,40));if(i===99)throw Error('local app did not start')};const child=spawn(process.execPath,['tools/measure-live.mjs',`http://127.0.0.1:${port}`,'--requests=2','--idle-ms=0','--repo=demo/sweater'],{cwd:process.cwd(),stdio:['ignore','pipe','pipe'],env:{...process.env,MEASURE_OUTPUT:output}});let stderr='';child.stderr.on('data',b=>stderr+=b);const code=await new Promise(resolve=>child.on('close',resolve));assert.equal(code,0,stderr);assert.match(await readFile(output,'utf8'),/repo lookup \| 2 \| 200/)}finally{app.kill();await new Promise(resolve=>app.exitCode!==null?resolve():app.once('exit',resolve));await new Promise(resolve=>mock.server.close(resolve));await rm(dir,{recursive:true,force:true})}
});
