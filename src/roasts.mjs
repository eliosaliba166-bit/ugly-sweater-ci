// SPDX-License-Identifier: MIT
const mildA=['This check','The build','That assertion','The pipeline','This test','The workflow','The runner','That branch','The report','This job'];
const mildB=['needs a gentler nudge.','could use one tidy thread.','has misplaced its tiny hat.','is taking the scenic route.','would benefit from a second look.'];
const spicyA=['This check','The build','That assertion','The pipeline','This test','The workflow','The runner','That branch','The report','This job'];
const spicyB=['has tangled the whole yarn basket.','is tap dancing on the red light.','brought oven mitts to code review.','is knitting with the lights off.','turned a small snag into a scarf.'];
const absurdA=['This check','The build','That assertion','The pipeline','This test','The workflow','The runner','That branch','The report','This job'];
const absurdB=['was promoted to chief reindeer of lint.','is now legally a festive turnip.','has opened a tiny yarn observatory.','summoned a committee of confused mittens.','is being audited by one snowflake.'];
const build=(tier,a,b)=>a.flatMap(x=>b.map(y=>({tier,text:`${x} ${y}`})));
export const roasts=[...build('mild',mildA,mildB),...build('spicy',spicyA,spicyB),...build('absurd',absurdA,absurdB)];
export function roastFor(item={}){const tier=item.severity==='failure'||item.conclusion==='failure'?'spicy':item.severity==='flaky'||item.conclusion==='flaky'?'absurd':'mild';const list=roasts.filter(x=>x.tier===tier);let n=0;for(const c of String(item.name||item.commit||''))n=(n*31+c.charCodeAt(0))>>>0;return list[n%list.length]}
export function roast(seed=''){let n=0;for(const c of String(seed))n=(n*31+c.charCodeAt(0))>>>0;return roasts[n%roasts.length].text}
