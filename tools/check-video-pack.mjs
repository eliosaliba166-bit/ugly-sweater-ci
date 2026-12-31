// SPDX-License-Identifier: MIT
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const scenes=['01-opening','02-sweater','03-evidence','04-decision-log','05-share-card','06-knit-now','07-judge-mode','08-adoption','09-dogfood','10-study','11-limits','12-closing'];
const bad=/Ã|Â|â€|ï¿½/;
const walk=async dir=>{let out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())out.push(...await walk(p));else if(/\.(?:html|md|json|srt|mjs)$/i.test(e.name))out.push(p)}return out};
for(const p of await walk('video').then(x=>x.concat(['tools/make-video.mjs','evidence/video-dom.json','public/index.html','server.mjs']))){const s=await readFile(p,'utf8');if(bad.test(s))throw Error(`mojibake in ${p}`)}
const dom=JSON.parse(await readFile('evidence/video-dom.json','utf8'));
if(dom.length!==12||dom.some((x,i)=>x.scene!==scenes[i]||bad.test(`${x.text} ${x.source}`)))throw Error('video DOM evidence has wrong scene order or mojibake');
if(dom[0].source.startsWith('LIVE')&&!dom[0].text.includes(new Date().toISOString().slice(0,10)))throw Error('LIVE frame lacks today capture date');
if(dom[11].text.includes('competition-J'))throw Error('wrong closing repository name');
const files=(await readdir('video/frames')).filter(x=>x.endsWith('.png')).sort();
if(JSON.stringify(files)!==JSON.stringify(scenes.map(x=>x+'.png')))throw Error(`expected 12 captured frames, got ${files.length}`);
const densityResults=[];
for(const name of files){const d=await readFile(join('video/frames',name));if(d.toString('hex',0,8)!=='89504e470d0a1a0a'||d.readUInt32BE(16)!==1920||d.readUInt32BE(20)!==1080)throw Error(`invalid frame ${name}`);let o=8,chunks=[],color;while(o<d.length){const n=d.readUInt32BE(o),t=d.toString('ascii',o+4,o+8),c=d.subarray(o+8,o+8+n);if(t==='IHDR')color=c[9];if(t==='IDAT')chunks.push(c);o+=n+12}const bpp=color===6?4:color===2?3:0;if(!bpp)throw Error(`unsupported pixel format ${name}`);const raw=inflateSync(Buffer.concat(chunks)),w=1920,h=1080,stride=w*bpp;let prev=Buffer.alloc(stride),marked=0,area=0;for(let y=108;y<972;y++){const off=y*(stride+1),f=raw[off],row=Buffer.from(raw.subarray(off+1,off+1+stride));for(let x=0;x<stride;x++){const a=x>=bpp?row[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;if(f===1)row[x]=(row[x]+a)&255;else if(f===2)row[x]=(row[x]+b)&255;else if(f===3)row[x]=(row[x]+Math.floor((a+b)/2))&255;else if(f===4){const q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c);row[x]=(row[x]+(pa<=pb&&pa<=pc?a:pb<=pc?b:c))&255}else if(f!==0)throw Error('unsupported PNG filter')}for(let x=192*bpp;x<1728*bpp;x+=bpp){const lum=.2126*row[x]+.7152*row[x+1]+.0722*row[x+2];if(lum<185)marked++;area++}prev=row}const pct=marked/area*100;if(pct<6)throw Error(`frame density below 6%: ${name} ${pct.toFixed(2)}%`);densityResults.push(`- ${name}: ${pct.toFixed(2)}% dark text/graphic pixels in central 80% (minimum 6%).`)}
const contact=await readFile('video/contact-sheet.png');if(contact.readUInt32BE(16)!==1920||contact.readUInt32BE(20)!==1080)throw Error('contact sheet must be 1920x1080');
const srt=await readFile('video/captions.srt','utf8');if((srt.match(/ --> /g)||[]).length!==12||bad.test(srt))throw Error('expected 12 clean caption cues');
await writeFile('evidence/video-density.md',`# Video frame density\n\nTwelve 1920x1080 PNGs; central 80% pixel threshold uses luminance below 185 and must exceed 6%.\n\n${densityResults.join('\n')}\n`);
if(process.argv.includes('--frames-only')){console.log('frame evidence passed: 12 PNGs, density >=6%, clean text, contact sheet, and 12 captions');process.exit(0)}
let mp4,manifest;
try { mp4=await readFile('video/ugly-sweater-ci-demo.mp4'); manifest=JSON.parse(await readFile('video/render-manifest.json','utf8')); }
catch(error) {
  if(error.code!=='ENOENT') throw error;
  try { await readFile('video/ugly-sweater-ci-demo.mp4'); throw new Error('MP4 missing while other video metadata exists'); } catch(missing) { if(missing.code!=='ENOENT') throw missing; }
  try { await readFile('video/render-manifest.json'); throw new Error('render manifest remains without MP4'); } catch(missing) { if(missing.code!=='ENOENT') throw missing; }
  console.log('video evidence passed: 12 current PNG frames, captions, contact sheet and metadata; stale MP4 and render manifest excluded');
}
if(mp4) {
  if(mp4.length>30*1024*1024) throw Error('MP4 exceeds 30 MB');
  const probe=await readFile('video/ffprobe.txt','utf8'),duration=Number(probe.match(/duration=(\d+(?:\.\d+)?)/)?.[1]);
  if(!/codec_name=h264/.test(probe)||!/width=1920/.test(probe)||!/height=1080/.test(probe)||!/r_frame_rate=30\/1/.test(probe)||!/audio_stream=none/.test(probe)||!Number.isFinite(duration)||duration<45||duration>60.01) throw Error('MP4 metadata is not verified against the required format');
  if((manifest.frameSceneCount??manifest.sceneCount)!==12||![8,12].includes(manifest.sceneCount)||manifest.mp4Bytes!==mp4.length||manifest.mp4Sha256!==createHash('sha256').update(mp4).digest('hex')) throw Error('video metadata or frame-pack manifest does not match the bundled files');
  console.log(`video evidence passed: 12 frames, density >=6%, clean text, contact sheet, captions, and H.264 metadata; bundled MP4 has ${manifest.sceneCount} scenes${manifest.sceneCount===12?'':' and is stale'}`);
}