// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lookupPublicRepo, clearRepoLookupCache } from '../src/public-repo.mjs';
import { runStudy, studyPlan } from '../tools/study.mjs';

const response=(body,status=200,headers={})=>({ok:status>=200&&status<300,status,headers:{get:key=>headers[key.toLowerCase()]||null},json:async()=>body});
const dataFor=(repo, options={})=>async url=>{const u=new URL(url),path=u.pathname.replace(/^\/v1\/gateway\/github\/demo\//,'')+u.search;if(path===`repos/${repo}`)return response({private:false,archived:false});if(path===`repos/${repo}/actions/runs?per_page=100`)return options.noActions?response({},404):response({workflow_runs:Array.from({length:10},(_,i)=>({id:i+1,status:'completed',conclusion:'failure',head_sha:'abcdef123456',html_url:'https://example.test/run'}))});if(path.endsWith('/jobs?per_page=100&page=2'))return response({jobs:Array.from({length:160},(_,i)=>({name:`job-${i}`,conclusion:'success'}))});if(path.endsWith('/jobs?per_page=100')){if(options.jobStatus)return response({},options.jobStatus);return response({jobs:[{name:'linux',conclusion:'failure',head_sha:'abcdef123456'}]},200,options.pagination?{link:'<https://api.github.com/repos/x/y/actions/runs/1/jobs?per_page=100&page=2>; rel="next"'}:{})}return response({},404)};

test('study dry-run prints bounded default plan and accepts a repo list',()=>{const plan=studyPlan();assert.equal(plan.repos.length,10);assert.equal(studyPlan(['demo/repo']).repos[0],'demo/repo');assert.equal(plan.completedRunsPerRepo,8);assert.equal(plan.concurrency,2);assert.equal(plan.dryRun,true)});
test('study writes tidy bounded results with 8-run cap and bounded pagination',async()=>{clearRepoLookupCache();const dir=await mkdtemp(join(tmpdir(),'study-'));try{const output=await runStudy({repos:['demo/large'],output:dir,lookup:(repo,options)=>lookupPublicRepo(repo,{...options,mode:'connector',connection:'demo',base:'http://sprite.internal/v1/gateway',fetcher:dataFor(repo,{pagination:true})})});assert.equal(output.repos[0].runs,8,JSON.stringify(output.repos[0]));assert.equal(output.repos[0].jobsAnalysed,208);assert.equal(output.repos[0].skipped,0);assert.ok(output.repos[0].apiCallsMade<=12);assert.ok(Buffer.byteLength(JSON.stringify(output))<100000);assert.match(await readFile(join(dir,'STUDY.md'),'utf8'),/\| Skipped \|/);assert.match(await readFile(join(dir,'STUDY.md'),'utf8'),/flaky candidate is not proof/);assert.match(await readFile(join(dir,'results.json'),'utf8'),/not live/)}finally{await rm(dir,{recursive:true,force:true})}});
test('repo with no Actions is a calm empty sample',async()=>{clearRepoLookupCache();const d=await lookupPublicRepo('demo/empty',{fetcher:dataFor('demo/empty',{noActions:true})});assert.equal(d.runs.length,0);assert.equal(d.jobs,0)});
test('study includes skips but does not deduct them from public scores',async()=>{const dir=await mkdtemp(join(tmpdir(),'study-skipped-'));try{const out=await runStudy({repos:['demo/repo'],output:dir,lookup:async()=>({runs:[{}],jobs:4,failures:[],flaky:[],skipped:[{name:'optional'}],calls:['repos/demo/repo/actions/runs'],green:false})});assert.equal(out.repos[0].skipped,1);assert.equal(out.repos[0].healthScore,100);const md=await readFile(join(dir,'STUDY.md'),'utf8');assert.match(md,/Public view formula: failures and flaky candidates only/);assert.match(md,/\| demo\/repo \| measured \| 1 \| 4 \| 0 \| 0 \| 1 \| 100 \|/)}finally{await rm(dir,{recursive:true,force:true})}});
for(const status of [403,404])test(`gateway ${status} remains typed and safe`,async()=>{clearRepoLookupCache();await assert.rejects(()=>lookupPublicRepo(`demo/status${status}`,{fetcher:async()=>response({},status)}),e=>e.status===status&&e.callsMade===1)});
test('gateway 429 retries once with backoff inside the shared call cap',async()=>{clearRepoLookupCache();let calls=0,waited=0;await assert.rejects(()=>lookupPublicRepo('demo/rate',{fetcher:async()=>{calls++;return response({},429,{'retry-after':'1'})},sleep:async ms=>{waited=ms}}),e=>e.status===429&&e.callsMade===2);assert.equal(calls,2);assert.equal(waited,1000)});
test('large job responses are bounded and malformed JSON is rejected',async()=>{clearRepoLookupCache();const d=await lookupPublicRepo('demo/huge',{fetcher:async url=>{const u=new URL(url),p=u.pathname.replace(/^\/v1\/gateway\/github\/demo\//,'')+u.search;if(p==='repos/demo/huge')return response({private:false,archived:false});if(p.endsWith('/actions/runs?per_page=100'))return response({workflow_runs:[{id:1,status:'completed',head_sha:'abcdef123456'}]});return response({jobs:Array.from({length:5000},(_,i)=>({name:`job${i}`,conclusion:'failure'}))})}});assert.equal(d.jobs,100);clearRepoLookupCache();await assert.rejects(()=>lookupPublicRepo('demo/badjson',{fetcher:async url=>new URL(url).pathname.endsWith('/badjson')?response({private:false,archived:false}):({ok:true,status:200,headers:{get:()=>null},json:async()=>{throw Error('bad')}})}),e=>e.status===502)});
test('two repo workers are the maximum concurrency',async()=>{let active=0,max=0;const dir=await mkdtemp(join(tmpdir(),'study-concurrency-'));try{await runStudy({repos:['a/a','b/b','c/c'],output:dir,lookup:async()=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,5));active--;return{runs:[{}],jobs:1,failures:[],flaky:[],skipped:[],calls:[]}}});assert.equal(max,2)}finally{await rm(dir,{recursive:true,force:true})}});
test('phone and desktop study captures show the recorded 10-repository sample and fit the viewport',async()=>{for(const [width,name] of [[390,'study-390'],[1366,'study-1366']]){const png=await readFile(`evidence/study/${name}.png`),record=JSON.parse(await readFile(`evidence/study/${name}.txt`,'utf8'));assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);assert.equal(record.inner,width);assert.ok(record.scroll<=width);assert.equal(record.rows,10);assert.match(record.copy,/snapshot of 8 runs, not a rating of a project/)}assert.equal(JSON.parse(await readFile('evidence/study/study-390.txt','utf8')).keyboardSortVerified,true)});

test('study labels the CI score as a run summary and states its impact limits', async()=>{
  const page = await readFile('public/study.html', 'utf8');
  assert.match(page, /CI score/);
  assert.match(page, /Completed runs sampled/);
  assert.match(page, /at most 8 completed runs per repository/);
  assert.match(page, /Public view score: failures and flaky candidates only/);
  assert.match(page, /does not measure project quality or developer outcomes/);
  assert.doesNotMatch(page, /Health|Ã|Â|�/);
});

test('study capture waits for Edge to release its profile before cleanup', async()=>{
  const capture = await readFile('tools/capture-study.mjs', 'utf8');
  assert.match(capture, /child\.once\('close'/);
  assert.match(capture, /await Promise\.all\(\[stop\(app\),stop\(browser\)\]\);await rm\(scratch/);
});
