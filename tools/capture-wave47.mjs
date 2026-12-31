// SPDX-License-Identifier: MIT
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {startMock} from '../mock-gateway.mjs';

const edge=process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function port(){const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const n=server.address().port;await new Promise(resolve=>server.close(resolve));return n}
function child(command,args,options){const p=spawn(command,args,options);p.on('error',error=>console.error(error.message));return p}
const mock=await startMock(),folder=await mkdtemp(join(tmpdir(),'wave47-capture-')),appPort=await port(),debugPort=await port(),dataDir=join(folder,'data');
const app=child(process.execPath,['server.mjs'],{cwd:process.cwd(),stdio:'ignore',env:{...process.env,PORT:String(appPort),GATEWAY_BASE:mock.base,GITHUB_CONNECTION_ID:'wave47-capture',SWEATER_REPO:'demo/sweater',SWEATER_DATA_DIR:dataDir,REPO_LOOKUP_DELAY_MS:'1400'}});
const browser=child(edge,['--headless','--disable-gpu','--no-sandbox','--no-first-run',`--remote-debugging-port=${debugPort}`,`--user-data-dir=${join(folder,'edge')}`,'about:blank'],{stdio:'ignore'});let ws;
try{
  for(let i=0;i<120;i++){try{if((await fetch(`http://127.0.0.1:${appPort}/api/health`)).ok)break}catch{}await wait(50);if(i===119)throw Error('app did not start')}
  let version;for(let i=0;i<120;i++){try{version=await(await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();break}catch{}await wait(50)}if(!version)throw Error('Edge did not start');
  const target=await(await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`,{method:'PUT'})).json();ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});let id=0;const pending=new Map();ws.onmessage=event=>{const m=JSON.parse(event.data);if(m.id&&pending.has(m.id)){const item=pending.get(m.id);pending.delete(m.id);m.error?item.reject(Error(m.error.message)):item.resolve(m.result)}};const cdp=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}))});await cdp('Page.enable');await cdp('Runtime.enable');
  const output='evidence/wave47';await mkdir(output,{recursive:true});
  async function capture(name,url,width,height,ready,listenPort=appPort){await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await cdp('Page.navigate',{url:`http://127.0.0.1:${listenPort}${url}`});if(ready==='loading'){await wait(250)}else{for(let i=0;i<160;i++){const value=await cdp('Runtime.evaluate',{expression:`(()=>{const s=document.querySelector('#repo-status')?.textContent||'';return ${JSON.stringify(ready)}==='page'?document.readyState==='complete':${JSON.stringify(ready)}==='result'?!!document.querySelector('.repo-result'):${JSON.stringify(ready)}==='compare'?!!document.querySelector('.repo-compare'):s.toLowerCase().includes(${JSON.stringify(ready)})})()`,returnByValue:true});if(value.result.value)break;await wait(80);if(i===159)throw Error(`${name} UI state did not appear`)}await wait(250)}const metrics=await cdp('Runtime.evaluate',{expression:'({scroll:document.documentElement.scrollWidth,inner:innerWidth,hero:document.querySelector("#sweater")?.getBoundingClientRect().toJSON(),status:document.querySelector("#repo-status")?.textContent||""})',returnByValue:true});if(metrics.result.value.scroll>width)throw Error(`${name} overflows at ${width}: ${JSON.stringify(metrics.result.value)}`);const png=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(join(output,`${name}-${width}.png`),Buffer.from(png.data,'base64'));if(name==='result'||name==='compare'){if(name==='compare'){const check=await cdp('Runtime.evaluate',{expression:'({text:document.querySelector(".repo-compare")?.innerText||"",cards:document.querySelectorAll(".repo-compare .compare-card").length})',returnByValue:true});if(check.result.value.cards!==2||!check.result.value.text.includes('demo/sweater')||!check.result.value.text.includes('demo/other'))throw Error('compare cards missing a repository')}const layout=await cdp('Page.getLayoutMetrics'),h=Math.min(8000,layout.cssContentSize.height),full=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:h,scale:1}});await writeFile(join(output,`${name}-full-${width}.png`),Buffer.from(full.data,'base64'))}return metrics.result.value}
  const cases=[['default','/','page'],['loading','/?repo=demo%2Fsweater','loading'],['result','/?repo=demo%2Fsweater','result'],['error','/?repo=demo%2Fdenied','private'],['compare','/?repo=demo%2Fsweater&vs=demo%2Fother','compare'],['rate-limited','/?repo=demo%2Frate','breather']];
  // Build the rate-limit state independently, with a zero request allowance.
  for(const [name,url,ready] of cases){
    if(name==='rate-limited'){
      const ratePort=await port(),rateData=join(folder,'rate-data'),limited=child(process.execPath,['server.mjs'],{cwd:process.cwd(),stdio:'ignore',env:{...process.env,PORT:String(ratePort),GATEWAY_BASE:mock.base,GITHUB_CONNECTION_ID:'wave47-rate',SWEATER_REPO:'demo/sweater',SWEATER_DATA_DIR:rateData,REPO_LOOKUPS_PER_IP:'0'}});
      try{for(let i=0;i<120;i++){try{if((await fetch(`http://127.0.0.1:${ratePort}/api/health`)).ok)break}catch{}await wait(50)}for(const width of [390,1366])await capture(name,`/?repo=demo%2Frate`,width,width===390?844:900,'breather',ratePort)}finally{limited.kill();await new Promise(resolve=>limited.exitCode!==null?resolve():limited.once('exit',resolve))}continue;
    }
    for(const width of [390,1366])await capture(name,url,width,width===390?844:900,ready);
  }
  console.log('captured default, loading, result, error, rate-limit and compare at 390/1366; overflow checks passed');
}finally{ws?.close();browser.kill();app.kill();await new Promise(resolve=>setTimeout(resolve,200));await new Promise(resolve=>mock.server.close(resolve));await rm(folder,{recursive:true,force:true})}
