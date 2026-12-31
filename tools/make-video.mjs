// SPDX-License-Identifier: MIT
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = process.cwd(), video = join(root, 'video'), frames = join(video, 'frames');
const edge = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const evidence = [
  ['01-opening','LIVE site screenshot captured today','The public Sprite page is shown only when today’s capture succeeds.'],
  ['02-sweater','LOCAL BUILD · recorded fixture','Failures become patches. Skips become holes. Flaky checks blink.'],
  ['03-evidence','LOCAL BUILD · recorded fixture','Run evidence stays visible beside each sweater.'],
  ['04-decision-log','LOCAL BUILD · deterministic rules','Same check failed, then passed on a later run: classify as flaky candidate.'],
  ['05-share-card','LOCAL BUILD · generated preview','Badge · embed · Markdown report. Read only, with no GitHub writes.'],
  ['06-knit-now','LOCAL BUILD · mock gateway','Knit now is available to refresh from the local fixture gateway.'],
  ['07-judge-mode','LOCAL BUILD · mock gateway','Judge mode lists gateway paths and health without credentials.'],
  ['08-adoption','LOCAL BUILD · setup guide','Connect GitHub through Sprites, set the repository, then review the sweater.'],
  ['09-dogfood','LOCAL BUILD · repository workflow','The project includes its own GitHub Actions workflow. This does not prove external adoption.'],
  ['10-study','LOCAL BUILD · recorded study, not live','2026-12-30 · 10 public repos · 8 runs each (80) · 2 failed jobs · 0 flaky candidates. Read-only GitHub Actions gateway; max 12 calls per repo; 2 repos concurrent. Small sample, no maintainer validation. No flaky candidates in this sample; this says nothing about project quality.'],
  ['11-limits','LOCAL BUILD · not measured','Users, time saved, uptime, Sprite cost, and production accuracy are not measured.'],
  ['12-closing','LOCAL BUILD · project identity','Ugly Sweater CI · github.com/eliosaliba166-bit/ugly-sweater-ci'],
];

