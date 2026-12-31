// SPDX-License-Identifier: MIT
import {mkdir,readFile,readdir,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {atomicWrite} from './resilience.mjs';
export async function saveHistory(dir,state){const id=String(state.lastFetchAt||new Date().toISOString()).replace(/[:.]/g,'-');await addHistory(dir,{id,at:state.lastFetchAt,roasts:state.log.filter(x=>x.at===state.lastFetchAt).map(x=>({message:x.message,tier:x.tier}))},state.sweater)}
export async function addHistory(dir,entry,svg){const root=join(dir,'history');await mkdir(root,{recursive:true});let index=[];try{index=JSON.parse(await readFile(join(root,'index.json'),'utf8'))}catch{}await atomicWrite(join(root,`${entry.id}.svg`),svg);index=[entry,...index.filter(x=>x.id!==entry.id)].slice(0,12);const keep=new Set(index.map(x=>`${x.id}.svg`));for(const file of await readdir(root))if(file.endsWith('.svg')&&!keep.has(file))await unlink(join(root,file));await atomicWrite(join(root,'index.json'),JSON.stringify(index));return index}
