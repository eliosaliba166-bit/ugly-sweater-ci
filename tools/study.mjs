// SPDX-License-Identifier: MIT
import { mkdir, writeFile } from 'node:fs/promises';
import { lookupPublicRepo } from '../src/public-repo.mjs';
import { healthScore, sizeForScore } from '../src/health.mjs';
import { makeSweater } from '../src/sweater.mjs';

export const DEFAULT_REPOS = ['vercel/next.js','facebook/react','nodejs/node','pytorch/pytorch','microsoft/vscode','rust-lang/rust','django/django','home-assistant/core','kubernetes/kubernetes','golang/go'];
export const studyPlan = (repos = DEFAULT_REPOS) => ({ repos, completedRunsPerRepo: 8, concurrency: 2, network: 'read-only GitHub gateway', dryRun: true });

export async function runStudy({ repos = DEFAULT_REPOS, lookup = lookupPublicRepo, date = new Date().toISOString().slice(0,10), output = 'evidence/study' } = {}) {
  const queue = [...repos], rows = [];
  const worker = async () => { while (queue.length) { const repo = queue.shift(), started=Date.now(); try {
    const data = await lookup(repo, { study: true, maxCalls: 12 });
    const runs = (data.runs || []).slice(0,8), jobs = data.jobs || 0;
    const failedJobs = data.failures?.length || 0, flaky = data.flaky?.length || 0, skipped = data.skipped?.length || 0;
    // Public study scores describe failures and flaky candidates only.
    const score = runs.length ? healthScore({ failing: failedJobs, flaky }) : null;
    rows.push({ repo, status: runs.length ? 'measured' : 'no-actions', runs: runs.length, jobsAnalysed: jobs, failedJobs, flakyCandidates: flaky, skipped, healthScore: score, size: score === null ? 'unmeasured' : sizeForScore(score).tag, apiCallsMade: data.calls?.length || 0, latencyMs: Date.now()-started, thumbnail: makeSweater({commit:repo,failures:(data.failures||[]).slice(0,8),flaky:(data.flaky||[]).slice(0,8),skipped:(data.skipped||[]).slice(0,8),green:data.green}) });
  } catch (error) { rows.push({ repo, status: error.status === 403 ? 'forbidden' : error.status === 404 ? 'not-found' : error.status === 429 ? 'rate-limited' : 'error', error: String(error.message||'').slice(0,180), runs: 0, jobsAnalysed: 0, failedJobs: 0, flakyCandidates: 0, skipped: 0, healthScore: null, size: 'unmeasured', apiCallsMade: error.callsMade || 0, latencyMs: Date.now()-started, thumbnail: makeSweater({commit:repo}) }); } } };
  await Promise.all([worker(), worker()]); rows.sort((a,b) => repos.indexOf(a.repo)-repos.indexOf(b.repo));
  const result = { recorded: true, live: false, date, method: 'Read-only public GitHub Actions gateway study; up to the last 8 completed runs per repository, at most 12 gateway calls per repository, 2 repositories processed concurrently.', limits: ['Small sample: 10 selected public repositories.', 'Last 8 completed runs only.', 'A flaky candidate is not proof of a flaky test.', 'No maintainer validation.', 'Local result is recorded, not live.'], repos: rows };
  await mkdir(output, { recursive: true }); await writeFile(`${output}/results.json`, JSON.stringify(result, null, 2)+'\n'); await writeFile(`${output}/STUDY.md`, studyMarkdown(result)); return result;
}
export function studyMarkdown(r) { return `# CI seasons study\n\nRecorded: ${r.date} (not live). ${r.repos.length} selected repositories, ${r.repos.reduce((n,x)=>n+x.runs,0)} completed runs.\n\nMethod: ${r.method}\n\nPublic view formula: failures and flaky candidates only; skipped jobs are not penalized.\n\n| Repository | Status | Runs | Jobs analysed | Failed jobs | Flaky candidates | Skipped | Public CI score | API calls | Latency (ms) |\n|---|---|---:|---:|---:|---:|---:|---:|---:|---:|\n${r.repos.map(x=>`| ${x.repo} | ${x.status} | ${x.runs} | ${x.jobsAnalysed} | ${x.failedJobs} | ${x.flakyCandidates} | ${x.skipped} | ${x.healthScore===null?'unmeasured':x.healthScore} | ${x.apiCallsMade} | ${x.latencyMs} |`).join('\n')}\n\nLimits: ${r.limits.join(' ')} Nothing here rates project quality; a flaky candidate is not proof and no maintainer validation was performed.\n`; }
if (process.argv[1] && new URL(import.meta.url).pathname.toLowerCase().endsWith(process.argv[1].replaceAll('\\','/').toLowerCase())) {
  const configured=process.argv.find(arg=>arg.startsWith('--repos='))?.slice('--repos='.length),repos=configured?configured.split(',').map(x=>x.trim()).filter(Boolean):DEFAULT_REPOS;
  if (process.argv.includes('--dry-run')) console.log(JSON.stringify(studyPlan(repos), null, 2));
  else { const r = await runStudy({repos}); console.log(`Recorded ${r.repos.length} repositories to evidence/study/results.json and STUDY.md (not live).`); }
}
