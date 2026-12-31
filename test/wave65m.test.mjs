// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const packageRoot = existsSync('release/public/study.html') ? 'release' : '.';

test('release omits stale terminal test logs that contain unreadable control output', async () => {
  const source = await readFile('tools/build-release.mjs', 'utf8');
  assert.match(source, /Historical test logs include terminal glyphs/);
  const names = await readdir(join(packageRoot, 'evidence'));
  assert.deepEqual(names.filter(name => /^wave\d+.*\.txt$/i.test(name)), []);
});

test('release study copy is valid UTF-8 and clearly separates CI data from impact', async () => {
  const bytes = await readFile(join(packageRoot, 'public', 'study.html'));
  const html = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  assert.match(html, /CI score summarizes observed CI runs only/);
  assert.match(html, /No maintainer validation or developer outcomes have been recorded/);
  assert.doesNotMatch(html, /\uFFFD|Ãƒ|Ã‚/);
});
