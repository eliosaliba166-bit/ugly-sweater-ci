// SPDX-License-Identifier: MIT
import { GatewayError } from './gateway.mjs';

export const REPO_NAME_PATTERN = /^[A-Za-z0-9_.-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/;
const cache = new Map();

export function validRepoName(name) { return typeof name === 'string' && REPO_NAME_PATTERN.test(name) && name.split('/').every(part=>part!=='.'&&part!=='..'); }

export async function lookupPublicRepo(name, { base=process.env.GATEWAY_BASE||'http://sprite.internal/v1/gateway', publicBase=process.env.SWEATER_PUBLIC_API_BASE||'https://api.github.com', mode=process.env.SWEATER_MODE||'connector', connection=process.env.GITHUB_CONNECTION_ID||'demo', fetcher=fetch, now=Date.now, sleep=ms=>new Promise(r=>setTimeout(r,ms)), maxCalls=12, study=false }={}) {
  if (!validRepoName(name)) throw new GatewayError('Enter a public repository as owner/name.', 400);
  const publicMode=mode==='public',key = `${publicMode?publicBase:`${base}:${connection}`}:${name}`, cached = cache.get(key), at = now();
  if (cached && at-cached.at < 600000) return structuredClone(cached.data);
  let calls=0; const paths=[];
  const get=async path=>{
    if (!/^repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/actions\/runs(?:\/\d+\/jobs)?|\/commits\/[a-f\d]{7,64}\/check-runs)?(?:\?per_page=100(?:&page=\d+)?)?$/.test(path) && !/^repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(path)) {const error=new GatewayError('Blocked gateway path.',400);error.callsMade=calls;throw error;}
    let response;
    try { for(let attempt=0;attempt<2;attempt++){if(++calls>Math.min(12,maxCalls)){const error=new GatewayError('Lookup call limit reached.',429);error.callsMade=calls-1;throw error;}paths.push(path);response=await fetcher(publicMode?`${publicBase}/${path}`:`${base}/github/${connection}/${path}`,{method:'GET',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(2500)});if(response.status!==429||attempt===1)break;const wait=Number(response.headers?.get?.('retry-after')||1);await sleep(Math.min(5000,Math.max(100,wait*1000)));} }
    catch (error) { if(error instanceof GatewayError){if(error.callsMade===undefined)error.callsMade=calls;throw error;} const unavailable=new GatewayError(`Repository lookup timed out or gateway is unavailable: ${error.message}`,504);unavailable.callsMade=calls;throw unavailable; }
    if (!response.ok) {const error=publicMode&&(response.status===403||response.status===429)?new GatewayError('GitHub public API rate limit reached (60 requests per hour per IP); try again later.',429):new GatewayError(`Repository lookup returned status ${response.status}.`,response.status);error.callsMade=calls;throw error;}
    try { const data=await response.json(); const link=response.headers?.get?.('link')||''; const next=link.match(/<([^>]+)>;\s*rel="next"/); if(next){const url=new URL(next[1]);const page=url.searchParams.get('page');if(page)data.__nextPage=page;} return data; } catch (error) { const malformed=new GatewayError('Repository lookup returned malformed data.',502);malformed.callsMade=calls;throw malformed; }
  };
  // The metadata request is deliberately the first gateway call. Nothing else runs unless
  // GitHub explicitly says that this repository is public and active.
  const metadata=await get(`repos/${name}`);
  if (!metadata || metadata.private !== false) throw new GatewayError('That repository is private or its visibility could not be confirmed.',404);
  if (metadata.archived === true) throw new GatewayError('That public repository is archived and has no current CI season.',404);
  if (metadata.archived !== false) throw new GatewayError('Repository status could not be confirmed.',404);
  let runDoc;try{runDoc=await get(`repos/${name}/actions/runs?per_page=100`)}catch(error){if(error.status===404)runDoc={workflow_runs:[]};else throw error}const runs=(runDoc.workflow_runs||[]).filter(x=>x.status==='completed').slice(0,study?8:5);
  const jobs=[];let paginationCalls=0;
  for (const run of runs.slice(0,study?8:3)) {
    if (!Number.isSafeInteger(Number(run.id)) || Number(run.id)<=0) continue;
    let doc=await get(`repos/${name}/actions/runs/${Number(run.id)}/jobs?per_page=100`),pages=0;
    jobs.push(...(Array.isArray(doc.jobs)?doc.jobs.slice(0,100):[]).map(job=>({...job,head_sha:job.head_sha||run.head_sha,run_id:run.id,run_url:run.html_url,run_attempt:job.run_attempt||run.run_attempt||1})));
    while(study&&doc.__nextPage&&pages<2&&paginationCalls<2&&calls<Math.min(12,maxCalls)){doc=await get(`repos/${name}/actions/runs/${Number(run.id)}/jobs?per_page=100&page=${doc.__nextPage}`);jobs.push(...(Array.isArray(doc.jobs)?doc.jobs.slice(0,100):[]).map(job=>({...job,head_sha:job.head_sha||run.head_sha,run_id:run.id,run_url:run.html_url,run_attempt:job.run_attempt||run.run_attempt||1})));pages++;paginationCalls++;}
  }
  // If the Actions endpoint is empty, the public check-runs endpoint provides a useful fallback.
  if (!jobs.length) for (const sha of [...new Set(runs.map(x=>x.head_sha).filter(x=>/^[a-f\d]{7,64}$/i.test(x||'')))].slice(0,1)) {
    const doc=await get(`repos/${name}/commits/${sha}/check-runs?per_page=100`);
    jobs.push(...(Array.isArray(doc.check_runs)?doc.check_runs.slice(0,100):[]).map(x=>({...x,head_sha:sha})));
  }
  const grouped=new Map();
  for(const job of jobs){const id=JSON.stringify([String(job.name||'unnamed'),String(job.head_sha||'')]),rows=grouped.get(id)||[];rows.push(job);grouped.set(id,rows)}
  const flaky=[];
  for(const [id, rows] of grouped){if(rows.some(x=>x.conclusion==='failure')&&rows.some(x=>x.conclusion==='success')){const [job,sha]=JSON.parse(id);flaky.push({name:String(job).slice(0,180),sha:String(sha).slice(0,80),runIds:rows.filter(x=>x.conclusion==='failure'||x.conclusion==='success').map(x=>({id:x.run_id,attempt:x.run_attempt||1,conclusion:x.conclusion,url:String(x.run_url||'').slice(0,300)}))})}}
  const flakyKeys=new Set(flaky.map(x=>JSON.stringify([x.name,x.sha])));
  const failures=jobs.filter(x=>x.conclusion==='failure'&&!flakyKeys.has(JSON.stringify([String(x.name||'unnamed').slice(0,180),String(x.head_sha||'').slice(0,80)]))).map(x=>({name:String(x.name||'unnamed job').slice(0,180),detail:String(x.name||'unnamed job').slice(0,300),sha:String(x.head_sha||'').slice(0,80),conclusion:String(x.conclusion||'failure').slice(0,40),runId:x.run_id,runAttempt:x.run_attempt||1,runUrl:String(x.run_url||'').slice(0,300)}));
  const skipped=jobs.filter(x=>['skipped','cancelled','neutral'].includes(x.conclusion)).map(x=>({name:String(x.name||'unnamed job').slice(0,180),sha:String(x.head_sha||'').slice(0,80),conclusion:String(x.conclusion).slice(0,40),runId:x.run_id,runUrl:String(x.run_url||'').slice(0,300)}));
  const topFailing=[...new Map(failures.map(x=>[x.name,x])).values()].slice(0,5);
  const result={repo:name,metadata:{full_name:String(metadata.full_name||name).slice(0,140),archived:false},runs:runs.map(x=>({id:Number.isSafeInteger(Number(x.id))?Number(x.id):null,name:String(x.name||x.display_title||'Workflow').slice(0,180),status:String(x.status||'').slice(0,40),conclusion:String(x.conclusion||'').slice(0,40),head_sha:String(x.head_sha||'').slice(0,80),url:String(x.html_url||'').slice(0,300)})),jobs:jobs.length,failures,flaky,skipped,topFailing,calls:paths,green:runs.length>0&&runs.every(x=>x.conclusion==='success')&&!failures.length&&!flaky.length&&!skipped.length};
  cache.set(key,{at,data:result}); return structuredClone(result);
}

export function clearRepoLookupCache(){cache.clear()}
