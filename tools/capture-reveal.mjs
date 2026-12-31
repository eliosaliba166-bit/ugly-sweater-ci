// SPDX-License-Identifier: MIT
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { startMock } from '../mock-gateway.mjs';

const edge=process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',mock=await startMock(),probe=createServer();
await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const temp=await mkdtemp(join(tmpdir(),'sweater-reveal-')),app=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),stdio:'ignore',env:{...process.env,PORT:String(port),GATEWAY_BASE:mock.base,GITHUB_CONNECTION_ID:'reveal-capture',SWEATER_REPO:'demo/sweater',SWEATER_DATA_DIR:join(temp,'data')}});
try{for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/api/health`)).ok)break}catch{}await new Promise(r=>setTimeout(r,40));if(i===99)throw Error('local app did not start')}
 const {frames}=await(await fetch(`http://127.0.0.1:${port}/api/timeline`)).json(),items=frames.slice(0,4);if(items.length!==4)throw Error(`expected four patch frames, received ${items.length}`);
 const cards=items.map((frame,i)=>`<figure><img alt="${frame.patch}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(frame.sweater)}"><figcaption>${i+1}. ${frame.patch}</figcaption></figure>`).join(''),html=join(temp,'strip.html'),out=resolve('evidence/wave51m/reveal-strip.png');await mkdir('evidence/wave51m',{recursive:true});
 await writeFile(html,`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:18px;background:#fff8d9;font:700 22px Arial;color:#171717}h1{margin:0 0 14px;font-size:30px}.row{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}figure{margin:0;padding:10px;background:white;border:4px dashed #b11d25;text-align:center}img{width:100%;height:auto}figcaption{padding:8px 0 2px}</style><h1>Ugly Sweater CI · patch-by-patch fixture reveal</h1><main class="row">${cards}</main>`);
 const shot=await spawnSyncSafe(edge,['--headless','--disable-gpu','--no-sandbox','--hide-scrollbars','--virtual-time-budget=1000','--window-size=1600,570',`--screenshot=${out}`,pathToFileURL(resolve(html)).href]);if(shot!==0)throw Error('Edge screenshot capture failed');console.log(`captured four ordered patch frames: ${out}`);
}finally{app.kill();await new Promise(r=>app.exitCode!==null?r():app.once('exit',r));await new Promise(r=>mock.server.close(r));await rm(temp,{recursive:true,force:true})}
function spawnSyncSafe(command,args){const child=spawn(command,args,{stdio:'ignore'});return new Promise(resolveCode=>child.on('close',resolveCode))}
