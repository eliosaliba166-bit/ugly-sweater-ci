// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeSweater,distinctPatchLabels} from '../src/sweater.mjs';

test('Wave 67M colliding long patch names stay distinct and preserve full names',()=>{
  const items=[{name:'always-red failed on linux amd64'},{name:'always-red failed on windows arm64'}];
  const labels=distinctPatchLabels(items);
  assert.deepEqual(labels.map(x=>x.label),['always-red','always-red 2']);
  const svg=makeSweater({failures:items});
  assert.match(svg,/>always-red</);
  assert.match(svg,/>always-red 2</);
  assert.match(svg,/<title>always-red failed on linux amd64<\/title>/);
  assert.match(svg,/<title>always-red failed on windows arm64<\/title>/);
});

test('Wave 67M failure list keeps full names and disambiguates duplicates',async()=>{
  const page=await readFile('public/index.html','utf8');
  assert.match(page,/count===1\?full:`\$\{full\} \$\{count\}`/);
  assert.match(page,/span\.title=String\(item\.detail\|\|full\)/);
});

test('Wave 67M study figures match the recorded evidence and carry honest limits',async()=>{
  const data=JSON.parse(await readFile('evidence/study/results.json','utf8'));
  assert.equal(data.date,'2026-12-30');assert.equal(data.repos.length,10);
  assert.equal(data.repos.reduce((n,r)=>n+r.runs,0),80);
  assert.equal(data.repos.reduce((n,r)=>n+r.failedJobs,0),2);
  assert.equal(data.repos.reduce((n,r)=>n+r.flakyCandidates,0),0);
  assert.ok(data.repos.filter(r=>r.status==='measured'&&r.failedJobs===0&&r.flakyCandidates===0&&r.skipped>0).every(r=>r.healthScore===100));
  for(const file of ['README.md','SUBMISSION.md','docs/IMPACT.md']){const text=await readFile(file,'utf8');for(const phrase of ['2026-12-30','10','80','2','0','this says nothing about project quality'])assert.ok(text.toLowerCase().includes(phrase.toLowerCase()),`${file} missing ${phrase}`)}
});

test('Wave 67M study screenshot and page reflect neutral scoring and the unified site style',async()=>{
  const page=await readFile('public/study.html','utf8');assert.match(page,/Ugly Sweater CI/);assert.match(page,/snapshot of 8 runs, not a rating of a project/);assert.match(page,/failures and flaky candidates only/);assert.match(page,/Skipped jobs are shown as data and sweater holes/);
  for(const name of ['study-390','study-1366']){const record=JSON.parse(await readFile(`evidence/study/${name}.txt`,'utf8'));assert.equal(record.rows,10);assert.ok(record.scroll<=record.inner);assert.match(record.copy,/snapshot of 8 runs, not a rating of a project/)}
});
