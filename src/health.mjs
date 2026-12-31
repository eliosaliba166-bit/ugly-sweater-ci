// SPDX-License-Identifier: MIT
const numeric=value=>{try{const n=Number(value);return Number.isFinite(n)?n:0}catch{return 0}};
export function healthScore(input={}) {
  const value=input&&typeof input==='object'?input:{},n=x=>Math.max(0,Math.min(1_000_000,numeric(x)));
  const penalty=n(value.failing)*8+n(value.flaky)*4+n(value.skipped)*2;
  const recent=Array.isArray(value.history)?value.history.slice(-12):[];
  const greenRate=recent.length?recent.filter(x=>x?.green).length/recent.length:1;
  return Math.max(0,Math.min(100,Math.round(100-penalty-Math.round((1-greenRate)*20))));
}
export function sizeForScore(score) {
  const s=Math.max(0,Math.min(100,numeric(score)));
  if(s>=90)return{tag:'XS',joke:'Tiny triumph'};if(s>=75)return{tag:'S',joke:'Snugly stable'};if(s>=55)return{tag:'M',joke:'Mildly mended'};if(s>=35)return{tag:'L',joke:'Large log energy'};if(s>=15)return{tag:'XL',joke:'Extra loose threads'};return{tag:'XXXL',joke:'The build ate the yarn'};
}
export const patchCount=score=>Math.max(1,Math.ceil((100-Math.max(0,Math.min(100,numeric(score))))/10));
