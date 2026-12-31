// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseCsv, summarizeImpact } from '../tools/summarize-impact.mjs';

test('empty impact records stay explicitly unmeasured', () => {
  const result = summarizeImpact();
  assert.match(result.reviewed_as_of, /^\d{4}-\d\d-\d\dT/);
  assert.equal(result.verification, 'not independently verified');
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.diagnosis.excluded, 0);
  assert.equal(result.diagnosis.median_minutes, null);
  assert.equal(result.setup.completed, 0);
  assert.equal(result.setup.completion_rate, null);
  assert.equal(result.coverage.comparisons, 0);
  assert.equal(result.coverage.excluded, 0);
  assert.equal(result.coverage.mismatch_rate, null);
});

test('owner measurement templates create blank schemas without claiming observations', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'sweater-impact-templates-'));
  try {
    const init = spawnSync(process.execPath, ['tools/summarize-impact.mjs', '--init-templates', directory], { encoding: 'utf8' });
    assert.equal(init.status, 0, init.stderr);
    assert.match(init.stdout, /blank diagnosis, setup, exclusions, coverage, and task_results CSV templates/);
    const schemas = {
      diagnosis: ['repo', 'run_url', 'real', 'run_conclusion', 'run_date', 'first_seen_at', 'check_opened_at', 'elapsed_minutes'],
      setup: ['trial_id', 'repo', 'real', 'instruction_version', 'cohort', 'start_date', 'completion_date', 'stopped_at_step', 'reason'],
      exclusions: ['repo', 'date', 'reason'],
      coverage: ['repo', 'run_url', 'real', 'run_conclusion', 'run_date', 'failures', 'flaky', 'skipped', 'checks_compared', 'mismatches', 'review_notes'],
      task_results: ['trial_id', 'repo', 'real', 'instruction_version', 'run_url', 'run_conclusion', 'run_date', 'expected_check', 'reported_check', 'disposition'],
    };
    for (const [name, header] of Object.entries(schemas)) {
      const records = parseCsv(await readFile(join(directory, `${name}.csv`), 'utf8'));
      assert.deepEqual(records.headers, header);
      assert.equal(records.length, 0);
      const summary = spawnSync(process.execPath, ['tools/summarize-impact.mjs', name, join(directory, `${name}.csv`)], { encoding: 'utf8' });
      assert.equal(summary.status, 0, summary.stderr);
      const output = JSON.parse(summary.stdout);
      assert.equal(name === 'task_results' ? output.task_correctness.status : output[name].status, 'not measured');
    }
    const repeated = spawnSync(process.execPath, ['tools/summarize-impact.mjs', '--init-templates', directory], { encoding: 'utf8' });
    assert.notEqual(repeated.status, 0);
    assert.match(repeated.stderr, /refusing to overwrite/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('summary records the exact review instant and preserves it through the CLI', async () => {
  const asOf = new Date('2026-12-30T18:25:00+02:00');
  assert.equal(summarizeImpact({ asOf }).reviewed_as_of, '2026-12-30T16:25:00.000Z');
  const dir = await mkdtemp(join(tmpdir(), 'sweater-impact-test-'));
  try {
    const file = join(dir, 'records.json');
    await writeFile(file, JSON.stringify({ diagnosis: [{ real: true, repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/93', run_conclusion: 'failure', run_date: '2026-12-31', first_seen_at: '2026-12-31T10:00:00Z', check_opened_at: '2026-12-31T10:04:00Z', elapsed_minutes: 4 }] }));
    const run = spawnSync(process.execPath, ['tools/summarize-impact.mjs', '--as-of', asOf.toISOString(), file], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const summary = JSON.parse(run.stdout);
    assert.equal(summary.reviewed_as_of, asOf.toISOString());
    assert.equal(summary.diagnosis.observations, 0, 'historical CLI cutoff must exclude future observations');
    assert.equal(summary.diagnosis.excluded, 1);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('CLI rejects ambiguous date-only review cutoffs', async () => {
  const run = spawnSync(process.execPath, ['tools/summarize-impact.mjs', '--as-of', '2026-12-30'], { encoding: 'utf8' });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /ISO 8601 timestamp with timezone/);
});

test('future-dated diagnosis, setup, and coverage records are excluded against an explicit review date', () => {
  const base = { real: true, repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/92', run_conclusion: 'failure', run_date: '2026-12-31', first_seen_at: '2026-12-31T10:00:00Z', check_opened_at: '2026-12-31T10:04:00Z', elapsed_minutes: 4 };
  const result = summarizeImpact({
    asOf: new Date('2026-12-30T23:59:59Z'),
    diagnosis: [base],
    setup: [{ trial_id: 'trial_0092', real: true, repo: 'owner/repo', instruction_version: '2026-12-31 v1', start_date: '2026-12-31', completion_date: '2026-12-31' }],
    coverage: [{ real: true, repo: 'owner/repo', run_url: base.run_url, run_conclusion: 'failure', run_date: '2026-12-31', failures: 1, flaky: 0, skipped: 0, checks_compared: 1, mismatches: 0, review_notes: 'A sufficiently detailed review.' }],
  });
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 1);
  assert.equal(result.setup.trials, 0);
  assert.equal(result.setup.excluded, 1);
  assert.equal(result.coverage.comparisons, 0);
  assert.equal(result.coverage.excluded, 1);
});

test('invalid review date is rejected instead of silently weakening evidence checks', () => {
  assert.throws(() => summarizeImpact({ asOf: '2026-12-30' }), /asOf must be a valid Date/);
});

test('diagnosis timestamps after the review instant are excluded even when the run date is current', () => {
  const row = { real: true, repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/93', run_conclusion: 'failure', run_date: '2026-12-30', first_seen_at: '2026-12-30T10:00:00Z', check_opened_at: '2026-12-31T10:04:00Z', elapsed_minutes: 1444 };
  const result = summarizeImpact({ asOf: new Date('2026-12-30T23:59:59Z'), diagnosis: [row] });
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 1);
});

test('setup starts and completions after the review date cannot raise the trial rate', () => {
  const row = { trial_id: 'trial_0094', real: true, repo: 'owner/repo', instruction_version: '2026-12-31 v1', start_date: '2026-12-31', completion_date: '2026-12-31' };
  const result = summarizeImpact({ asOf: new Date('2026-12-30T23:59:59Z'), setup: [row] });
  assert.deepEqual(result.setup, { submitted_records: 1, trials: 0, excluded: 1, invalid: 1, duplicates: 0, ambiguous: 0, completed: 0, not_completed: 0, in_progress: 0, stopped: 0, stopped_by_step: {}, completion_rate: null, by_repo: {}, by_repo_and_instruction_version: {}, matched_comparisons: [], comparison_status: 'not measured', status: 'not measured' });
});

test('impact rows require an observed failed run, matching run date, and setup instruction version', () => {
  const diagnosis = { real: true, repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/90', run_conclusion: 'failure', run_date: '2026-12-28', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 };
  const setup = { trial_id: 'trial_0090', real: true, repo: 'owner/repo', instruction_version: '2026-12-30 v1', start_date: '2026-12-28', completion_date: '2026-12-29' };
  const result = summarizeImpact({ diagnosis: [diagnosis, { ...diagnosis, run_conclusion: 'success' }, { ...diagnosis, run_date: '2026-12-27' }, { ...diagnosis, first_seen_at: 1766916000000 }], setup: [setup, { ...setup, trial_id: 'trial_0091', instruction_version: '' }] });
  assert.equal(result.diagnosis.observations, 1);
  assert.equal(result.diagnosis.excluded, 3);
  assert.equal(result.setup.trials, 1);
  assert.equal(result.setup.excluded, 1);
});

test('diagnosis URLs are canonical and repo matching follows GitHub case-insensitivity', () => {
  const base = { real: true, repo: 'Owner/Repo', run_url: 'https://github.com/owner/repo/actions/runs/90', run_conclusion: 'failure', run_date: '2026-12-28', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:30Z', elapsed_minutes: 5 };
  const result = summarizeImpact({ diagnosis: [base, { ...base, run_url: ` ${base.run_url}` }, { ...base, run_url: `${base.run_url} ` }, { ...base, elapsed_minutes: 4.5 }] });
  assert.equal(result.diagnosis.observations, 1);
  assert.equal(result.diagnosis.excluded, 3);
  assert.equal(result.diagnosis.median_minutes, 5);
});

test('real record rows produce diagnosis median, completed setup count, and coverage mismatches', () => {
  const result = summarizeImpact({
    diagnosis: [
      { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/40', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: '4' },
      { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/41', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:10:00Z', elapsed_minutes: '10' },
      { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/42', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:01:00Z', elapsed_minutes: '' },
      { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/43', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:01:00Z', elapsed_minutes: 'invalid' },
    ],
    setup: [{ trial_id: 'trial_0001', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-28', completion_date: '2026-12-29' }, { trial_id: 'trial_0002', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-02-29', completion_date: '2026-03-01' }, { trial_id: 'trial_0003', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '', stopped_at_step: '3', reason: 'Connector access missing' }],
    coverage: [{ real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/42', failures: 3, flaky: 1, skipped: 2, checks_compared: 8, mismatches: 1, review_notes: 'Build expected failure; lint passed.' }, { real: false, run_url: 'fixture', failures: 3, flaky: 1, skipped: 2, checks_compared: 8, mismatches: 0 }],
  });
  assert.equal(result.diagnosis.observations, 2);
  assert.deepEqual(result.diagnosis.by_repo, { 'owner/repo': { records: 2, median_minutes: 7 } });
  assert.equal(result.setup.trials, 2);
  assert.equal(result.setup.excluded, 1);
  assert.equal(result.setup.completed, 1);
  assert.equal(result.setup.completion_rate, 1 / 2);
  assert.equal(result.setup.stopped, 1);
  assert.deepEqual(result.setup.stopped_by_step, { '3': 1 });
  assert.deepEqual(result.setup.by_repo['owner/repo'], { trials: 2, completed: 1, in_progress: 0, stopped: 1, completion_rate: 1 / 2, stopped_by_step: { '3': 1 } });
  assert.equal(result.coverage.checks_compared, 8);
  assert.equal(result.coverage.mismatches, 1);
  assert.equal(result.coverage.mismatch_rate, 1 / 8);
  assert.equal(result.coverage.status, 'records supplied; not independently verified');
});

test('coverage requires a dated failed run and rejects fixture URLs', () => {
  const row = { real: true, repo: 'owner/repo', run_conclusion: 'failure', run_date: '2026-12-28', failures: 1, flaky: 0, skipped: 0, checks_compared: 1, mismatches: 0, review_notes: 'Build expected failure; lint passed.' };
  const result = summarizeImpact({ coverage: [
    { ...row, run_url: 'fixture' },
    { ...row, run_url: 'https://example.test/actions/runs/42' },
    { ...row, run_url: 'https://github.com/owner/repo/blob/actions/runs/42' },
    { ...row, run_url: 'https://github.com/actions/runs/42' },
    { ...row, run_url: 'https://github.com/owner/repo/actions/runs/42/' },
    { ...row, run_url: 'https://github.com/owner/repo/actions/runs/43', run_conclusion: 'success' },
    { ...row, run_url: 'https://github.com/owner/repo/actions/runs/44', run_date: '2026-02-30' },
    { ...row, run_url: 'https://github.com/owner/repo/actions/runs/42' },
  ] });
  assert.equal(result.coverage.comparisons, 1);
  assert.equal(result.coverage.checks_compared, 1);
  assert.equal(result.coverage.excluded, 7);
});

test('coverage CSV schema includes failed-run status and date', async () => {
  const guide = await readFile(new URL('../docs/ADOPT.md', import.meta.url), 'utf8');
  assert.match(guide, /repo,run_url,real,run_conclusion,run_date,failures,flaky,skipped,checks_compared,mismatches,review_notes/);
  assert.match(guide, /nearest whole minute/i);
  assert.match(guide, /leave completion, stopped step, and reason blank while it is still in progress/i);
});

test('coverage deduplicates identical case variants and excludes conflicting reviews as ambiguous', () => {
  const row = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/42', failures: 1, flaky: 0, skipped: 0, checks_compared: 10, mismatches: 1, review_notes: 'Build expected failure; lint passed.' };
  const exact = summarizeImpact({ coverage: [row, { ...row, run_url: 'https://github.com/OWNER/REPO/actions/runs/42' }] });
  assert.equal(exact.coverage.comparisons, 1);
  assert.equal(exact.coverage.duplicates, 1);
  assert.equal(exact.coverage.ambiguous, 0);
  const result = summarizeImpact({ coverage: [row, { ...row, run_url: 'https://github.com/OWNER/REPO/actions/runs/42', mismatches: 0 }] });
  const reversed = summarizeImpact({ coverage: [{ ...row, run_url: 'https://github.com/OWNER/REPO/actions/runs/42', mismatches: 0 }, row] });
  assert.equal(result.coverage.comparisons, 0);
  assert.equal(result.coverage.excluded, 2);
  assert.equal(result.coverage.duplicates, 1);
  assert.equal(result.coverage.ambiguous, 1);
  assert.equal(result.coverage.mismatch_rate, null);
  assert.deepEqual(result.coverage, reversed.coverage);
});

test('diagnosis counts a run once and rejects credentialed or decorated run URLs', () => {
  const url = 'https://github.com/owner/repo/actions/runs/42';
  const result = summarizeImpact({ diagnosis: [
    { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: url, first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 },
    { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: `${url}/?view=all`, first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:08:00Z', elapsed_minutes: 8 },
    { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://user@github.com/owner/repo/actions/runs/43', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:05:00Z', elapsed_minutes: 5 },
  ] });
  assert.equal(result.diagnosis.observations, 1);
  assert.equal(result.diagnosis.excluded, 2);
  assert.equal(result.diagnosis.median_minutes, 4);
});

test('impact inputs reject alternate GitHub ports and implausible elapsed durations', () => {
  const result = summarizeImpact({ diagnosis: [
    { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com:8443/owner/repo/actions/runs/50', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 },
    { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/51', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 5256001 },
  ] });
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 2);
  assert.equal(result.diagnosis.status, 'not measured');
});

test('diagnosis requires timezone timestamps that agree with elapsed minutes and the named repository', () => {
  const base = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/80', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 };
  const result = summarizeImpact({ diagnosis: [base, { ...base, run_url: 'https://github.com/other/repo/actions/runs/81' }, { ...base, run_url: 'https://github.com/owner/repo/actions/runs/82', elapsed_minutes: 9 }, { ...base, run_url: 'https://github.com/owner/repo/actions/runs/83', first_seen_at: '2026-12-28T10:00:00' }] });
  assert.equal(result.diagnosis.observations, 1);
  assert.equal(result.diagnosis.excluded, 3);
  assert.equal(result.diagnosis.median_minutes, 4);
});

test('diagnosis excludes impossible calendar timestamps instead of normalizing them', () => {
  const base = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/84', first_seen_at: '2026-02-30T10:00:00Z', check_opened_at: '2026-02-30T10:04:00Z', elapsed_minutes: 4 };
  const result = summarizeImpact({ diagnosis: [base, { ...base, run_url: 'https://github.com/owner/repo/actions/runs/85', first_seen_at: '2026-03-01T10:00:00Z', check_opened_at: '2026-02-30T10:04:00Z' }] });
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.excluded, 2);
  assert.equal(result.diagnosis.status, 'not measured');
});

test('setup rates require a real owner trial, valid repository, and start date', () => {
  const result = summarizeImpact({ setup: [
    { trial_id: 'trial_0001', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-28', completion_date: '2026-12-29' },
    { real: false, repo: 'owner/repo', start_date: '2026-12-28', completion_date: '2026-12-29' },
    { repo: 'owner/repo', start_date: '2026-12-28', completion_date: '' },
    { real: true, start_date: '2026-12-28', completion_date: '2026-12-29' },
    { real: true, repo: 'not a repo', start_date: '2026-12-28', completion_date: '2026-12-29' },
  ] });
  assert.deepEqual(result.setup, { submitted_records: 5, trials: 1, excluded: 4, invalid: 4, duplicates: 0, ambiguous: 0, completed: 1, not_completed: 0, in_progress: 0, stopped: 0, stopped_by_step: {}, completion_rate: 1, by_repo: { 'owner/repo': { trials: 1, completed: 1, in_progress: 0, stopped: 0, completion_rate: 1, stopped_by_step: {} } }, by_repo_and_instruction_version: { 'owner/repo': { '2026-12-30': { trials: 1, completed: 1, completion_rate: 1 } } }, matched_comparisons: [], comparison_status: 'not measured', status: 'records supplied; not independently verified' });
});

test('setup completion cannot predate its valid start date', () => {
  const result = summarizeImpact({ setup: [
    { trial_id: 'trial_0001', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '2026-12-28' },
    { trial_id: 'trial_0002', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '2026-12-29' },
  ] });
  assert.equal(result.setup.trials, 1);
  assert.equal(result.setup.excluded, 1);
  assert.equal(result.setup.completed, 1);
  assert.equal(result.setup.completion_rate, 1);
});

test('setup excludes malformed stop steps and contradictory completed-and-stopped trials', () => {
  const base = { trial_id: 'trial_0090', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '' };
  const result = summarizeImpact({ setup: [
    { ...base, stopped_at_step: 3, reason: 'Stopped at connector' },
    { ...base, trial_id: 'trial_0091', completion_date: '2026-12-30', stopped_at_step: '3', reason: 'Stopped at connector' },
    { ...base, trial_id: 'trial_0092', stopped_at_step: '3', reason: 'No access' },
  ] });
  assert.equal(result.setup.trials, 1);
  assert.equal(result.setup.excluded, 2);
  assert.equal(result.setup.completed, 0);
});

test('setup rejects duplicate or unidentified trials and stopped attempts without a reason', () => {
  const trial = { trial_id: 'trial_0001', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '', stopped_at_step: '3', reason: 'No connector access' };
  const result = summarizeImpact({ setup: [trial, { ...trial }, { ...trial, trial_id: 'trial_0002', stopped_at_step: '3', reason: '' }] });
  assert.equal(result.setup.trials, 1);
  assert.equal(result.setup.excluded, 2);
  assert.equal(result.setup.completed, 0);
});

test('setup counts valid in-progress trials in the denominator and reports cohort rates and stop steps', () => {
  const common = { real: true, instruction_version: 'guide v1', start_date: '2026-12-29' };
  const result = summarizeImpact({ setup: [
    { ...common, trial_id: 'trial_0101', repo: 'one/repo', completion_date: '2026-12-30' },
    { ...common, trial_id: 'trial_0102', repo: 'one/repo', completion_date: '', stopped_at_step: 'connector', reason: 'Access was missing' },
    { ...common, trial_id: 'trial_0103', repo: 'one/repo', completion_date: '', stopped_at_step: 'connector', reason: 'Setup link was unclear' },
    { ...common, trial_id: 'trial_0104', repo: 'two/repo', completion_date: '', stopped_at_step: '', reason: '' },
  ] });
  assert.equal(result.setup.trials, 4);
  assert.equal(result.setup.completed, 1);
  assert.equal(result.setup.stopped, 2);
  assert.equal(result.setup.in_progress, 1);
  assert.equal(result.setup.completion_rate, 1 / 4);
  assert.deepEqual(result.setup.stopped_by_step, { connector: 2 });
  assert.doesNotMatch(JSON.stringify(result.setup), /Access was missing|Setup link was unclear/);
  assert.deepEqual(result.setup.by_repo['one/repo'], { trials: 3, completed: 1, in_progress: 0, stopped: 2, completion_rate: 1 / 3, stopped_by_step: { connector: 2 } });
  assert.deepEqual(result.setup.by_repo['two/repo'], { trials: 1, completed: 0, in_progress: 1, stopped: 0, completion_rate: 0, stopped_by_step: {} });
});

test('setup keeps started trials with neither completion nor stop as in progress', () => {
  const row = { trial_id: 'trial_0200', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '' };
  const result = summarizeImpact({ setup: [row, { ...row, trial_id: 'trial_0201', stopped_at_step: '3', reason: 'Connector access missing' }] });
  assert.equal(result.setup.trials, 2);
  assert.equal(result.setup.excluded, 0);
  assert.equal(result.setup.completed, 0);
  assert.equal(result.setup.in_progress, 1);
  assert.equal(result.setup.stopped, 1);
  assert.equal(result.setup.completion_rate, 0);
});

test('coverage excludes rows without enough review notes to reproduce the comparison', () => {
  const row = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/91', failures: 1, flaky: 0, skipped: 0, checks_compared: 2, mismatches: 0 };
  const result = summarizeImpact({ coverage: [row, { ...row, run_url: 'https://github.com/owner/repo/actions/runs/92', review_notes: 'Build expected failure; lint passed.' }] });
  assert.equal(result.coverage.comparisons, 1);
  assert.equal(result.coverage.excluded, 1);
});

test('setup trial IDs are case-insensitive within a repository and exact repeats count once', () => {
  const row = { trial_id: 'trial_0001', real: true, repo: 'owner/repo', instruction_version: '2026-12-30', start_date: '2026-12-29', completion_date: '2026-12-29' };
  const result = summarizeImpact({ setup: [row, { ...row, trial_id: 'TRIAL_0001' }] });
  assert.equal(result.setup.trials, 1);
  assert.equal(result.setup.duplicates, 1);
  assert.equal(result.setup.excluded, 1);
  const repeated = summarizeImpact({ setup: [row, row] });
  assert.equal(repeated.setup.trials, 1);
  assert.equal(repeated.setup.duplicates, 1);
  assert.equal(result.setup.completed, 1);
});

test('setup comparison keeps instruction versions separate inside each repository', () => {
  const common = { real: true, repo: 'owner/repo', start_date: '2026-12-29' };
  const result = summarizeImpact({ setup: [
    { ...common, trial_id: 'trial_0001', instruction_version: 'guide v1', completion_date: '2026-12-29' },
    { ...common, trial_id: 'trial_0002', instruction_version: 'guide v1' },
    { ...common, trial_id: 'trial_0003', instruction_version: 'guide v2', completion_date: '2026-12-29' },
  ] });
  assert.deepEqual(result.setup.by_repo_and_instruction_version['owner/repo'], {
    'guide v1': { trials: 2, completed: 1, completion_rate: 0.5 },
    'guide v2': { trials: 1, completed: 1, completion_rate: 1 },
  });
  assert.equal(result.setup.status, 'records supplied; not independently verified');
});

test('CSV sheets parse quoted values and reject malformed rows and headers', () => {
  assert.deepEqual(parseCsv('repo,reason\n"owner/repo","Paused, waiting for access"\n'), [{ repo: 'owner/repo', reason: 'Paused, waiting for access' }]);
  assert.throws(() => parseCsv('repo,reason\na,b,c\n'), /expected 2/);
  assert.throws(() => parseCsv('repo,repo\na,b\n'), /unique/);
  assert.throws(() => parseCsv('repo,reason\n"unfinished,x\n'), /unclosed/);
});

test('CSV parser accepts a UTF-8 BOM before the first header', () => {
  assert.deepEqual(parseCsv('\uFEFFrepo,reason\nowner/repo,ready\n'), [{ repo: 'owner/repo', reason: 'ready' }]);
});

test('CSV parser rejects malformed quote placement and trailing text', () => {
  assert.throws(() => parseCsv('repo,reason\na,b"c\n'), /quote inside/);
  assert.throws(() => parseCsv('repo,reason\na,"b"tail\n'), /text after/);
});

test('impact inputs have explicit size and row bounds', () => {
  assert.throws(() => parseCsv('x'.repeat(5 * 1024 * 1024 + 1)), /exceeds 5242880 bytes/);
  assert.throws(() => parseCsv('x\n'.repeat(10_002)), /exceeds 10000 records/);
  assert.throws(() => parseCsv(`${'x\n'.repeat(10_001)}x`), /exceeds 10000 records/);
  assert.throws(() => summarizeImpact({ setup: new Array(10_001).fill({}) }), /setup records exceed 10000/);
  assert.throws(() => summarizeImpact({ diagnosis: [null] }), /diagnosis records must be objects/);
});

test('CLI checks an oversized JSON file before parsing it', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-impact-test-'));
  try {
    const file = join(dir, 'large.json');
    await writeFile(file, ' '.repeat(5 * 1024 * 1024 + 1));
    const run = spawnSync(process.execPath, ['tools/summarize-impact.mjs', file], { encoding: 'utf8' });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /Input exceeds 5242880 bytes/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('coverage category counts cannot exceed the compared check total', () => {
  const result = summarizeImpact({ coverage: [{ real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/44', failures: 2, flaky: 1, skipped: 1, checks_compared: 3, mismatches: 1 }] });
  assert.equal(result.coverage.comparisons, 0);
  assert.equal(result.coverage.excluded, 1);
  assert.equal(result.coverage.status, 'not measured');
});

test('coverage rejects fractional counts and mismatches beyond the compared total', () => {
  const common = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', failures: 0, flaky: 0, skipped: 0, checks_compared: 4, mismatches: 0, review_notes: 'Compared build, lint, unit, and package checks.' };
  const result = summarizeImpact({ coverage: [
    { ...common, run_url: 'https://github.com/owner/repo/actions/runs/46', failures: 1.5 },
    { ...common, run_url: 'https://github.com/owner/repo/actions/runs/47', mismatches: 5 },
  ] });
  assert.equal(result.coverage.comparisons, 0);
  assert.equal(result.coverage.excluded, 2);
  assert.equal(result.coverage.mismatch_rate, null);
});

test('typed CSV command summarizes a record sheet and cleans its temporary input', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-impact-test-'));
  try {
    const file = join(dir, 'coverage.csv');
    await writeFile(file, 'real,repo,run_url,run_conclusion,run_date,failures,flaky,skipped,checks_compared,mismatches,review_notes\ntrue,owner/repo,https://github.com/owner/repo/actions/runs/4,failure,2026-12-28,1,0,0,2,1,"build failed; lint passed"\n');
    const run = spawnSync(process.execPath, ['tools/summarize-impact.mjs', 'coverage', file], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const summary = JSON.parse(run.stdout);
    assert.equal(summary.coverage.comparisons, 1);
    assert.equal(summary.coverage.mismatch_rate, 0.5);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('only run-linked diagnosis records count and unsafe coverage integers are rejected', () => {
  const result = summarizeImpact({
    diagnosis: [
      { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/42', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: '4' },
      { real: false, run_url: 'https://github.com/owner/repo/actions/runs/43', elapsed_minutes: '1' },
      { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'fixture', elapsed_minutes: '2' },
    ],
    coverage: [{ real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/42', failures: '9007199254740993', flaky: 0, skipped: 0, checks_compared: 10, mismatches: 0 }],
  });
  assert.equal(result.diagnosis.observations, 1);
  assert.equal(result.diagnosis.duplicates, 0);
  assert.equal(result.diagnosis.by_repo['owner/repo'].records, 1);
  assert.equal(result.coverage.comparisons, 0);
});

test('impact output keeps repository cohorts separate and counts duplicate exclusions', () => {
  const base = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', run_url: 'https://github.com/owner/repo/actions/runs/52', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 };
  const result = summarizeImpact({ diagnosis: [
    { ...base, repo: 'Owner/Repo' }, { ...base, repo: 'owner/repo' },
    { ...base, repo: 'another/repo', run_url: 'https://github.com/another/repo/actions/runs/53', elapsed_minutes: 9, check_opened_at: '2026-12-28T10:09:00Z' },
  ] });
  assert.equal(result.diagnosis.observations, 2);
  assert.equal(result.diagnosis.excluded, 1);
  assert.equal(result.diagnosis.duplicates, 1);
  assert.deepEqual(result.diagnosis.by_repo, { 'owner/repo': { records: 1, median_minutes: 4 }, 'another/repo': { records: 1, median_minutes: 9 } });
});

test('CSV command rejects incomplete or misspelled impact columns', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sweater-impact-test-'));
  try {
    const file = join(dir, 'diagnosis.csv');
    await writeFile(file, 'real,repo,run_url,run_conclusion,run_date,first_seen_at,check_opened_at,elapsed_minute\n');
    const run = spawnSync(process.execPath, ['tools/summarize-impact.mjs', 'diagnosis', file], { encoding: 'utf8' });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /missing: elapsed_minutes; unknown: elapsed_minute/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('repository cohorts named after JavaScript object properties remain separate and countable', () => {
  const row = name => ({ real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: `${name}/repo`, run_url: `https://github.com/${name}/repo/actions/runs/77`, first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 });
  const result = summarizeImpact({ diagnosis: [row('__proto__'), row('constructor'), row('toString')] });
  assert.deepEqual(result.diagnosis.by_repo, {
    '__proto__/repo': { records: 1, median_minutes: 4 },
    'constructor/repo': { records: 1, median_minutes: 4 },
    'tostring/repo': { records: 1, median_minutes: 4 },
  });
  assert.equal(result.diagnosis.observations, 3);
});

test('setup trial IDs are distinct across repository cohorts', () => {
  const base = { trial_id: 'trial_0001', real: true, instruction_version: 'guide v1', start_date: '2026-12-28', completion_date: '2026-12-28' };
  const result = summarizeImpact({ setup: [{ ...base, repo: 'one/repo' }, { ...base, repo: 'two/repo' }] });
  assert.equal(result.setup.trials, 2);
  assert.equal(result.setup.duplicates, 0);
  assert.deepEqual(Object.keys(result.setup.by_repo).sort(), ['one/repo', 'two/repo']);
});

test('impact exclusion totals distinguish invalid rows from duplicate records', () => {
  const row = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', repo: 'owner/repo', run_url: 'https://github.com/owner/repo/actions/runs/78', first_seen_at: '2026-12-28T10:00:00Z', check_opened_at: '2026-12-28T10:04:00Z', elapsed_minutes: 4 };
  const result = summarizeImpact({ diagnosis: [row, row, { ...row, real: false }] });
  assert.deepEqual({ excluded: result.diagnosis.excluded, invalid: result.diagnosis.invalid, duplicates: result.diagnosis.duplicates }, { excluded: 2, invalid: 1, duplicates: 1 });
});

test('invalid and duplicate totals reconcile for all impact record types', () => {
  const result = summarizeImpact({ diagnosis: [{ real: false }], setup: [{ real: false }], coverage: [{ real: false }] });
  for (const group of [result.diagnosis, result.setup, result.coverage]) {
    assert.equal(group.excluded, group.invalid + group.duplicates + (group.ambiguous || 0));
    assert.equal(group.invalid, 1);
    assert.equal(group.duplicates, 0);
    if ('ambiguous' in group) assert.equal(group.ambiguous, 0);
  }
});

test('diagnosis median is reported per repository so one cohort cannot mask another', () => {
  const base = { real: true, run_conclusion: 'failure', run_date: '2026-12-28', first_seen_at: '2026-12-28T10:00:00Z' };
  const row = (repo, id, minutes) => ({ ...base, repo, run_url: `https://github.com/${repo}/actions/runs/${id}`, check_opened_at: `2026-12-28T10:${String(minutes).padStart(2, '0')}:00Z`, elapsed_minutes: minutes });
  const result = summarizeImpact({ diagnosis: [row('one/repo', 1, 2), row('one/repo', 2, 8), row('two/repo', 3, 30)] });
  assert.deepEqual(result.diagnosis.by_repo, { 'one/repo': { records: 2, median_minutes: 5 }, 'two/repo': { records: 1, median_minutes: 30 } });
});

test('setup completion is reported per repository with explicit cohort denominators', () => {
  const common = { real: true, instruction_version: 'guide v1', start_date: '2026-12-28' };
  const result = summarizeImpact({ setup: [
    { ...common, repo: 'one/repo', trial_id: 'trial_0001', completion_date: '2026-12-28' },
    { ...common, repo: 'one/repo', trial_id: 'trial_0002', stopped_at_step: 'connect', reason: 'Could not grant access.' },
    { ...common, repo: 'two/repo', trial_id: 'trial_0003', completion_date: '2026-12-28' },
  ] });
  assert.deepEqual(result.setup.by_repo, {
    'one/repo': { trials: 2, completed: 1, in_progress: 0, stopped: 1, completion_rate: 0.5, stopped_by_step: { connect: 1 } },
    'two/repo': { trials: 1, completed: 1, in_progress: 0, stopped: 0, completion_rate: 1, stopped_by_step: {} },
  });
  for (const cohort of Object.values(result.setup.by_repo)) assert.ok(cohort.completed <= cohort.trials);
});

test('coverage mismatch rate is reported per repository with its own denominator', () => {
  const row = (repo, id, checks, mismatches) => ({ real: true, repo, run_url: `https://github.com/${repo}/actions/runs/${id}`, run_conclusion: 'failure', run_date: '2026-12-28', failures: 1, flaky: 0, skipped: 0, checks_compared: checks, mismatches, review_notes: 'Compared the named checks to the recorded run.' });
  const result = summarizeImpact({ coverage: [row('one/repo', 1, 10, 2), row('two/repo', 2, 2, 1)] });
  assert.deepEqual(result.coverage.by_repo, {
    'one/repo': { comparisons: 1, checks_compared: 10, mismatches: 2, mismatch_rate: 0.2 },
    'two/repo': { comparisons: 1, checks_compared: 2, mismatches: 1, mismatch_rate: 0.5 },
  });
});
