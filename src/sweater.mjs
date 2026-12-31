// SPDX-License-Identifier: MIT
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
import {patchCount} from './health.mjs';

export function distinctPatchLabels(items=[], maxChars=12) {
  const used=new Map();
  return items.map(item=>{
    const full=String(item&&typeof item==='object'?(item.name??item.detail??'unnamed item'):item??'unnamed item');
    const words=full.trim().split(/\s+/).filter(Boolean);
    let base=words.length>1&&words[0].length+words[1].length+1<=maxChars?`${words[0]} ${words[1]}`:words[0]||'patch';
    base=base.length>maxChars?base.slice(0,maxChars):base;
    const count=(used.get(base)||0)+1;used.set(base,count);
    const suffix=count>1?` ${count}`:'';
    return {full,label:base.slice(0,Math.max(1,maxChars-suffix.length))+suffix};
  });
}

export function makeSweater(input={}) {
  const data=input&&typeof input==='object'?input:{},list=value=>Array.isArray(value)?value:[],name=item=>String(item&&typeof item==='object'?(item.name??item.detail??'unnamed item'):(item??'unnamed item'));
  const seed=String(data.commit??'empty');let hash=7;for(const char of seed)hash=(hash*33+char.charCodeAt(0))>>>0;
  const colors=[['#b11d25','#137547','#ffd326'],['#f000a8','#00b8d9','#ff5b00'],['#5724ce','#16a34a','#ffcb05']][hash%3];
  const failures=list(data.failures),flaky=list(data.flaky),skipped=list(data.skipped),patchLabels=distinctPatchLabels(failures.slice(0,24));
  const patches=patchLabels.map(({full,label},i)=>{const x=50+(i%4)*96,y=175+Math.floor(i/4)*40;return `<g><title>${esc(full)}</title><rect x="${x}" y="${y}" width="90" height="32" rx="4" fill="${colors[(i+1)%3]}"/><text x="${x+3}" y="${y+21}" textLength="84" lengthAdjust="spacingAndGlyphs" font-size="19" font-weight="bold">${esc(label)}</text></g>`}).join('');
  const bulbs=flaky.slice(0,12).map((item,i)=>`<circle cx="${100+i*37}" cy="120" r="9" fill="${colors[i%3]}" class="bulb"><title>${esc(name(item))}</title></circle>`).join('');
  const holes=skipped.slice(0,8).map((item,i)=>{const x=110+i*42;return `<g><circle cx="${x}" cy="300" r="10" fill="#171717" stroke="#fff" stroke-dasharray="3 2"/><path d="M${x-6} 294l12 12m0-12-12 12" stroke="#fff" stroke-width="2"/><title>${esc(name(item))}</title></g>`}).join('');
  const bow=data.green?'<g aria-label="tiny sad bow"><path d="M220 342c-34-28-48 18-2 16l2-8 2 8c46 2 32-44-2-16z" fill="#ffd326" stroke="#171717" stroke-width="3"/><circle cx="220" cy="350" r="5" fill="#ef1765"/></g>':'';
  const health=Number.isFinite(data.health)?data.health:100,extra=Array.from({length:Math.max(0,patchCount(health)-failures.length)},(_,i)=>`<circle cx="${105+(i%8)*31}" cy="${245+Math.floor(i/8)*20}" r="5" fill="#ffd326" stroke="#171717"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 410" role="img" aria-label="Ugly sweater for ${esc(seed)}"><style>.bulb{animation:blink 1s infinite alternate}@keyframes blink{to{opacity:.25}}@media(prefers-reduced-motion:reduce){.bulb{animation:none}}</style><rect width="440" height="410" fill="#fff"/><text x="220" y="28" text-anchor="middle" font-size="20">&#x2744; REINDEER QA &#x2744;</text><g fill="#8b4513" stroke="#171717" stroke-width="2"><path d="M211 53l-8-8-6 2-1-8m7 6 1-8m16 16 8-8 6 2 1-8m-7 6-1-8" fill="none"/><ellipse cx="220" cy="57" rx="10" ry="9"/><circle cx="217" cy="55" r="1.5" fill="#fff"/><circle cx="223" cy="55" r="1.5" fill="#fff"/><circle cx="220" cy="61" r="2.5" fill="#ef1765"/></g><path d="M145 70 80 88 30 175l55 30 35-43-5 190h210l-5-190 35 43 55-30-50-87-65-18q-20 22-55 22t-55-22z" fill="${colors[0]}" stroke="${colors[1]}" stroke-width="13"/><path d="M100 92h240M100 330h240" stroke="${colors[2]}" stroke-width="12" stroke-dasharray="15 8"/>${patches}${extra}${bulbs}${holes}${bow}<text x="220" y="370" text-anchor="middle" font-size="15">SIZE: ${esc(data.size||'XXL')} FLAKY</text><text x="220" y="396" text-anchor="middle" font-size="13">${data.green?'tiny sad bow':'knitted with CI logs'}</text></svg>`;
}
