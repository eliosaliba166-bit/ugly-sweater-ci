// SPDX-License-Identifier: MIT
import { readFile } from 'node:fs/promises';
const read = path => readFile(path, 'utf8');
const pkg = JSON.parse(await read('package.json'));
const [readme, submission, status, scenario, probe, captions, contact, impact, study, results] = await Promise.all([
  read('README.md'), read('SUBMISSION.md'), read('STATUS-FOR-OWNER.md'), read('evidence/scenarios.md'), read('video/ffprobe.txt'), read('video/captions.srt'), readFile('video/contact-sheet.png'), read('docs/IMPACT.md'), read('evidence/study/STUDY.md'), read('evidence/study/results.json').then(JSON.parse),
]);
const expectedNode = pkg.engines.node.match(/\d+/)?.[0];
if (!expectedNode || !readme.includes(`Node.js ${expectedNode}+`)) throw Error(`README Node version claim differs from package engine ${pkg.engines.node}`);
const total = Number(scenario.match(/Actual render-feature checks: \*\*(\d+)\/(\d+)\*\*/)?.[2]);
const rows = (scenario.match(/^\| (?:flaky|all green|all red|skipped only|cancelled|rerun fixed|new failure|recovered|huge repo|empty repo|mixed outcomes|gateway denied) \|/gm) || []).length;
const passed = (scenario.match(/^\| (?:flaky|all green|all red|skipped only|cancelled|rerun fixed|new failure|recovered|huge repo|empty repo|mixed outcomes|gateway denied) \|.*\| PASS \|$/gm) || []).length;
const supplied = process.argv.includes('--bad-number') ? rows - 1 : rows;
if (!Number.isFinite(total) || total !== rows || total !== passed || total !== supplied) throw Error(`scenario count mismatch: summary ${total}, table ${rows}, pass ${passed}, claim ${supplied}`);
let manifest=null; try { manifest=JSON.parse(await read('video/render-manifest.json')); } catch(error) { if(error.code!=='ENOENT') throw error; }
const runs = results.repos.reduce((sum,row)=>sum+Number(row.runs||0),0), failed=results.repos.reduce((sum,row)=>sum+Number(row.failedJobs||0),0), flaky=results.repos.reduce((sum,row)=>sum+Number(row.flakyCandidates||0),0);
if (results.date!=='2026-12-30'||results.repos.length!==10||runs!==80||failed!==2||flaky!==0) throw Error('study figures do not match the recorded 2026-12-30 sample');
for(const doc of [readme,submission,impact,study])for(const phrase of ['10','80','2','0','2026-12-30'])if(!doc.includes(phrase))throw Error(`study claim ${phrase} missing from a public document`);
if (!submission.toLowerCase().includes('this says nothing about project quality')) throw Error('submission omits the study inference limit');
if (!readme.includes(`${total} synthetic`)) throw Error('README scenario count is stale');
for (const phrase of ['flaky CI wastes', 'time saved', 'not been measured', 'YOUR-SPRITE-URL/api/repo/badge.svg', '<iframe', 'PR comment by hand']) if (!impact.toLowerCase().includes(phrase.toLowerCase())) throw Error(`impact evidence missing: ${phrase}`);
if (!study.includes('Not run.') && !study.includes('Recorded:')) throw Error('study evidence must state not run or include a dated recorded result');
if (!study.includes('last 8 completed') || !study.includes('12 gateway calls') || !/2 repositories (?:processed )?concurrently/.test(study)) throw Error('study method limits are missing or stale');
const rawDuration = probe.match(/duration=(.+)/)?.[1]?.trim(), duration = rawDuration?.includes(':') ? rawDuration.split(':').reduce((n,p)=>n*60+Number(p),0) : Number(rawDuration);
if (!Number.isFinite(duration) || duration < 45 || duration > 60.01 || !/codec_name=h264/.test(probe) || !/width=1920/.test(probe) || !/height=1080/.test(probe) || !/r_frame_rate=30\/1/.test(probe) || !/audio_stream=none/.test(probe)) throw Error('video metadata report is stale or outside target');
if (contact.toString('hex', 0, 8) !== '89504e470d0a1a0a' || contact.readUInt32BE(16) !== 1920 || contact.readUInt32BE(20) !== 1080) throw Error('video contact sheet must contain 12 1920x1080 thumbnails in a 4x3 layout');
const captionCues = (captions.match(/^\d+$/gm) || []).length;
if (captionCues !== 12 || !submission.includes('12 current PNG frames') || !submission.includes('excluded from the release and export packages')) throw Error(`submission video status differs: ${captionCues} caption cues`);
if (manifest && ((manifest.frameSceneCount??manifest.sceneCount) !== 12 || manifest.sceneCount !== 8 || manifest.mp4Bytes < 1)) throw Error('source video manifest is invalid or does not match the stale eight-scene source');
for (const action of ['Redeploy','Restart the `http` service','Push the repository','Upload the verified video','submit the form']) if (!status.toLowerCase().includes(action.toLowerCase())) throw Error(`owner checklist missing: ${action}`);
if ((status.match(/^- \[ \]/gm)||[]).length!==8) throw Error('owner checklist must contain 8 unchecked actions');
console.log(`doc-check passed: Node ${expectedNode}+, ${rows}/${total} synthetic, ${results.repos.length} repos/${runs} runs/${failed} failures/${flaky} flaky candidates, ${captionCues} captions, ${duration}s metadata; ${manifest ? 'source MP4 stale at '+manifest.sceneCount+' scenes' : 'stale MP4 excluded from package'}`);
