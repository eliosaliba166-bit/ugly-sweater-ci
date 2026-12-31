// SPDX-License-Identifier: MIT
import { spawnSync } from 'node:child_process';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir='evidence/wave50', edge=process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const files=await readdir(dir), states=['default','search-result','compare','leaderboard','more','error','rate-limited','empty'];
for(const state of states){const names=[];for(const mode of ['grandma','neon','corporate','calm'])for(const width of [390,1366])names.push(`${mode}-${state}-${width}.png`);if(names.some(name=>!files.includes(name)))throw Error(`missing PNG for ${state}`);const html=join(dir,`review-${state}.html`),out=join(dir,`contact-${state}.png`),cards=names.map(name=>`<figure><figcaption>${name.replace('.png','')}</figcaption><img src="${name}"></figure>`).join('');await writeFile(html,`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#ddd;font:14px Arial}.grid{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(2,1fr);gap:4px;height:100vh;padding:4px}figure{margin:0;background:white;display:flex;flex-direction:column;min-height:0}figcaption{font-weight:bold;padding:4px}img{width:100%;height:calc(100% - 26px);object-fit:contain}</style><main class="grid">${cards}</main>`);const result=spawnSync(edge,['--headless','--disable-gpu','--no-sandbox','--hide-scrollbars','--virtual-time-budget=1200','--window-size=1920,1080',`--screenshot=${resolve(out)}`,pathToFileURL(resolve(html)).href],{encoding:'utf8'});const png=await readFile(out).catch(()=>null);if(result.status!==0||!png||png.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error(`review sheet failed for ${state}: ${(result.stderr||'').slice(-300)}`);await rm(html,{force:true})}
console.log('created 8 review sheets covering all 64 PNGs');
