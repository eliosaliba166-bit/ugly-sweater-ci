// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRepo } from '../src/gateway.mjs';

test('gateway call budget completes the bounded 20-commit annotation scan', async () => {
  const shas = Array.from({ length: 20 }, (_, index) => `sha-${index}`);
  let requests = 0;
  const fetcher = async url => {
    requests++;
    const parsed = new URL(url);
    const path = parsed.pathname;
    let nextPage = 0;
    let data;
    if (path.endsWith('/actions/runs')) {
      const page = Number(parsed.searchParams.get('page') || 1);
      data = { workflow_runs: shas.slice((page - 1) * 7, page * 7).map((head_sha, index) => ({ id: (page - 1) * 7 + index + 1, head_sha, conclusion: 'failure' })) };
      if (page < 3) nextPage = page + 1;
    } else if (path.includes('/check-runs/')) {
      data = { annotations: [{ title: 'assertion', message: 'expected success' }] };
    } else {
      const sha = shas.find(item => path.includes(`/commits/${item}/`));
      data = { check_runs: [{ id: shas.indexOf(sha) + 1, name: 'test', conclusion: 'failure' }] };
    }
    return { ok: true, status: 200, headers: { get: name => name === 'link' && nextPage ? `<http://gateway.test/v1/gateway/github/fixture/repos/owner/repo/actions/runs?page=${nextPage}>; rel="next"` : null }, json: async () => data };
  };
  const result = await fetchRepo({ base: 'http://gateway.test/v1/gateway', connection: 'fixture', repo: 'owner/repo', fetcher });
  assert.equal(result.runs.length, 20);
  assert.equal(result.failures.length, 20);
  assert.equal(requests, 43);
  assert.equal(result.calls.length, requests);
});
