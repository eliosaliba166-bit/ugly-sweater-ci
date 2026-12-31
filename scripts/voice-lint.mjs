// SPDX-License-Identifier: MIT
import {readFile} from 'node:fs/promises';
const files=['README.md','SUBMISSION.md','DEPLOY.md','RUNBOOK-MORNING.md','STATUS-FOR-OWNER.md','SCORE.md','AUDIT.md'];
const banned=['revolutionary','seamless','leverage','game-changing','unlock','empower','world-class','best-in-class'];let bad=[];
for(const file of files){const body=await readFile(file,'utf8');for(const word of banned)if(body.toLowerCase().includes(word))bad.push(`${file}: ${word}`)}
const submission=await readFile('SUBMISSION.md','utf8');const form=submission.split('## Form (two sentences)')[1]?.split('## ')[0]?.trim();if(!form||form.split(/[.!?]+/).filter(x=>x.trim()).length!==2)bad.push('form should contain exactly two sentences');
const narration=(await readFile('video/narration.md','utf8')).replace(/^#.*$/gm,'').trim(),words=narration.split(/\s+/).length;if(words>=150)bad.push(`video narration is ${words} words`);
if(bad.length){console.error(bad.join('\n'));process.exit(1)}console.log(`voice lint passed: ${files.length} current public docs, two form sentences, ${words} narration words`);
