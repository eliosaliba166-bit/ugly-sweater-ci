// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchRepo } from '../src/gateway.mjs';
import { createAgent } from '../src/agent.mjs';
import { TOUR_CAPTURE_NAMES } from '../tools/tour.mjs';

test('optional annotation 404 is counted without marking the good cycle failed', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-optional-annotation-'));
  const fetcher = async url => {
    const path = new URL(url).pathname;
    let status = 200, data = {};
    if (path.endsWith('/actions/runs')) data = { workflow_runs: [{ id: 7, head_sha: 'sha-7', conclusion: 'failure' }] };
    else if (path.includes('/commits/sha-7/check-runs')) data = { check_runs: [{ id: 9, name: 'build', conclusion: 'failure' }] };
    else if (path.includes('/check-runs/9/annotations')) status = 404;
    else assert.fail(`unexpected gateway path ${path}`);
    return { ok: status >= 200 && status < 300, status, headers: { get: () => null }, json: async () => data };
  };
  try {
    const agent = createAgent({ dir, fetcher: () => fetchRepo({ base: 'http://gateway.test/v1/gateway', connection: 'fixture', repo: 'owner/annotation-404', fetcher }), logger: { info() {}, error() {} } });
    assert.equal(await agent.poll(), true);
    const state = agent.get();
    assert.equal(state.gatewayState, 'reachable');
    assert.equal(state.lastError, null);
    assert.equal(state.data.optionalMissing, 1);
    assert.equal(state.data.failures.length, 1);
    assert.equal(state.data.failures[0].name, 'build');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('Wave 45 audit, five gap regressions, and current tour evidence ship together', async () => {
  const [audit, releaseBuilder, exportBuilder] = await Promise.all([
    readFile('AUDIT.md', 'utf8'),
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(audit, /Wave 64M hostile audit/);
  assert.match(audit, /current Sprite state is not verified/);
  assert.match(audit, /Remaining doubt:/);
  assert.match(releaseBuilder, /AUDIT\.md/);
  assert.match(exportBuilder, /AUDIT\.md/);
  assert.match(releaseBuilder, /wave45m-release-tests\.txt/);
  assert.match(releaseBuilder, /wave45m-export-tests\.txt/);
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of TOUR_CAPTURE_NAMES) {
    const caption = await readFile(`evidence/tour/${name}.caption.txt`, 'utf8');
    assert.match(caption, /local|recorded|fixture/i, `${name} states its evidence limit`);
  }
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720]]) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.equal(metrics.width, width);
    assert.equal(metrics.height, height);
    assert.equal(metrics.imageLoaded, true);
    assert.equal(metrics.sweaterVisible, true);
    assert.ok(metrics.documentWidth <= width);
  }
});

test('Wave 45Mr full-suite logs remain workspace-only in both builders', async () => {
  const [releaseBuilder, exportBuilder] = await Promise.all([
    readFile('tools/build-release.mjs', 'utf8'),
    readFile('tools/build-export.mjs', 'utf8'),
  ]);
  assert.match(releaseBuilder, /wave45mr-release-tests\.txt/);
  assert.match(releaseBuilder, /wave45mr-export-tests\.txt/);
  assert.doesNotMatch(exportBuilder, /wave45mr-(?:release|export)-tests\.txt/);

});
