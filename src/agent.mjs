// SPDX-License-Identifier: MIT
import {fetchRepo} from './gateway.mjs';
import {makeSweater} from './sweater.mjs';
import {roastFor} from './roasts.mjs';
import {mkdir,readFile} from 'node:fs/promises';
import {atomicWrite,appendBoundedLog} from './resilience.mjs';
import {healthScore,sizeForScore} from './health.mjs';
import {saveHistory} from './history.mjs';
import {makeDecisionLog} from './decisions.mjs';
const boundedText=(value,max)=>String(value??'').slice(0,max);
function retainSnapshot(data){
  const rows=(key,limit)=>Array.isArray(data?.[key])?data[key].slice(0,limit).map(item=>({
    name:boundedText(item?.name??item?.title??'unnamed item',180),
    ...(item?.detail===undefined?{}:{detail:boundedText(item.detail,500)}),
    ...(item?.sha===undefined?{}:{sha:boundedText(item.sha,80)}),
    ...(item?.conclusion===undefined?{}:{conclusion:boundedText(item.conclusion,40)})
  })):[];
  const runs=Array.isArray(data?.runs)?data.runs.slice(0,100).map(run=>({
    id:boundedText(run?.id??'',40),name:boundedText(run?.name||run?.display_title||'workflow',180),
    status:boundedText(run?.status||'',40),conclusion:boundedText(run?.conclusion||'',40),
    head_sha:boundedText(run?.head_sha||run?.sha||'',80),
    jobs:Array.isArray(run?.jobs)?run.jobs.slice(0,200).map(job=>({name:boundedText(job?.name||'unnamed job',180),conclusion:boundedText(job?.conclusion||'',40)})):[]
  })):[];
  return {commit:boundedText(data?.commit||'unknown',80),green:!!data?.green,optionalMissing:Number.isInteger(data?.optionalMissing)?Math.max(0,Math.min(100,data.optionalMissing)):0,
    runs,
    failures:rows('failures',200),flaky:rows('flaky',200),skipped:rows('skipped',200),
    calls:Array.isArray(data?.calls)?data.calls.slice(0,100).map(path=>boundedText(path,300)):[],
    ...(Number.isFinite(data?.health)?{health:data.health}:{}),...(data?.size?{size:boundedText(data.size,40)}:{}),decisions:makeDecisionLog(data)};
}
const changeKey=data=>JSON.stringify(['failures','flaky','skipped'].map(key=>(data?.[key]||[]).map(item=>`${item?.sha||''}|${item?.name||''}|${item?.conclusion||''}`).sort()));
export function createAgent({dir='data',fetcher=fetchRepo,logger=console}={}) {
  let polling=false;
  let state={data:null,sweater:makeSweater({}),error:null,log:[],lastFetchAt:null,gatewayState:'not reachable'};
  const log=(level,event,fields={})=>logger.log?.(JSON.stringify({level,event,at:new Date().toISOString(),...fields}));
  const load=async()=>{try{const saved=JSON.parse(await readFile(`${dir}/state.json`,'utf8'));state={...state,...saved,schemaVersion:1};state.history=Array.isArray(state.history)?state.history.slice(-12):[];state.log=Array.isArray(state.log)?state.log.slice(-100):[];if(state.data){state.data=retainSnapshot(state.data);state.sweater=makeSweater(state.data);if(!state.lastFetchAt){state.lastFetchAt=new Date().toISOString();state.gatewayState='reachable';await saveHistory(dir,state)}}if(saved.schemaVersion!==1)await atomicWrite(`${dir}/state.json`,JSON.stringify(state))}catch{}};
  const poll=async()=>{if(polling)return false;polling=true;const began=Date.now();try{await mkdir(dir,{recursive:true});
    const fetched=await fetcher();const next=retainSnapshot(fetched);state.lastFetchAt=new Date().toISOString();state.gatewayState='reachable';
    state.lastLatencyMs=Date.now()-began;
    const score=Array.isArray(next.runs)&&next.runs.length?healthScore({failing:next.failures?.length,flaky:next.flaky?.length,skipped:next.skipped?.length,history:state.history||[]}):null;
    next.health=score;next.size=score===null?'unmeasured':sizeForScore(score).tag;
    const before=changeKey(state.data),after=changeKey(next);
    const changed=!state.data||before!==after;
      if(changed){const items=[...(next.failures||[]).map(x=>({...x,severity:'failure'})),...(next.flaky||[]).map(x=>({...x,severity:'flaky'})),...(next.skipped||[]).map(x=>({...x,severity:'skipped'}))];if(!items.length)items.push({commit:next.commit,severity:'mild'});const roasts=[];for(const item of items){const r=roastFor(item);roasts.push({at:state.lastFetchAt,message:r.text,tier:r.tier,name:String(item.name||'').slice(0,180),detail:String(item.detail||item.name||'').slice(0,500)});}state={...state,data:next,sweater:makeSweater(next),error:null,lastError:null,history:[...(state.history||[]),{at:state.lastFetchAt,green:!!next.green}].slice(-12),log:[...(state.log||[]),...roasts].slice(-100)};await saveHistory(dir,state);for(const roast of roasts)await appendBoundedLog(`${dir}/knit.log`,JSON.stringify({level:'info',event:'knit_roast',...roast})+'\n');log('info','knit',{health:score,roasts:roasts.length,decisions:next.decisions.length});}
      else {state.data=next;state.error=null;state.lastError=null;state.history=[...(state.history||[]),{at:state.lastFetchAt,green:!!next.green}].slice(-12)}
    state.schemaVersion=1;await atomicWrite(`${dir}/state.json`,JSON.stringify(state));return changed;
  }catch(e){state.lastLatencyMs=Date.now()-began;state.lastFetchAt=new Date().toISOString();state.gatewayState=/no github connector/i.test(e.message)?'no github connector':'not reachable';state.lastError=String(e.message).slice(0,200);state.error='The sweater unravelled. The last good sweater is still up.';state.log=[...(state.log||[]),{at:state.lastFetchAt,message:state.error}].slice(-100);log('error','gateway_fetch_failed',{error:state.lastError});await appendBoundedLog(`${dir}/knit.log`,JSON.stringify({level:'error',event:'gateway_fetch_failed',error:state.lastError})+'\n');state.schemaVersion=1;await atomicWrite(`${dir}/state.json`,JSON.stringify(state));return false;}finally{polling=false;}};
  return{load,poll,get:()=>state};
}
