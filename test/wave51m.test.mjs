// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { makeDecisionLog } from '../src/decisions.mjs';
import { sweaterReveal } from '../src/reveal.mjs';
import { shareCard } from '../src/card.mjs';
import { makeSweater } from '../src/sweater.mjs';

function assertWellFormedSvg(xml){
 const stack=[];let cursor=0;
 for(const match of xml.matchAll(/<\/?([A-Za-z][\w:-]*)\b[^>]*>/g)){const before=xml.slice(cursor,match.index);assert.doesNotMatch(before,/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-f]+;)/i);const token=match[0],name=match[1];if(token.startsWith('</'))assert.equal(stack.pop(),name,`unexpected closing tag ${name}`);else if(!token.endsWith('/>'))stack.push(name);cursor=match.index+token.length}
 assert.doesNotMatch(xml.slice(cursor),/<|&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-f]+;)/i);assert.deepEqual(stack,[]);
}

test('load reveal preserves patch order and reduced motion jumps directly to final', () => {
  const data={runs:[{name:'run 1',jobs:[{name:'alpha',conclusion:'failure'},{name:'beta',conclusion:'failure'}]}],failures:[{name:'alpha'},{name:'beta'}],flaky:[{name:'retry'}],health:80};data.sweater=makeSweater(data);
  const full=sweaterReveal(data),calm=sweaterReveal(data,{reducedMotion:true});
  assert.deepEqual(full.slice(0,2).map(x=>x.patch),['alpha','beta']);
  assert.equal(full.at(-1).patch,'flaky bulbs'); assert.ok(full.every((x,i)=>!i||x.health>=full[i-1].health));assert.ok(full.slice(0,-1).every(x=>!x.sweater.includes('class="bulb"')));assert.match(full.at(-1).sweater,/class="bulb"/);assert.equal(calm.length,1); assert.equal(calm[0].patch,'flaky bulbs');assert.equal(calm[0].health,80);
});

test('decision rules match positive and negative fixtures (12 cases)',()=>{
 const cases=[
  [{flaky:[{name:'f',runIds:[{id:1,conclusion:'failure'},{id:2,conclusion:'success'}]}]},'flaky-rerun',true],
  [{flaky:[{name:'f',runIds:[{id:1,conclusion:'failure'}]}]},'flaky-rerun',false],
  [{failures:[{name:'x',sha:'a'},{name:'x',sha:'a'}]},'steady-failure',true],
  [{failures:[{name:'x',sha:'a'},{name:'x',sha:'b'}]},'steady-failure',false],
  [{skipped:[{name:'x',conclusion:'skipped'}]},'skipped-hole',true],
  [{failures:[{name:'x'}]},'skipped-hole',false],
  [{runs:[{name:'old',conclusion:'failure',head_sha:'a'},{name:'new',conclusion:'success',head_sha:'a'}]},'recovered',true],
  [{runs:[{name:'only green',conclusion:'success',head_sha:'a'}]},'recovered',false],
  [{green:true,runs:[{}]},'green-checks',true],
  [{green:false,runs:[{}]},'green-checks',false],
  [{failures:[{name:'x',sha:'a',runId:2}]},'steady-failure',false],
  [{skipped:[{name:'x',conclusion:'cancelled'}]},'skipped-hole',true]
 ];
 for(const [data,rule,want] of cases) assert.equal(makeDecisionLog(data).some(x=>x.rule===rule),want,`${rule}: ${JSON.stringify(data)}`);
});

test('share card is a 1200x630 SVG with escaped repo and measured counts',()=>{
 const svg=shareCard({runs:[{}],failures:[{}],flaky:[{}],skipped:[{}],sweater:'<svg><rect width="3"/></svg>'},'owner/a&b',new Date('2026-12-30T00:00:00Z'));
 assertWellFormedSvg(svg);assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="630"/);assert.match(svg,/owner\/a&amp;b/);assert.match(svg,/Health 86 \/ 100/);assert.match(svg,/SIZE S/);assert.match(svg,/Failing 1 · flaky 1 · skipped 1 · 2026-12-30/);assert.match(svg,/knit by Ugly Sweater CI/);assert.equal((svg.match(/<svg\b/g)||[]).length,2);assert.equal((svg.match(/<\/svg>/g)||[]).length,2);
});

test('home HTML publishes share tags and decision controls; measurement script bounds fanout',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8'),server=await readFile(new URL('../server.mjs',import.meta.url),'utf8'),measure=await readFile(new URL('../tools/measure-live.mjs',import.meta.url),'utf8'),css=await readFile(new URL('../public/wave51.css',import.meta.url),'utf8'),search=await readFile(new URL('../public/repo-search.js',import.meta.url),'utf8'),strip=await readFile(new URL('../evidence/wave51m/reveal-strip.png',import.meta.url));
 assert.match(html,/id="skip-reveal"/);assert.match(html,/prefers-reduced-motion/);assert.match(html,/What the agent decided and why/);assert.match(html,/frameSvg/);assert.match(css,/min-height:44px/);assert.match(css,/focus-visible/);assert.doesNotMatch(search,/Â|â€|â€¦|â€™/);assert.equal(strip.toString('hex',0,8),'89504e470d0a1a0a');
 assert.match(server,/og:image/);assert.match(server,/twitter:card/);assert.match(server,/api\/decisions\.json/);assert.match(server,/api\/decisions\.md/);assert.match(measure,/requests > 30/);assert.match(measure,/api\/v1\/health/);assert.match(measure,/after idle/);
});
