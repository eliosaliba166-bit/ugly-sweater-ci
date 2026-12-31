// SPDX-License-Identifier: MIT
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, resolve, dirname, relative } from 'node:path';

const root = resolve(process.argv[2] || 'release');
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else files.push(path);
  }
}
await walk(root);
const forbidden = [
  new RegExp(['gh', 'p_', '[A-Za-z0-9]{30,}'].join('')),
  new RegExp(['github', '_pat_', '[A-Za-z0-9_]{30,}'].join('')),
  new RegExp(['fm', '2_', '[A-Za-z0-9_]+'].join('')),
  new RegExp(['Be', 'arer\\s+\\S+'].join('')),
  new RegExp(['s', 'k-', '[A-Za-z0-9_-]{10,}'].join('')),
  new RegExp(['[a-f0-9]', '{40}'].join(''), 'i'),
];
const banned = /\b(?:revolutionary|seamless|leverage|game-changing|unlock|empower|damn|hell|crap|idiot|stupid|moron|Alice|Bob|John|Jane)\b/i;
const errors = [];
let links = 0;
const dynamicRoutes = new Set(['/','/api/report.md','/api/sweater.svg','/api/state.json','/api/history','/api/decisions.json','/api/decisions.md','/badge.svg','/embed']);
const publicAssets = new Set(['/tokens.css','/repo-search.css','/repo-search.js','/wave51.css']);
for (const file of files) {
  const ext = extname(file).toLowerCase();
  const body = await readFile(file, 'utf8');
  const relativePath = relative(root, file).replaceAll('\\', '/');
  if ((ext === '.md' || ext === '.html') && /[\uFFFD]|\u00C3.|\u00C2.|\u00E2[\u0080-\u00BF]{1,2}/.test(body)) errors.push(`malformed text encoding in ${relativePath}`);
  let credentialScan = body;
  if (relativePath.startsWith('fixtures/real/') || relativePath === 'evidence/video-dom.json') {
    try {
      const fixtureText = relativePath === 'evidence/video-dom.json'
        ? await readFile(join(root, 'fixtures/real/runs.json'), 'utf8')
        : body;
      const fixture = JSON.parse(fixtureText), publicShas = [];
      const collect = (value, key = '') => {
        if (typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value) && ['head_sha', 'tree_id', 'id'].includes(key)) publicShas.push(value);
        else if (Array.isArray(value)) for (const item of value) collect(item, key);
        else if (value && typeof value === 'object') for (const [name, item] of Object.entries(value)) collect(item, name);
      };
      collect(fixture);
      const shapeOk = relativePath === 'evidence/video-dom.json' || (relativePath.endsWith('runs.json') ? Array.isArray(fixture.workflow_runs) : Array.isArray(fixture.jobs));
      if (shapeOk) for (const sha of new Set(publicShas)) credentialScan = credentialScan.replaceAll(sha, '');
      else errors.push(`invalid recorded GitHub fixture shape in ${relativePath}`);
    } catch { errors.push(`invalid recorded GitHub fixture JSON in ${relativePath}`); }
  }
  if (relativePath === 'video/render-manifest.json') {
    try {
      const manifest = JSON.parse(body);
      const video = await readFile(join(root, 'video/ugly-sweater-ci-demo.mp4'));
      const digest = createHash('sha256').update(video).digest('hex');
      if (manifest.mp4Sha256 === digest && manifest.mp4Bytes === video.byteLength) credentialScan = credentialScan.replace(manifest.mp4Sha256, '');
      else errors.push('video render manifest does not match bundled MP4');
    } catch { errors.push('invalid video render manifest or missing bundled MP4'); }
  }
  for (const pattern of forbidden) if (pattern.test(credentialScan)) errors.push(`credential pattern in ${relativePath}`);
  if (['.mjs', '.js'].includes(ext) && !body.slice(0, 300).includes('SPDX-License-Identifier: MIT')) errors.push(`missing MIT header in ${file.slice(root.length + 1)}`);
  if (['README.md', 'SUBMISSION.md', 'DEPLOY.md', 'RUNBOOK-MORNING.md'].includes(file.slice(root.length + 1)) && banned.test(body)) errors.push(`banned language in ${file.slice(root.length + 1)}`);
  if (ext === '.md') for (const match of body.matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1].trim().replace(/^<|>$/g, '');
    if (!target || target.startsWith('#') || /^https?:/i.test(target)) continue;
    links++;
    try { await readFile(resolve(dirname(file), target.split('#')[0])); }
    catch { errors.push(`broken local link in ${file.slice(root.length + 1)}: ${target}`); }
  }
  if (ext === '.html') {
    const ids = new Set([...body.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]));
    for (const match of body.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
      const raw = match[1].trim();
      if (!raw || /^(?:https?:|data:|mailto:|tel:|javascript:)/i.test(raw)) continue;
      let pathname, hash;
      try { const url = new URL(raw, 'http://release.local'); pathname = decodeURIComponent(url.pathname); hash = decodeURIComponent(url.hash.slice(1)); }
      catch { errors.push(`invalid HTML link in ${file.slice(root.length + 1)}: ${raw}`); continue; }
      if (hash && (!pathname || pathname === '/' || pathname === `/${file.slice(root.length + 1)}`) && !ids.has(hash)) errors.push(`broken HTML anchor in ${file.slice(root.length + 1)}: #${hash}`);
      if (!pathname || pathname === '/' || dynamicRoutes.has(pathname) || pathname.startsWith('/api/history/')) { links++; continue; }
      const publicPath = pathname === '/study' ? '/public/study.html' : publicAssets.has(pathname) ? `/public${pathname}` : pathname;
      const target = pathname.startsWith('/') ? resolve(root, `.${publicPath}`) : resolve(dirname(file), pathname);
      const rel = relative(root, target);
      if (!rel || rel.startsWith('..') || rel.includes(':')) { errors.push(`HTML link escapes release in ${file.slice(root.length + 1)}: ${raw}`); continue; }
      links++;
      try { await readFile(target); } catch { errors.push(`broken HTML link in ${file.slice(root.length + 1)}: ${raw}`); }
    }
  }
}
if (errors.length) {
  console.error(errors.slice(0, 30).join('\n'));
  process.exit(1);
}
console.log(`release audit passed: ${files.length} files, ${links} local links, 0 secret patterns, 0 missing headers, 0 banned-language findings`);
