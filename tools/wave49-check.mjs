// SPDX-License-Identifier: MIT
import {readFile,stat} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),read=path=>readFile(resolve(root,path),'utf8');
const docs=['README.md','CONTRIBUTING.md','CHANGELOG.md','DEPLOY.md','docs/ARCHITECTURE.md','docs/SECURITY.md','docs/RESOURCE-BUDGET.md'];
for(const file of docs){const text=await read(file);for(const match of text.matchAll(/\[[^\]]+\]\(([^)#]+)(?:#[^)]+)?\)/g)){if(!/^https?:/i.test(match[1]))await stat(resolve(root,dirname(file),match[1]))}}
const workflow=await read('.github/workflows/test.yml'),actionLines=workflow.split(/\r?\n/).filter(line=>line.includes('uses:'));if(!/^name: Test/m.test(workflow)||!/^    container: node:22/m.test(workflow)||!workflow.includes('actions/checkout@v4')||!workflow.includes('pull_request:')||!workflow.includes('push:')||!workflow.includes('node --test')||actionLines.some(line=>!line.includes('actions/checkout@v4')))throw Error('CI workflow contract is invalid');
const pkg=JSON.parse(await read('package.json'));if(pkg.version!=='2.1.0')throw Error('package version mismatch');
for(const name of ['state','health','report','sweater','repo','version'])JSON.parse(await read(`docs/schemas/${name}.schema.json`));
const budget=await read('docs/RESOURCE-BUDGET.md');for(const phrase of ['1,000','requests/second','MiB','per source IP per hour','per app process per hour','not on a Fly Sprite','$1'])if(!budget.includes(phrase))throw Error(`resource budget missing ${phrase}`);
console.log('Wave 49 doc-check passed: local links, CI structure, six schemas, version and measured resource claims');
