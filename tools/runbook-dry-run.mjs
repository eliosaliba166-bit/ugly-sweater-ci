// SPDX-License-Identifier: MIT
import { readFile } from 'node:fs/promises';
const doc = await readFile(new URL('../RUNBOOK-MORNING.md', import.meta.url), 'utf8');
const commands = doc.split(/\r?\n/).filter(line => line.startsWith('PS> ')).map(line => line.slice(4));
if (commands.length < 15) throw new Error(`expected deployment, rollback and destroy commands; got ${commands.length}`);
for (const line of commands) if (/;/.test(line)) throw new Error(`multiple PowerShell statements on one line: ${line}`);
for (const required of ['fly sprites create', 'fly sprites file push', 'fly sprites services register', '--url-auth public', 'api/health', 'check-gateway.mjs', 'GITHUB_CONNECTION_ID=$env:GITHUB_CONNECTION_ID', 'SWEATER_REPO=$env:SWEATER_REPO', 'fly sprites destroy', 'Compress-Archive']) if (!commands.some(line => line.includes(required))) throw new Error(`missing command: ${required}`);
console.log(`DRY RUN: ${commands.length} PowerShell commands; no commands executed`);
for (const command of commands) console.log(command);
