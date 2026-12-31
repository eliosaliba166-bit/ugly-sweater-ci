// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

const asOf = new Date('2026-12-31T23:59:59Z');
const setup = (trial_id, overrides = {}) => ({ trial_id, repo: 'owner/repo', real: true, instruction_version: 'v1.1', start_date: '2026-12-30', ...overrides });
const task = trial_id => ({ trial_id, repo: 'owner/repo', real: true, instruction_version: 'v1.1', run_url: 'https://github.com/owner/repo/actions/runs/999', run_conclusion: 'failure', run_date: '2026-12-30', expected_check: 'unit', reported_check: 'unit', disposition: 'match' });

test('Impact 99-1: diagnosis output preserves submitted denominator when there are no usable outcomes', () => {
  const result = summarizeImpact({ diagnosis: [{}], asOf });
  assert.deepEqual([result.diagnosis.submitted_records, result.diagnosis.observations, result.diagnosis.excluded, result.diagnosis.status], [1, 0, 1, 'not measured']);
});

test('Impact 99-2: incomplete and stopped trials remain in the completion denominator', () => {
  const result = summarizeImpact({ asOf, setup: [
    setup('trial_0001', { completion_date: '2026-12-31' }),
    setup('trial_0002'),
    setup('trial_0003', { stopped_at_step: 'Knit now', reason: 'Could not continue' }),
  ] });
  assert.deepEqual([result.setup.submitted_records, result.setup.trials, result.setup.completed, result.setup.not_completed, result.setup.in_progress, result.setup.stopped, result.setup.completion_rate], [3, 3, 1, 2, 1, 1, 1 / 3]);
});

test('Impact 99-3: missing task results stay visible in the trial coverage denominator', () => {
  const result = summarizeImpact({ asOf, setup: [setup('trial_0001'), setup('trial_0002')], task_results: [task('trial_0001')] });
  assert.deepEqual([result.task_correctness.submitted_records, result.task_correctness.trials, result.task_correctness.matched, result.task_correctness.missing, result.task_correctness.coverage_rate], [1, 2, 1, 1, 0.5]);
});

test('Design 99-1: primary Knit action is explicitly named and cannot submit an enclosing form', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.match(html, /<button id="knit" type="button" aria-label="Knit now and refresh the CI results" aria-describedby="status">Knit now<\/button>/);
  assert.match(html, /\*:focus-visible\{outline:4px solid/);
});

test('Design 99-2: reduced-motion setting disables decorative animation', async () => {
  const html = await readFile('public/index.html', 'utf8');
  assert.match(html, /@media\(prefers-reduced-motion:reduce\)\{[^}]*animation:none!important/);
});

test('PM: both clean builders package this audit and updated impact summary', async () => {
  const [release, exported] = await Promise.all([readFile('tools/build-release.mjs', 'utf8'), readFile('tools/build-export.mjs', 'utf8')]);
  assert.match(release, /AUDIT-99M\.md/);
  assert.match(exported, /AUDIT-99M\.md/);
  assert.match(exported, /summarize-impact\.mjs/);
});
