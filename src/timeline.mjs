// SPDX-License-Identifier: MIT
import {makeSweater} from './sweater.mjs';
export function knitTimeline(data={}) {
 const runs=(data.runs||[]).slice(0,10).map((run,index)=>({run,index})).sort((a,b)=>{const at=Date.parse(a.run.created_at||'')||Number(a.run.run_number)||Number(a.run.id),bt=Date.parse(b.run.created_at||'')||Number(b.run.run_number)||Number(b.run.id);return Number.isFinite(at)&&Number.isFinite(bt)&&at!==bt?at-bt:a.index-b.index}).map(x=>x.run),previous=new Map();
 return runs.map((run,index)=>{const jobs=Array.isArray(run.jobs)?run.jobs:[],failed=jobs.filter(j=>j.conclusion==='failure').map(j=>j.name),passed=jobs.filter(j=>j.conclusion==='success').map(j=>j.name);const changes=passed.filter(name=>previous.get(name)==='failure').map(name=>name+' passed (was failed in run '+index+')');for(const job of jobs)previous.set(job.name,job.conclusion);return {index,run:run.name||run.display_title||'run '+(index+1),commit:run.head_sha||data.commit||'',status:run.conclusion||run.status||'unknown',patches:jobs.length?failed:(data.failures||[]).filter(x=>!x.sha||!run.head_sha||x.sha===run.head_sha).map(x=>x.name),changes};});
}
export function timelineFrames(data={}) {
 const rows=knitTimeline(data),all=data.failures||[],visible=[];return rows.flatMap(row=>row.patches.map(name=>{visible.push(all.find(x=>x.name===name)||{name});return {run:row.run,patch:name,sweater:makeSweater({...data,failures:[...visible]})}}));
}
