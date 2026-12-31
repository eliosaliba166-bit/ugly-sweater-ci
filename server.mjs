// SPDX-License-Identifier: MIT
import http from 'node:http';
import crypto from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createAgent} from './src/agent.mjs';
import {activeMode} from './src/gateway.mjs';
import {lookupPublicRepo} from './src/public-repo.mjs';
import {makeSweater} from './src/sweater.mjs';
import {startWatchdog} from './src/resilience.mjs';
import {addHistory} from './src/history.mjs';
import {roastFor} from './src/roasts.mjs';
import {makeReportMarkdown} from './src/report.mjs';
import {badgeSvg} from './src/badge.mjs';
import {configuredRepos,loadWardrobe} from './src/wardrobe.mjs';
import {knitTimeline,timelineFrames} from './src/timeline.mjs';
import {healthScore,sizeForScore} from './src/health.mjs';
import {validRepoName} from './src/public-repo.mjs';
import {createHourlyLookupLimiter} from './src/rate-limit.mjs';
import {makeDecisionLog} from './src/decisions.mjs';
import {shareCard} from './src/card.mjs';
const safeAgentData=repo=>lookupPublicRepo(repo).then(data=>({...data,commit:data.runs[0]?.head_sha||data.jobs?.[0]?.head_sha||'empty',failures:data.failures,flaky:data.flaky,skipped:data.skipped,optionalMissing:0,green:data.green}));
const started=Date.now(),dataDir=process.env.SWEATER_DATA_DIR||'data',agent=createAgent({dir:dataDir,fetcher:()=>safeAgentData(process.env.SWEATER_REPO||'eliosaliba166-bit/sweater-test-lab'),logger:{log:line=>process.stdout.write(line+'\n')}});
const envLimit=(key,fallback)=>{const n=Number(process.env[key]);return Number.isInteger(n)&&n>=0?n:fallback},allowLookup=createHourlyLookupLimiter({perIp:envLimit('REPO_LOOKUPS_PER_IP',20),total:envLimit('REPO_LOOKUPS_GLOBAL',200)}),allowRepoLookup=req=>allowLookup((req.socket.remoteAddress||'unknown').replace(/^::ffff:/,''));
const shareOrigin=req=>{const forwarded=String(req.headers['x-forwarded-proto']||'').split(',')[0].trim(),protocol=forwarded==='https'?'https':'http',base=process.env.PUBLIC_BASE_URL||`${protocol}://${req.headers.host||'localhost'}`;try{return new URL(base).origin}catch{return 'http://localhost'}};
const repos=configuredRepos();let wardrobeCache={at:0,items:[]};
await agent.load();await agent.poll();process.stdout.write(`gateway: ${agent.get().gatewayState}\n`);
const interval=Math.max(1,Number(process.env.SWEATER_EVERY_MIN||30))*60000;
startWatchdog(async()=>{await new Promise(resolve=>setTimeout(resolve,interval));await agent.poll()},{delay:1000,onError:e=>process.stdout.write(JSON.stringify({level:'error',event:'agent_watchdog_restart',error:String(e.message)})+'\n')});
const server=http.createServer(async(req,res)=>{const requestId=req.headers['x-request-id']?.match(/^[\w-]{1,80}$/)?.[0]||crypto.randomUUID();const originalPath=new URL(req.url,'http://local').pathname;const path=originalPath.startsWith('/api/v1/')?'/api/'+originalPath.slice('/api/v1/'.length):originalPath;const send=(status,type,body,headers={})=>{const contentType=/^(?:text\/|application\/(?:json|javascript|xml)|image\/svg\+xml)/i.test(type)&&!/charset=/i.test(type)?type+"; charset=utf-8":type;res.writeHead(status,{'content-type':contentType,'cache-control':'no-store',...headers,'x-request-id':requestId});res.end(body);process.stdout.write(JSON.stringify({level:'info',event:'http_request',requestId,method:req.method,path:originalPath,status})+'\n')};try{
  if(path==='/api/version')return send(200,'application/json',JSON.stringify({version:'2.1.0',apiVersion:1}));
  if(path==='/api/repo'&&req.method==='GET'){
    const url=new URL(req.url,'http://local'),name=url.searchParams.get('name')||'';
    if(!validRepoName(name))return send(400,'application/json',JSON.stringify({error:'Enter a repository as owner/name using letters, numbers, dot, underscore, or hyphen.'}));
    if(!allowRepoLookup(req))return send(429,'application/json',JSON.stringify({error:'The sweater rack is taking a breather. Try this public repo again in a little while.'}));
    try {const delay=Math.min(10000,Math.max(0,Number(process.env.REPO_LOOKUP_DELAY_MS)||0));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));const data=await lookupPublicRepo(name);data.decisions=makeDecisionLog(data);const score=data.runs.length?healthScore({failing:data.failures.length,flaky:data.flaky.length,skipped:data.skipped.length}):null,size=score===null?{tag:'unmeasured'}:sizeForScore(score);data.health=score;data.size=size.tag;data.sweater=makeSweater(data);data.badge=badgeSvg(score);data.report=makeReportMarkdown({data,repo:name,source:'public repository through read-only Sprites gateway'});data.dataSource=/localhost|127\.0\.0\.1/.test(process.env.GATEWAY_BASE||'')?'sample data: local mock gateway':'GitHub Actions via read-only gateway';data.suggested={failure:'Open the linked run, inspect the first failed step, then rerun after fixing it.',flaky:'Compare both linked attempts and isolate order or timing dependence.',skipped:'Confirm the skip is intentional and still has a clear owner.'};return send(200,'application/json',JSON.stringify(data));}
    catch(error){const status=error.status===403?404:error.status===404?404:error.status===429?429:error.status>=500?502:400;return send(status,'application/json',JSON.stringify({error:status===404?'That repository is private, missing, archived, or its public status could not be confirmed.':status===429?'The public repo lookup limit was reached. Please try again later.':'Could not read this public repository: '+error.message}));}
  }
  if((path==='/api/repo/sweater.svg'||path==='/api/repo/badge.svg')&&req.method==='GET'){
    const name=new URL(req.url,'http://local').searchParams.get('name')||'';if(!validRepoName(name))return send(400,'text/plain','invalid repo name');if(!allowRepoLookup(req))return send(429,'text/plain','repo lookup limit reached');
    try{const data=await lookupPublicRepo(name);data.decisions=makeDecisionLog(data);const score=data.runs.length?healthScore({failing:data.failures.length,flaky:data.flaky.length,skipped:data.skipped.length}):null;data.size=score===null?'unmeasured':sizeForScore(score).tag;return send(200,'image/svg+xml; charset=utf-8',path.endsWith('badge.svg')?badgeSvg(score):makeSweater(data))}catch(error){return send(error.status===429?429:404,'text/plain','public repository unavailable')}
  }
  if(path==='/api/health'){const s=agent.get();return send(200,'application/json',JSON.stringify({ok:true,mode:activeMode(),uptime:Math.floor((Date.now()-started)/1000),lastFetchTime:s.lastFetchAt,lastLatencyMs:s.lastLatencyMs??null,lastError:s.lastError||null,gatewayState:s.gatewayState}))}
  if(path==='/repo-search.js'||path==='/repo-search.css'||path==='/tokens.css'||path==='/wave51.css')return send(200,path.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8',await readFile(new URL('./public'+path,import.meta.url),'utf8'));
  if(path==='/study')return send(200,'text/html; charset=utf-8',await readFile(new URL('./public/study.html',import.meta.url),'utf8'));
  if(path==='/api/study'){try{return send(200,'application/json',await readFile(process.env.SWEATER_STUDY_RESULTS||new URL('./evidence/study/results.json',import.meta.url),'utf8'))}catch{return send(200,'application/json','{"recorded":false,"repos":[]}')}}
  if(path==='/api/timeline'){const data=agent.get().data||{};return send(200,'application/json',JSON.stringify({runs:knitTimeline(data),frames:timelineFrames(data)}))}
  if(path==='/api/decisions.json'||path==='/api/decisions.md'){
    const s=agent.get(),items=s.data?.decisions||makeDecisionLog(s.data||{});
    if(path.endsWith('.json'))return send(200,'application/json',JSON.stringify({repo:process.env.SWEATER_REPO||'not configured',ai:'Deterministic rules; no model.',decisions:items}));
    return send(200,'text/markdown',`# What the agent decided and why\n\nAI? Deterministic rules; no model.\n\n${items.map(x=>`- **${x.name}** — ${x.rule}: ${x.reason} Evidence: ${x.evidence}`).join('\n')}`);
  }
  if(path==='/api/repos'){if(Date.now()-wardrobeCache.at>10000){wardrobeCache.items=await loadWardrobe(repos,async repo=>{const data=await safeAgentData(repo);const score=data.runs.length?healthScore({failing:data.failures.length,flaky:data.flaky.length,skipped:data.skipped.length}):null;data.health=score;data.size=score===null?'unmeasured':sizeForScore(score).tag;return {data,sweater:makeSweater(data)}});wardrobeCache.at=Date.now()}const dataSource=(process.env.SWEATER_REPO||'eliosaliba166-bit/sweater-test-lab')==='eliosaliba166-bit/sweater-test-lab'&&/localhost|127\.0\.0\.1/.test(process.env.GATEWAY_BASE||'')?'recorded real repo':/localhost|127\.0\.0\.1/.test(process.env.GATEWAY_BASE||'')?'sample data: local synthetic responses':'GitHub Actions via Fly connector';return send(200,'application/json',JSON.stringify(wardrobeCache.items.map(item=>({...item,dataSource}))))}
  if(path==='/api/state.json'){const base=process.env.GATEWAY_BASE||'',mode=activeMode(),dataSource=mode==='public'?'GitHub REST API (public, no token)':(process.env.SWEATER_REPO||'eliosaliba166-bit/sweater-test-lab')==='eliosaliba166-bit/sweater-test-lab'&&/localhost|127\.0\.0\.1/.test(base)?'recorded real repo':/localhost|127\.0.0.1/.test(base)?'sample data: local synthetic responses':'GitHub Actions via Fly connector';return send(200,'application/json',JSON.stringify({...agent.get(),mode,repo:process.env.SWEATER_REPO||'eliosaliba166-bit/sweater-test-lab',dataSource}))}
  if(path==='/badge.svg'){const score=agent.get().data?.health??null;return send(200,'image/svg+xml; charset=utf-8',badgeSvg(score),{'cache-control':'public, max-age=60','access-control-allow-origin':'*'})}
  if(path==='/embed'){const repo=new URL(req.url,'http://local').searchParams.get('repo'),target=validRepoName(repo)?'?name='+encodeURIComponent(repo):'';return send(200,'text/html; charset=utf-8',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ugly Sweater CI card</title><link rel=stylesheet href=/tokens.css><style>body{margin:var(--space-2);background:var(--color-bg);color:var(--color-ink);font:var(--type-base) Arial;text-align:center}img{width:min(100%,300px);height:auto}.badge{width:204px}p{font-weight:bold}</style><p>Ugly Sweater CI${validRepoName(repo)?' | '+repo:''}</p><img class="badge" src="/api/repo/badge.svg${target}" alt="Sweater health badge"><img src="/api/repo/sweater.svg${target}" alt="CI sweater"></html>`)}
  if(path==='/api/report.md'){const source=activeMode()==='public'?'GitHub REST API public mode (no token)':'configured connector/fixture';return send(200,'text/markdown; charset=utf-8',makeReportMarkdown({data:agent.get().data||{},repo:process.env.SWEATER_REPO||'not configured',source}))}
  if(path==='/docs/HEALTH.md')return send(200,'text/markdown; charset=utf-8',await readFile(new URL('./docs/HEALTH.md',import.meta.url),'utf8'));
  if(path==='/docs/ADOPT.md')return send(200,'text/markdown; charset=utf-8',await readFile(new URL('./docs/ADOPT.md',import.meta.url),'utf8'));
  if(path==='/api/knit-log')return send(200,'application/json',JSON.stringify(agent.get().log||[]));
  if(path==='/api/sweater.svg')return send(200,'image/svg+xml; charset=utf-8',agent.get().sweater||makeSweater({}));
  if(path==='/api/card.svg'){
    const repo=new URL(req.url,'http://local').searchParams.get('repo')||'';
    if(!validRepoName(repo))return send(400,'application/json',JSON.stringify({error:'Enter a repository as owner/name.'}));
    if(!allowRepoLookup(req))return send(429,'application/json',JSON.stringify({error:'The public repo lookup limit was reached.'}));
    try{const data=await lookupPublicRepo(repo);data.sweater=makeSweater(data);return send(200,'image/svg+xml',shareCard(data,repo),{'cache-control':'public, max-age=600, s-maxage=600'})}
    catch(error){const status=error.status===429?429:404;return send(status,'application/json',JSON.stringify({error:status===429?'The public repo lookup limit was reached.':'That repository is private, missing, archived, or its public status could not be confirmed.'}))}
  }
  if(path==='/api/history'){let items=[];try{items=JSON.parse(await readFile(`${dataDir}/history/index.json`,'utf8'))}catch{}return send(200,'application/json',JSON.stringify(items))}
  if(path.startsWith('/api/history/')){const id=path.slice('/api/history/'.length).replace(/[^\w-]/g,'');let svg='';try{svg=await readFile(`${dataDir}/history/${id}.svg`,'utf8')}catch{return send(404,'text/plain','not found')}return send(200,'image/svg+xml; charset=utf-8',svg)}
  if(path==='/'){const state=agent.get(),score=state.data?.health??'not measured',size=state.data?.size||'unmeasured',at=state.lastFetchAt?new Date(state.lastFetchAt).toLocaleString('en-US'):'not available',source=activeMode()==='public'?'GitHub REST API (public, no token)':(process.env.SWEATER_REPO||'eliosaliba166-bit/sweater-test-lab')==='eliosaliba166-bit/sweater-test-lab'&&/localhost|127\.0\.0\.1/.test(process.env.GATEWAY_BASE||'')?'recorded from the real repo eliosaliba166-bit/sweater-test-lab, 2026-12-29 (not live)':/localhost|127\.0\.0\.1/.test(process.env.GATEWAY_BASE||'')?'sample data: local synthetic responses':'GitHub Actions via Fly connector',safe=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[char]));let html=await readFile(new URL('./public/index.html',import.meta.url),'utf8');const repo=new URL(req.url,'http://local').searchParams.get('repo');if(repo&&validRepoName(repo)){const card=safe(shareOrigin(req)+'/api/v1/card.svg?repo='+encodeURIComponent(repo));html=html.replace('</title>','</title><meta property="og:image" content="'+card+'"><meta name="twitter:card" content="summary_large_image"><meta property="og:title" content="Ugly Sweater CI · '+safe(repo)+'">')}html=html.replace('id="score">loading','id="score">'+score).replace('Sweater Size: checking','Sweater Size: '+safe(size)).replace(/(<strong class="score-detail">)[^<]*/, '$1'+score).replace('Checking data source...','Data: '+safe(source)).replace('Waiting for the first check refresh.','Last checked: '+safe(at));return send(200,'text/html; charset=utf-8',html)}
  if(path==='/api/knit-now'&&req.method==='POST'){await agent.poll();return send(200,'application/json',JSON.stringify({ok:!agent.get().error,error:agent.get().error}))}
  return send(404,'text/plain','not found');
}catch{send(500,'application/json','{"error":"The sweater unravelled"}')}});
server.listen(Number(process.env.PORT||8080),'0.0.0.0');
let stopping=false;const stop=signal=>{if(stopping)return;stopping=true;process.stdout.write(JSON.stringify({level:'info',event:'shutdown',signal})+'\n');server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),10000).unref()};process.on('SIGTERM',()=>stop('SIGTERM'));process.on('SIGINT',()=>stop('SIGINT'));



