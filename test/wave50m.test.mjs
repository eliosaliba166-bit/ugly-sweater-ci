// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {makeDecisionLog} from '../src/decisions.mjs';
import {makeReportMarkdown} from '../src/report.mjs';

test('decision log gives checkable flaky and repeated red reasons',()=>{
 const data={commit:'abc123456789',green:false,flaky:[{name:'unit',sha:'abc123456789',runIds:[{id:'1',conclusion:'failure'},{id:'2',conclusion:'success'}]}],failures:[{name:'lint',sha:'abc123456789',runId:'3'},{name:'lint',sha:'abc123456789',runId:'4'}],skipped:[{name:'docs',conclusion:'skipped',runId:'5'}]};
 const log=makeDecisionLog(data);assert.match(log[0].reason,/failed, then passed on the same commit/);assert.match(log.find(x=>x.name==='lint').reason,/failed in both runs/);assert.match(log.find(x=>x.name==='docs').reason,/skipped/);
 assert.match(makeReportMarkdown({data}),/## Agent decision log/);
});
test('decision log handles green and empty evidence',()=>{assert.match(makeDecisionLog({green:true,runs:[{}]})[0].reason,/all observed completed checks passed/);assert.match(makeDecisionLog({})[0].reason,/no completed check evidence/)});
test('submission and judge pages plainly disclose no runtime model',async()=>{for(const file of ['README.md','SUBMISSION.md','public/index.html','DEPLOY.md','docs/SECURITY.md']){const body=await readFile(new URL('../'+file,import.meta.url),'utf8');assert.match(body,/no model runs|No model runs|no runtime model|No runtime model/i,file)}const src=await readFile(new URL('../src/roasts.mjs',import.meta.url),'utf8');assert.doesNotMatch(src,/ROAST_URL|custom_api|LLM_CONNECTION_ID/)});
test('wave 50 evidence matrix and current audit remain present',async()=>{const files=await readdir(new URL('../evidence/wave50/',import.meta.url));assert.equal(files.filter(x=>x.endsWith('.png')).length,72);const audit=await readFile(new URL('../AUDIT.md',import.meta.url),'utf8');assert.match(audit,/Wave 64M hostile audit/);assert.ok((audit.match(/^\d+\./gm)||[]).length>=5)});
