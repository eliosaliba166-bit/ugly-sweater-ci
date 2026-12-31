// SPDX-License-Identifier: MIT
const safeName = value => String(value || 'unnamed check').replace(/[\r\n<>]/g,' ').slice(0,180);
const safeCommit = value => /^[a-f\d]{7,64}$/i.test(String(value||''))?String(value).slice(0,12):'unverified commit';

export function makeDecisionLog(data = {}) {
  const failures=Array.isArray(data.failures)?data.failures:[],flaky=Array.isArray(data.flaky)?data.flaky:[],skipped=Array.isArray(data.skipped)?data.skipped:[],runs=Array.isArray(data.runs)?data.runs:[];
  const decisions=[];
  for(const item of flaky.slice(0,10)){
    const rows=Array.isArray(item.runIds)?item.runIds:[],failed=rows.find(x=>x.conclusion==='failure'),passed=rows.find(x=>x.conclusion==='success');
    decisions.push({name:safeName(item.name),kind:'flaky candidate',rule:failed&&passed?'flaky-rerun':'unconfirmed-flaky',reason:failed&&passed?'Flaky because it failed, then passed on the same commit.':'Flaky classification needs both a failed and passed attempt.',evidence:`job ${safeName(item.name)}${item.sha?`; commit ${safeCommit(item.sha)}`:''}; ${rows.slice(0,4).map(x=>`${x.conclusion} run ${x.id}`).join('; ')||'incomplete attempt history'}`});
  }
  const failureGroups=new Map();for(const item of failures){const key=JSON.stringify([item.name||'unnamed check',item.sha||'']);failureGroups.set(key,[...(failureGroups.get(key)||[]),item])}
  for(const items of [...failureGroups.values()].slice(0,10)){
    const item=items[0],repeated=items.length>=2,runs=items.map(x=>x.runId).filter(Boolean);
    decisions.push({name:safeName(item.name),kind:'failure patch',rule:repeated?'steady-failure':'unconfirmed-failure',reason:repeated?'Stays red because it failed in both runs or more on this commit.':'Failure patch because a failed check was observed once; repeat history is not confirmed.',evidence:`job ${safeName(item.name)}${item.sha?`; commit ${safeCommit(item.sha)}`:''}${runs.length?`; runs ${[...new Set(runs)].join(', ')}`:''}`});
  }
  for(const item of skipped.slice(0,10))decisions.push({name:safeName(item.name),kind:'skipped hole',rule:'skipped-hole',reason:`Hole because the check was ${String(item.conclusion||'skipped').toLowerCase()}.`,evidence:`job ${safeName(item.name)}${item.runId?`; run ${item.runId}`:''}${item.sha?`; commit ${safeCommit(item.sha)}`:''}`});
  const orderedRuns=[...runs].sort((a,b)=>Number(a.id||a.run_number||0)-Number(b.id||b.run_number||0));
  const recovered=orderedRuns.some((run,index)=>index>0&&run.conclusion==='success'&&orderedRuns.slice(0,index).some(old=>old.conclusion==='failure'&&old.head_sha===run.head_sha));
  if(recovered)decisions.push({name:'recovered run',kind:'mended patch',rule:'recovered',reason:'A later run passed after a failure on the same commit.',evidence:orderedRuns.filter(x=>x.conclusion==='failure'||x.conclusion==='success').slice(-2).map(x=>`${x.conclusion} run ${x.id||x.run_number||'recorded'} commit ${safeCommit(x.head_sha)}`).join('; ')});
  if(!decisions.length)decisions.push(runs.length&&data.green?{name:'green checks',kind:'small sad bow',rule:'green-checks',reason:'Small sad bow because all observed completed checks passed.',evidence:`${runs.length} completed runs`}:{name:'CI results',kind:'waiting',rule:'no-evidence',reason:'No decision: no completed check evidence was returned.',evidence:'no completed runs'});
  return decisions.slice(0,30);
}
