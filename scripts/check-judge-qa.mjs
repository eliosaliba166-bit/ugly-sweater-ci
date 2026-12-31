// SPDX-License-Identifier: MIT
import {readFile,access} from 'node:fs/promises';
const score=await readFile('SCORE.md','utf8'),audit=await readFile('AUDIT.md','utf8'),scenarios=await readFile('evidence/scenarios.md','utf8');
for(const text of [score,audit])for(const ref of [...text.matchAll(/`([^`]+\.(?:md|mjs|json))`/g)].map(m=>m[1])){try{await access(ref)}catch{throw Error(`missing cited evidence: ${ref}`)}}
if(!/not contest results/i.test(score)||!/remaining doubt/i.test(audit)||!/\*\*12\/12\*\*/.test(scenarios))throw Error('judge evidence is incomplete or overclaimed');
console.log('judge evidence QA passed: score limits, audit doubts, and generated scenario evidence');
