// SPDX-License-Identifier: MIT
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startMock} from '../mock-gateway.mjs';
const mock=await startMock(),probe=createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));const dir=await mkdtemp(join(tmpdir(),'sweater-load-'));
const child=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),stdio:'ignore',env:{...process.env,PORT:String(port),GATEWAY_BASE:mock.base,GITHUB_CONNECTION_ID:'fixture',SWEATER_REPO:'demo/sweater',SWEATER_DATA_DIR:dir}});
const sample=()=>{const cmd=String.raw`$p=Get-Process -Id ${child.pid}; "$([math]::Round($p.WorkingSet64/1MB,2)) $([math]::Round($p.CPU,3))"`;const out=spawnSync('powershell.exe',['-NoProfile','-Command',cmd],{encoding:'utf8'}).stdout.trim().split(/\s+/).map(Number);return {rssMiB:out[0],cpuSeconds:out[1]}};
try{let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(`http://127.0.0.1:${port}/api/health`)).ok}catch{}if(!ready)await new Promise(r=>setTimeout(r,50))}if(!ready)throw Error('server failed to start');const before=sample(),start=performance.now();let completed=0;for(let offset=0;offset<1000;offset+=20){const responses=await Promise.all(Array.from({length:Math.min(20,1000-offset)},()=>fetch(`http://127.0.0.1:${port}/api/v1/health`)));for(const response of responses){if(!response.ok)throw Error('health request failed');await response.arrayBuffer();completed++}}const elapsed=performance.now()-start,after=sample();console.log(JSON.stringify({label:'local Windows fixture load; not Sprite measurement',requests:completed,elapsedMs:+elapsed.toFixed(1),requestsPerSecond:+(completed/(elapsed/1000)).toFixed(1),rssMiB:after.rssMiB,cpuSecondsDelta:+(after.cpuSeconds-before.cpuSeconds).toFixed(3)}))}finally{child.kill();await new Promise(resolve=>child.once('exit',resolve));await new Promise(resolve=>mock.server.close(resolve));await rm(dir,{recursive:true,force:true})}
