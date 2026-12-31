// SPDX-License-Identifier: MIT
import { writeFile, rename, mkdir, appendFile, readFile, stat } from 'node:fs/promises';
import { dirname } from 'node:path';
export async function atomicWrite(file, data, {beforeRename}={}) {
  await mkdir(dirname(file), {recursive:true});
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, data, {flag:'wx'});
  if (beforeRename) await beforeRename(temp);
  await rename(temp, file);
}
export async function appendBoundedLog(file, line, maxBytes = 1024 * 1024) {
  await mkdir(dirname(file), { recursive: true });
  await appendFile(file, line);
  const size = (await stat(file)).size;
  if (size > maxBytes) {
    const keep = Math.floor(maxBytes / 2);
    const data = await readFile(file);
    const newline = data.indexOf(10, Math.max(0, data.length - keep));
    await atomicWrite(file, data.subarray(newline < 0 ? data.length - keep : newline + 1).toString('utf8'));
  }
}
export function startWatchdog(loop, {delay=1000,onError=()=>{}}={}) {
  let stopped=false, timer;
  const done=(async()=>{while(!stopped){try{await loop()}catch(error){onError(error)}if(!stopped)await new Promise(resolve=>{timer=setTimeout(resolve,delay)})}})();
  return {done,stop:()=>{stopped=true;clearTimeout(timer)}};
}
export const withWatchdog=(loop,options)=>startWatchdog(loop,options).done;
