// SPDX-License-Identifier: MIT
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
const root = process.cwd();
const source = resolve(root, 'release');
const target = resolve(root, 'export-repo');
const rel = relative(root, target);
if (!rel || rel.startsWith('..') || rel.includes(':')) throw new Error('export target escaped project root');
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const name of ['README.md', 'SUBMISSION.md', 'DEPLOY.md', 'RUNBOOK-MORNING.md', 'STATUS-FOR-OWNER.md', 'SCORE.md', 'AUDIT.md', 'AUDIT-60M.md', 'AUDIT-61M.md', 'AUDIT-62M.md', 'AUDIT-63M.md', 'AUDIT-67M.md', 'AUDIT-68M.md','AUDIT-69M.md','AUDIT-70M.md','AUDIT-71M.md','AUDIT-72M.md', 'AUDIT-73M.md', 'AUDIT-74M.md','AUDIT-75M.md', 'AUDIT-76M.md', 'AUDIT-78M.md', 'AUDIT-79M.md', 'AUDIT-80M.md', 'AUDIT-81M.md', 'AUDIT-82M.md', 'AUDIT-83M.md', 'AUDIT-84M.md', 'AUDIT-85M.md', 'AUDIT-86M.md', 'AUDIT-87M.md','AUDIT-88M.md', 'AUDIT-89M.md','AUDIT-91M.md', 'AUDIT-92M.md','AUDIT-93M.md', 'AUDIT-94M.md','AUDIT-95M.md', 'AUDIT-96M.md', 'AUDIT-98M.md', 'AUDIT-99M.md','AUDIT-100M.md', 'AUDIT-101M.md', 'AUDIT-102M.md','AUDIT-103M.md', 'HANDOFF.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'LICENSE', 'package.json', 'server.mjs', 'mock-gateway.mjs']) {
  try { await cp(join(source, name), join(target, name)); }
  catch (error) { if (error.code !== 'ENOENT' || !name.startsWith('AUDIT-')) throw error; }
}
await cp(join(source, '.github'), join(target, '.github'), { recursive: true });
for (const name of ['src', 'public', 'test', 'docs', 'scripts', 'fixtures', 'video']) await cp(join(source, name), join(target, name), { recursive: true });
await mkdir(join(target, 'tools'), { recursive: true });
await cp(join(source, 'evidence', 'scenarios.md'), join(target, 'evidence', 'scenarios.md'));
for (const name of ['build-export.mjs', 'build-release.mjs', 'audit-release.mjs', 'a11y-check.mjs', 'doc-check.mjs', 'wave49-check.mjs', 'load-local.mjs', 'capture-wave49.mjs', 'capture-wave50.mjs', 'capture-reveal.mjs', 'measure-live.mjs', 'make-wave50-sheets.mjs', 'scenarios.mjs', 'check-gateway.mjs', 'check-live.mjs', 'check-video-pack.mjs', 'make-video.mjs', 'capture-wave46-full-page.mjs', 'capture-wave47.mjs', 'capture-study.mjs', 'study.mjs', 'make-evidence.mjs', 'measure-monorepo.mjs', 'soak.mjs', 'summarize-impact.mjs', 'impact-review.mjs', 'summarize-impact.mjs', 'runbook-dry-run.mjs', 'tour.mjs']) await cp(join(source, 'tools', name), join(target, 'tools', name));
await cp(join(source, 'evidence', 'tour'), join(target, 'evidence', 'tour'), { recursive: true });
await cp(join(source, 'evidence', 'wave46'), join(target, 'evidence', 'wave46'), { recursive: true });
await cp(join(source, 'evidence', 'wave49'), join(target, 'evidence', 'wave49'), { recursive: true });
await cp(join(source, 'evidence', 'wave50'), join(target, 'evidence', 'wave50'), { recursive: true });
await cp(join(source, 'evidence', 'wave51m'), join(target, 'evidence', 'wave51m'), { recursive: true });
await cp(join(source, 'evidence', 'study'), join(target, 'evidence', 'study'), { recursive: true });
for (const name of ['perf.md', 'video-density.md', 'video-dom.json', 'wave8m-release-tests.txt', 'wave8m-export-tests.txt', 'wave9m-release-tests.txt', 'wave9m-export-tests.txt', 'wave11m-audit.txt', 'wave11m-release-focused.txt', 'wave11m-release-remainder.txt', 'wave11m-export-focused.txt', 'wave11m-export-remainder.txt', 'wave11m-release-tests.txt', 'wave11m-export-tests.txt', 'wave19m-release-tests.txt', 'wave19m-export-tests.txt', 'wave19m-audit.txt', 'wave19m-a11y.txt', 'wave20m-release-tests.txt', 'wave20m-export-tests.txt', 'wave20m-release-etag.txt', 'wave20m-export-etag.txt', 'wave20m-viewports.txt', 'wave26m-release-tests.txt', 'wave26m-export-tests.txt', 'wave27m-release-tests.txt', 'wave27m-release-doc-check.txt', 'wave27m-release-focused.txt', 'wave27m-export-focused.txt', 'wave29m-release-tests.txt', 'wave29m-export-tests.txt', 'wave30m-release-tests.txt', 'wave30m-export-tests.txt', 'wave30mr-release-tests.txt', 'wave30mr-export-tests.txt', 'wave31m-release-tests.txt', 'wave31m-export-tests.txt', 'wave31mr-release-tests.txt', 'wave31mr-export-tests.txt', 'wave32m-test-summary.txt', 'wave32mr-release-tests.txt', 'wave32mr-export-tests.txt', 'wave34m-release-tests.txt', 'wave34m-export-tests.txt', 'wave35m-release-tests.txt', 'wave35m-export-tests.txt', 'wave36m-focused.txt', 'wave36m-release-tests.txt', 'wave36m-export-tests.txt', 'wave37mr-release-tests.txt', 'wave37mr-export-tests.txt', 'wave38m-release-tests.txt', 'wave38m-export-tests.txt', 'wave62m-release-tests.txt', 'wave62m-export-tests.txt']) { try { await cp(join(source, 'evidence', name), join(target, 'evidence', name)); } catch (error) { if (error.code !== 'ENOENT') throw error; } }
const screens = join(target, 'evidence', 'screens');
await mkdir(screens, { recursive: true });
for (const name of ['viewport-390x844.png', 'viewport-1280x720.png', 'card.png']) await cp(join(source, 'evidence', name), join(screens, name));
let files = 0, bytes = 0;
async function walk(dir) { for (const entry of await readdir(dir, { withFileTypes: true })) { const path = join(dir, entry.name); if (entry.isDirectory()) await walk(path); else { files++; bytes += (await stat(path)).size; } } }
await walk(target);
console.log(`export-repo: ${files} files, ${bytes} bytes; no runtime data or dependencies`);