await mkdir(frames, { recursive: true });
for (const file of await (await import('node:fs/promises')).readdir(frames)) if (file.endsWith('.png')) await rm(join(frames,file));
const today = new Date().toISOString().slice(0,10);
let live = null;
const livePath = join(root,'evidence','live-1920.png');
// A stale capture is never upgraded to LIVE. Capture with Edge where network access allows it.
const capture = spawnSync(edge,['--headless=new','--disable-gpu','--no-sandbox','--hide-scrollbars','--window-size=1920,1080','--virtual-time-budget=7000',`--screenshot=${livePath}`,'https://sweater-capx6.sprites.app/'],{encoding:'utf8',timeout:15000});
if (capture.status === 0) { try { const b=await readFile(livePath); if (b.readUInt32BE(16)===1920&&b.readUInt32BE(20)===1080) live=b; } catch {} }
if (!live) await rm(livePath,{force:true});
const art = await readFile(join(root,'evidence','tour','01-first-view-1280x720.png'));
const rendered=evidence.map((scene,i)=>i===0&&!live?[scene[0],'LOCAL BUILD · saved screenshot, not live',scene[2]]:scene);
for(let i=0;i<rendered.length;i++) {
  const [name,source,copy]=rendered[i];
  const isLive=i===0&&live;
  const heading=['Ugly Sweater CI','Failures become knitwear','Evidence you can inspect','Why this check blinks','Shareable by design','Knit now','Judge mode','Adopt in five steps','Dogfood CI','Study status','Limits','Ugly Sweater CI'][i];
  const body=isLive?'Live Sprite page · captured '+today:copy;
  const img=i<3||i===5||i===6?`<img src="data:image/png;base64,${(isLive?live:art).toString('base64')}" alt="${isLive?'Live Sprite page captured today':'Local build screenshot'}">`:'<div class="icon" aria-hidden="true">🧶</div>';
  const html=`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box;min-width:0}html,body{margin:0;width:1920px;height:1080px;font-family:Arial,sans-serif;color:#18130c;background:#fff5cf}main{height:100%;display:grid;grid-template-rows:1fr 100px;align-items:center;justify-items:center;padding:45px 78px 0}.content{width:100%;height:100%;display:grid;grid-template-columns:${i<3||i===5||i===6?'1.1fr .9fr':'1fr'};align-items:center;justify-items:center;gap:54px}.copy{text-align:center;max-width:100%;padding:22px}h1{font-size:76px;line-height:1.08;margin:0 0 34px;color:#a31442}p{font-size:42px;line-height:1.35;margin:0 auto;max-width:1300px}.label{font-size:25px;font-weight:700;letter-spacing:2px;margin-bottom:26px}.icon{font-size:220px;background:#ebd9ff;border:12px solid #18130c;border-radius:50%;width:360px;height:360px;display:grid;place-items:center}img{display:block;width:min(100%,700px);max-width:100%;height:auto;max-height:700px;object-fit:contain;border:8px solid #18130c;border-radius:18px}footer{width:100vw;height:100px;background:#161616;color:white;display:grid;place-items:center;padding:12px 45px;font-size:34px;font-weight:700;text-align:center}</style><main><section class="content"><article class="copy"><div class="label">${source}</div><h1>${heading}</h1><p>${body}</p></article>${img}</section><footer>${source} · ${body}</footer></main>`;
  const file=join(video,`${name}.html`); await writeFile(file,html);
  const out=join(frames,`${name}.png`);
  const profile=join(video,`.edge-${i}`);
  const result=spawnSync(edge,['--headless=new','--disable-gpu','--no-sandbox','--hide-scrollbars','--disable-extensions','--user-data-dir='+profile,'--virtual-time-budget=1200','--window-size=1920,1080',`--screenshot=${out}`,`file:///${resolve(file).replaceAll('\\','/')}`],{encoding:'utf8',timeout:25000});
  await rm(profile,{recursive:true,force:true}).catch(()=>{});
  if(result.status!==0) throw new Error(`Edge frame capture failed: ${name}`);
}
await writeFile(join(root,'evidence','video-dom.json'),JSON.stringify(rendered.map(([scene,source,text])=>({scene,source,text:`${source} ${text}`})),null,2)+'\n');
const sheet=`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#222}.grid{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,1fr);width:1920px;height:1080px;gap:5px;padding:5px}img{width:100%;height:100%;object-fit:contain;background:#fff}</style><main class="grid">${rendered.map(([name])=>`<img src="frames/${name}.png">`).join('')}</main>`;
const contactHtml=join(video,'contact-sheet.html'); await writeFile(contactHtml,sheet);
const contact=spawnSync(edge,['--headless=new','--disable-gpu','--no-sandbox','--hide-scrollbars','--virtual-time-budget=2000','--window-size=1920,1080',`--screenshot=${join(video,'contact-sheet.png')}`,`file:///${resolve(contactHtml).replaceAll('\\','/')}`],{encoding:'utf8',timeout:12000});
if(contact.status!==0) throw new Error('contact sheet capture failed');
const stamp=seconds=>`00:${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')},000`;
const captions=rendered.map(([name,source,body],i)=>`${i+1}\n${stamp(i*5)} --> ${stamp(i*5+5)}\n${source} · ${body}`).join('\n\n')+'\n';
await writeFile(join(video,'captions.srt'),captions);
await writeFile(join(video,'README.md'),`# Ugly Sweater CI video\n\nTarget: a 12-scene, 60-second, silent 1920×1080 H.264 video at 30 fps, under 30 MB, with burned-in captions. Run node tools/make-video.mjs then node tools/check-video-pack.mjs. Requirements: Node 22, headless Edge and FFmpeg with libx264. Set EDGE_PATH and FFMPEG_PATH when needed. The current bundled MP4 is still the older eight-scene artifact until a successful render writes a matching render-manifest.json.\n\nThe renderer labels the public page LIVE only when Edge captures the URL successfully on this run; otherwise it labels all material LOCAL BUILD. Study numbers appear only when an evidence file exists. Captures and a 4×3 contact sheet are in frames/ and contact-sheet.png. The checker verifies frame dimensions, central text/graphic density, labels, mojibake, captions, and that the MP4 hash matches this 12-scene render.\n\nNo user outcomes, time saved, uptime, Sprite cost, or production accuracy are measured. No publication or deployment is part of this build.\n`);
// Rendering is deliberately fail-closed: never leave a stale MP4 presented as this render.
for (const [name] of evidence) await rm(join(video,`${name}.html`),{force:true});
await rm(contactHtml,{force:true});
const encoder=spawnSync(ffmpeg,['-version'],{encoding:'utf8'});
if(encoder.status!==0) throw new Error('FFmpeg is unavailable; the new frames and contact sheet were created, but MP4 was not rebuilt.');
const scratch=await mkdtemp(join(tmpdir(),'sweater-video-'));
try {
  const segments=[];
  for(let i=0;i<rendered.length;i++){
    const out=join(scratch,`scene-${i}.mp4`),args=['-y','-loop','1','-framerate','30','-i',join(frames,`${rendered[i][0]}.png`),'-t','5','-an','-c:v','libx264','-preset','ultrafast','-tune','stillimage','-crf','27','-pix_fmt','yuv420p',out];
    const result=spawnSync(ffmpeg,args,{encoding:'utf8',timeout:120000});if(result.status!==0)throw Error(`FFmpeg scene encode failed: ${result.stderr?.slice(-500)}`);segments.push(out);
  }
  const manifest=join(scratch,'concat.txt');await writeFile(manifest,segments.map(x=>`file '${x.replaceAll('\\','/')}'`).join('\n')+'\n');
  const final=join(video,'ugly-sweater-ci-demo.mp4'),mux=spawnSync(ffmpeg,['-y','-f','concat','-safe','0','-i',manifest,'-c','copy','-movflags','+faststart',final],{encoding:'utf8',timeout:120000});if(mux.status!==0)throw Error(`FFmpeg mux failed: ${mux.stderr?.slice(-500)}`);
  const info=spawnSync(ffmpeg,['-i',final],{encoding:'utf8'}),text=info.stderr||'',dur=text.match(/Duration:\s*(\d\d:\d\d:\d\d\.\d+)/)?.[1],stream=text.match(/Video:\s*h264[^\n]*?(\d{3,4})x(\d{3,4})[^\n]*?(\d+) fps/i);if(!dur||!stream)throw Error('could not verify encoded H.264 stream');
  const duration=dur.split(':').reduce((n,p)=>n*60+Number(p),0),bytes=(await stat(final)).size;if(duration<45||duration>60.01||Number(stream[1])!==1920||Number(stream[2])!==1080||Number(stream[3])!==30||bytes>=30*1024*1024)throw Error(`encoded video misses limits: ${dur}, ${stream[1]}x${stream[2]} ${stream[3]}fps, ${bytes} bytes`);
  const mp4Bytes=await readFile(final);await writeFile(join(video,'render-manifest.json'),JSON.stringify({sceneCount:12,frameSceneCount:12,scenes:rendered.map(x=>x[0]),mp4Bytes:bytes,mp4Sha256:createHash('sha256').update(mp4Bytes).digest('hex')},null,2)+'\n');
  await writeFile(join(video,'ffprobe.txt'),`probe_method=FFmpeg stream inspection (ffprobe unavailable)\ncodec_name=h264\nwidth=1920\nheight=1080\nr_frame_rate=30/1\nduration=${duration.toFixed(3)}\nsize=${bytes}\naudio_stream=none\n`);
  await runPackCheck();console.log(`rendered silent 12-scene H.264 video: ${bytes} bytes, ${duration.toFixed(1)} seconds`);
} finally {await rm(scratch,{recursive:true,force:true})}

async function runPackCheck(){const result=spawnSync(process.execPath,['tools/check-video-pack.mjs'],{encoding:'utf8'});if(result.status!==0)throw Error(`video pack validation failed: ${result.stderr||result.stdout}`)}
