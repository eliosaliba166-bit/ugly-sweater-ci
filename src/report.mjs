// SPDX-License-Identifier: MIT
import {makeDecisionLog} from './decisions.mjs';
const repoPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const shaPattern = /^[a-f0-9]{7,64}$/i;
export function makeReportMarkdown({data={},repo='not configured',source='configured gateway/fixture',at=new Date().toISOString()}={}) {
  const clean=value=>String(value??'').replace(/[\r\n<>\[\]()]/g,' ');
  const validRepo=repoPattern.test(repo);
  const checkUrl=sha=>validRepo&&shaPattern.test(sha||'')?`https://github.com/${repo}/commit/${sha}/checks`:null;
  const runUrl=id=>{if(!validRepo||!/^\d+$/.test(String(id)))return null;const run=(data.runs||[]).find(item=>String(item.id)===String(id));if(!run?.url)return null;try{const url=new URL(run.url);return url.protocol==='https:'&&url.hostname==='github.com'&&!url.port&&!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname===`/${repo}/actions/runs/${id}`?url.href:null}catch{return null}};
  const failures=data.failures||[],flaky=data.flaky||[],skipped=data.skipped||[],runs=data.runs||[];
  const lines=[`# CI report: ${clean(repo)}`,'',`Generated ${clean(at)}. Read-only summary; source: ${clean(source)}.`,'', '## Counts', '',`- Failures: ${failures.length}`,`- Flaky checks: ${flaky.length}`,`- Skipped checks: ${skipped.length}`,'','## Top failing jobs'];
  for(const x of failures.slice(0,10))lines.push(`- **${clean(x.name)}** (${clean(x.conclusion||'failure')}). Next: inspect logs, then rerun after fixing the first error.${runUrl(x.runId)?` [Run](${runUrl(x.runId)})`:''}${checkUrl(x.sha||data.commit)?` [Checks](${checkUrl(x.sha||data.commit)})`:''}`);
  if(!failures.length)lines.push('- None.');
  lines.push('','## Flaky jobs (observed pass/fail history in fetched checks)');
  for(const x of flaky.slice(0,10))lines.push(`- **${clean(x.name)}**: ${Array.isArray(x.runIds)?x.runIds.map(r=>`${clean(r.conclusion)} run ${clean(r.id)}, attempt ${clean(r.attempt||1)}`).join(' then '):'failed then passed on the same commit'}. Next: isolate order or timing dependency.${Array.isArray(x.runIds)?x.runIds.filter(r=>runUrl(r.id)).map(r=>` [${clean(r.conclusion)} run](${runUrl(r.id)})`).join(''):''}${checkUrl(x.sha)?` [Checks](${checkUrl(x.sha)})`:''}`);
  if(!flaky.length)lines.push('- None.');
  lines.push('','## Skipped or non-success checks');
  for(const x of skipped.slice(0,10))lines.push(`- **${clean(x.name)}** (${clean(x.conclusion||'unknown')}). Next: confirm the skip is intentional.${runUrl(x.runId)?` [Run](${runUrl(x.runId)})`:''}${checkUrl(x.sha)?` [Checks](${checkUrl(x.sha)})`:''}`);
  if(!skipped.length)lines.push('- None.');
  lines.push('','## Recent runs');
  for(const x of runs.slice(0,10))lines.push(`- ${clean(x.name)}: ${clean(x.conclusion||x.status||'unknown')}${runUrl(x.id)?` - [Run](${runUrl(x.id)})`:''}`);
  if(!runs.length)lines.push('- No runs available.');
  lines.push('','## Agent decision log','');
  for(const item of (Array.isArray(data.decisions)?data.decisions:makeDecisionLog(data)).slice(0,30))lines.push(`- **${clean(item.name)}** (${clean(item.kind)}): ${clean(item.reason)} Evidence: ${clean(item.evidence)}.`);
  return lines.join('\n');
}
