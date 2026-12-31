// SPDX-License-Identifier: MIT
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
const MAX_RECORDS = 10_000;
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const IMPACT_CSV_SCHEMAS = {
  diagnosis: ['repo', 'run_url', 'real', 'run_conclusion', 'run_date', 'first_seen_at', 'check_opened_at', 'elapsed_minutes'],
  setup: ['trial_id', 'repo', 'real', 'instruction_version', 'cohort', 'start_date', 'completion_date', 'stopped_at_step', 'reason'],
  exclusions: ['repo', 'date', 'reason'],
  coverage: ['repo', 'run_url', 'real', 'run_conclusion', 'run_date', 'failures', 'flaky', 'skipped', 'checks_compared', 'mismatches', 'review_notes'],
  task_results: ['trial_id', 'repo', 'real', 'instruction_version', 'run_url', 'run_conclusion', 'run_date', 'expected_check', 'reported_check', 'disposition'],
};
const median = values => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export function summarizeImpact({ diagnosis = [], setup = [], exclusions = [], coverage = [], task_results = [], asOf = new Date() } = {}) {
  if (!(asOf instanceof Date) || !Number.isFinite(asOf.valueOf())) throw new TypeError('asOf must be a valid Date');
  const asOfDate = asOf.toISOString().slice(0, 10);
  for (const [name, rows] of Object.entries({ diagnosis, setup, exclusions, coverage, task_results })) {
    if (!Array.isArray(rows)) throw new TypeError(`${name} records must be an array`);
    if (rows.length > MAX_RECORDS) throw new RangeError(`${name} records exceed ${MAX_RECORDS}`);
    if (rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new TypeError(`${name} records must be objects`);
  }
  const validDate = date => { const parsed = new Date(`${date || ''}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date && date <= asOfDate; };
  const isRunUrl = (value, repo) => {
    try {
      if (typeof value !== 'string' || value !== value.trim()) return false;
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.search && !url.hash
        && (url.hostname === 'github.com' || url.hostname.endsWith('.ghe.com'))
        && /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/actions\/runs\/\d+$/.test(url.pathname)
        && typeof repo === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)
        && url.pathname.toLowerCase().startsWith(`/${repo}/actions/runs/`.toLowerCase());
    } catch { return false; }
  };
  const validDiagnosisRows = diagnosis.filter(row => {
    const elapsed = Number(row.elapsed_minutes);
    const timestamp = value => {
      if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return false;
      const date = value.slice(0, 10), parsedDate = new Date(`${date}T00:00:00Z`);
      return Number.isFinite(Date.parse(value)) && parsedDate.toISOString().slice(0, 10) === date && Date.parse(value) <= asOf.valueOf();
    };
    if (row.real !== true || row.run_conclusion !== 'failure' || !isRunUrl(row.run_url, row.repo) || !validDate(row.run_date)
      || typeof row.first_seen_at !== 'string' || row.run_date !== row.first_seen_at.slice(0, 10)
      || !timestamp(row.first_seen_at) || !timestamp(row.check_opened_at)
      || Date.parse(row.check_opened_at) < Date.parse(row.first_seen_at)) return false;
    const observed = (Date.parse(row.check_opened_at) - Date.parse(row.first_seen_at)) / 60_000;
    return String(row.elapsed_minutes ?? '').trim() !== '' && Number.isSafeInteger(elapsed) && elapsed >= 0 && elapsed <= 5_256_000 && elapsed === Math.round(observed);
  });
  const diagnosisGroups = new Map();
  for (const row of validDiagnosisRows) {
    const url = new URL(row.run_url);
    const key = `${url.origin}${url.pathname}`.replace(/\/$/, '').toLowerCase();
    const rows = diagnosisGroups.get(key) || [];
    rows.push(row); diagnosisGroups.set(key, rows);
  }
  let duplicateDiagnosis = 0, ambiguousDiagnosis = 0;
  const diagnosisRows = [];
  for (const rows of diagnosisGroups.values()) {
    if (rows.length > 1) duplicateDiagnosis += rows.length - 1;
    const signatures = new Set(rows.map(row => JSON.stringify([row.repo.toLowerCase(), row.elapsed_minutes, row.first_seen_at, row.check_opened_at])));
    if (signatures.size === 1) diagnosisRows.push(rows[0]);
    else if (rows.length > 1) ambiguousDiagnosis++;
  }
  const invalidDiagnosis = diagnosis.length - validDiagnosisRows.length;
  const elapsed = diagnosisRows.map(row => Number(row.elapsed_minutes));
  // A setup record must name the repository as the protocol and exported CSV do.
  // Without this check, an ownerless row could inflate the completion rate.
  const validRepo = value => typeof value === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value);
  const validSetup = setup.filter(row => {
    if (row.real !== true || !validRepo(row.repo) || !validDate(row.start_date)
      || (row.cohort !== undefined && row.cohort !== '' && !['baseline', 'post-use'].includes(row.cohort))
      || typeof row.instruction_version !== 'string' || row.instruction_version.trim().length < 3
      || typeof row.trial_id !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(row.trial_id)) return false;
    const complete = validDate(row.completion_date) && row.completion_date >= row.start_date && !row.stopped_at_step && !row.reason;
    const stopped = typeof row.stopped_at_step === 'string' && row.stopped_at_step.trim().length >= 1
      && row.stopped_at_step.trim().length <= 100 && typeof row.reason === 'string' && row.reason.trim().length >= 3 && !row.completion_date;
    const inProgress = !row.completion_date && !row.stopped_at_step && !row.reason;
    return complete || stopped || inProgress;
  });
  const setupGroups = new Map();
  for (const row of validSetup) {
    // Trial IDs are scoped to a repository and case-insensitive within it.
    const key = `${row.repo.toLowerCase()}\0${row.trial_id.toLowerCase()}`;
    const rows = setupGroups.get(key) || [];
    rows.push(row); setupGroups.set(key, rows);
  }
  let duplicateSetup = 0, ambiguousSetup = 0;
  const started = [];
  for (const rows of setupGroups.values()) {
    if (rows.length > 1) duplicateSetup += rows.length - 1;
    const signature = row => JSON.stringify([row.instruction_version.trim(), row.cohort || '', row.start_date, row.completion_date || '', row.stopped_at_step || '', row.reason || '']);
    if (new Set(rows.map(signature)).size === 1) started.push(rows[0]);
    else if (rows.length > 1) ambiguousSetup++;
  }
  const invalidSetup = setup.length - validSetup.length;
  const matchedCohorts = new Map();
  for (const row of started) {
    if (!['baseline', 'post-use'].includes(row.cohort)) continue;
    const key = `${row.repo.toLowerCase()}\0${row.instruction_version.trim()}`;
    if (!matchedCohorts.has(key)) matchedCohorts.set(key, { repo: row.repo, instruction_version: row.instruction_version.trim(), baseline: [], post_use: [] });
    matchedCohorts.get(key)[row.cohort === 'post-use' ? 'post_use' : 'baseline'].push(row);
  }
  const setupComparison = [...matchedCohorts.values()].filter(pair => pair.baseline.length && pair.post_use.length).map(pair => {
    const summary = rows => {
      const completed = rows.filter(row => validDate(row.completion_date) && row.completion_date >= row.start_date && !row.stopped_at_step).length;
      return { completed, trials: rows.length, completion_rate: completed / rows.length };
    };
    const baseline = summary(pair.baseline), post_use = summary(pair.post_use);
    return { repo: pair.repo, instruction_version: pair.instruction_version, baseline, post_use, rate_difference: post_use.completion_rate - baseline.completion_rate, causal_claim: 'not established' };
  });
  const validExclusions = exclusions.filter(row => validRepo(row?.repo) && validDate(row?.date)
    && typeof row?.reason === 'string' && row.reason.trim().length >= 3 && row.reason.trim().length <= 200);
  const invalidExclusions = exclusions.length - validExclusions.length;
  const completed = started.filter(row => validDate(row.completion_date) && row.completion_date >= row.start_date && !row.stopped_at_step).length;
  const inProgress = started.filter(row => !row.completion_date && !row.stopped_at_step).length;
  const stopped = started.filter(row => Boolean(row.stopped_at_step));
  const stoppedByStep = new Map();
  for (const row of stopped) {
    const step = row.stopped_at_step.trim();
    stoppedByStep.set(step, (stoppedByStep.get(step) || 0) + 1);
  }
  const validComparisons = coverage.filter(row => {
    const counts = ['failures', 'flaky', 'skipped', 'checks_compared', 'mismatches'].map(key => Number(row[key]));
    return row.real === true && row.run_conclusion === 'failure' && validDate(row.run_date) && isRunUrl(row.run_url, row.repo)
      && typeof row.review_notes === 'string' && row.review_notes.trim().length >= 20
      && counts.every((value, index) => /^\d+$/.test(String(row[['failures', 'flaky', 'skipped', 'checks_compared', 'mismatches'][index]] ?? '')) && Number.isSafeInteger(value) && value <= 1_000_000_000) && counts[3] > 0 && counts[4] <= counts[3] && counts[0] + counts[1] + counts[2] <= counts[3];
  });
  // A run contributes once. Exact repeats are deduplicated; conflicting
  // reviews are excluded as ambiguous so row order cannot choose the result.
  const coverageGroups = new Map();
  for (const row of validComparisons) {
    const url = new URL(row.run_url);
    const key = `${url.origin}${url.pathname}`.replace(/\/$/, '').toLowerCase();
    const rows = coverageGroups.get(key) || [];
    rows.push(row); coverageGroups.set(key, rows);
  }
  let duplicateCoverage = 0, ambiguousCoverage = 0;
  const comparisons = [];
  for (const rows of coverageGroups.values()) {
    if (rows.length > 1) duplicateCoverage += rows.length - 1;
    const signature = row => JSON.stringify([row.repo.toLowerCase(), row.run_conclusion, row.run_date, ...['failures', 'flaky', 'skipped', 'checks_compared', 'mismatches'].map(key => Number(row[key])), row.review_notes.trim()]);
    if (new Set(rows.map(signature)).size === 1) comparisons.push(rows[0]);
    else if (rows.length > 1) ambiguousCoverage++;
  }
  const invalidCoverage = coverage.length - validComparisons.length;
  const setupById = new Map(started.map(row => [`${row.repo.toLowerCase()}\0${row.trial_id.toLowerCase()}`, row]));
  const validTaskResults = task_results.filter(row => {
    const setupRow = setupById.get(`${String(row.repo || '').toLowerCase()}\0${String(row.trial_id || '').toLowerCase()}`);
    const expected = typeof row.expected_check === 'string' ? row.expected_check.trim() : '';
    const reported = typeof row.reported_check === 'string' ? row.reported_check.trim() : '';
    return row.real === true && setupRow && setupRow.instruction_version.trim() === row.instruction_version
      && row.run_conclusion === 'failure' && validDate(row.run_date) && isRunUrl(row.run_url, row.repo)
      // A check result cannot establish task correctness before its trial began.
      && row.run_date >= setupRow.start_date
      // There is no stop timestamp in the schema, so stopped trials cannot
      // support a dated task result. Completed trials have a known upper bound.
      && !setupRow.stopped_at_step
      && (!setupRow.completion_date || row.run_date <= setupRow.completion_date)
      && expected.length > 0 && expected.length <= 200
      && ['match', 'mismatch', 'unavailable'].includes(row.disposition)
      && (row.disposition === 'unavailable' ? !reported : reported.length > 0 && reported.length <= 200
        && (row.disposition === (reported.toLowerCase() === expected.toLowerCase() ? 'match' : 'mismatch')));
  });
  const taskGroups = new Map();
  for (const row of validTaskResults) {
    const key = `${row.repo.toLowerCase()}\0${row.trial_id.toLowerCase()}`;
    const rows = taskGroups.get(key) || [];
    rows.push(row); taskGroups.set(key, rows);
  }
  let duplicateTaskResults = 0, ambiguousTaskResults = 0;
  const taskResults = [];
  for (const rows of taskGroups.values()) {
    if (rows.length > 1) duplicateTaskResults += rows.length - 1;
    const signature = row => JSON.stringify([row.instruction_version, row.run_url.toLowerCase(), row.run_conclusion, row.run_date, row.expected_check.trim().toLowerCase(), String(row.reported_check ?? '').trim().toLowerCase(), row.disposition]);
    if (new Set(rows.map(signature)).size === 1) taskResults.push(rows[0]);
    else if (rows.length > 1) ambiguousTaskResults++;
  }
  const taskCorrectnessByCohort = Object.fromEntries(['baseline', 'post-use'].map(cohort => {
    const trials = started.filter(row => row.cohort === cohort);
    const results = taskResults.filter(row => setupById.get(`${row.repo.toLowerCase()}\0${row.trial_id.toLowerCase()}`)?.cohort === cohort);
    return [cohort, {
      trials: trials.length,
      matched: results.filter(row => row.disposition === 'match').length,
      mismatched: results.filter(row => row.disposition === 'mismatch').length,
      unavailable: results.filter(row => row.disposition === 'unavailable').length,
      missing: Math.max(0, trials.length - results.length),
    }];
  }));
  const mismatchCount = comparisons.reduce((sum, row) => sum + Number(row.mismatches), 0);
  const checksCompared = comparisons.reduce((sum, row) => sum + Number(row.checks_compared), 0);
  const nextEvidenceSteps = [
    ...(started.length ? [] : ['Run a documented owner trial with a real repository and record start, completion, or stop reason.']),
    'Ask an independent reviewer to verify the GitHub run and compare it with the submitted task record.',
    ...(elapsed.length ? [] : ['Record failure-seen and check-opened timestamps for real runs to measure diagnosis time.']),
  ];
  return {
    reviewed_as_of: asOf.toISOString(),
    verification: 'not independently verified',
    human_impact: {
      status: 'not measured',
      owner_trial_starts: started.length,
      task_results: taskResults.length,
      claim: 'No causal or general user-benefit conclusion is established by these records.',
    },
    evidence_gaps: {
      owner_trials: started.length ? 'owner-reported; not independently verified' : 'not measured',
      independent_run_review: 'not established by this summary',
      diagnosis_time: elapsed.length ? 'owner-reported; not independently verified' : 'not measured',
      matched_baseline: setupComparison.length ? 'descriptive only; causal effect not established' : 'not measured',
      maintainer_outcome: 'not measured',
      adoption: 'not measured',
    },
    next_evidence_steps: nextEvidenceSteps,
    diagnosis: { submitted_records: diagnosis.length, observations: elapsed.length, excluded: invalidDiagnosis + duplicateDiagnosis + ambiguousDiagnosis, invalid: invalidDiagnosis, duplicates: duplicateDiagnosis, ambiguous: ambiguousDiagnosis, median_minutes: median(elapsed), by_repo: groupCounts(diagnosisRows, 'repo', rows => ({ records: rows.length, median_minutes: median(rows.map(row => Number(row.elapsed_minutes))) })), status: elapsed.length ? 'records supplied; not independently verified' : 'not measured' },
    setup: { submitted_records: setup.length, trials: started.length, excluded: invalidSetup + duplicateSetup + ambiguousSetup, invalid: invalidSetup, duplicates: duplicateSetup, ambiguous: ambiguousSetup, completed, not_completed: started.length - completed, in_progress: inProgress, stopped: stopped.length, stopped_by_step: Object.fromEntries(stoppedByStep), completion_rate: started.length ? completed / started.length : null, by_repo: groupCounts(started, 'repo', rows => {
      const cohortCompleted = rows.filter(row => validDate(row.completion_date) && row.completion_date >= row.start_date && !row.stopped_at_step).length;
      const cohortStopped = rows.filter(row => Boolean(row.stopped_at_step));
      const cohortStoppedByStep = new Map();
      for (const row of cohortStopped) {
        const step = row.stopped_at_step.trim();
        cohortStoppedByStep.set(step, (cohortStoppedByStep.get(step) || 0) + 1);
      }
      return { trials: rows.length, completed: cohortCompleted, in_progress: rows.filter(row => !row.completion_date && !row.stopped_at_step).length, stopped: cohortStopped.length, completion_rate: cohortCompleted / rows.length, stopped_by_step: Object.fromEntries(cohortStoppedByStep) };
    }), by_repo_and_instruction_version: groupCounts(started, 'repo', rows => {
      const versions = new Map();
      for (const row of rows) {
        const version = row.instruction_version.trim();
        if (!versions.has(version)) versions.set(version, []);
        versions.get(version).push(row);
      }
      return Object.fromEntries([...versions].map(([version, cohort]) => {
        const done = cohort.filter(row => validDate(row.completion_date) && row.completion_date >= row.start_date && !row.stopped_at_step).length;
        return [version, { trials: cohort.length, completed: done, completion_rate: done / cohort.length }];
      }));
    }), matched_comparisons: setupComparison, comparison_status: setupComparison.length ? 'matched cohorts supplied; descriptive only' : 'not measured', status: started.length ? 'records supplied; not independently verified' : 'not measured' },
    task_correctness: { submitted_records: task_results.length, trials: started.length, matched: taskResults.filter(row => row.disposition === 'match').length, mismatched: taskResults.filter(row => row.disposition === 'mismatch').length, unavailable: taskResults.filter(row => row.disposition === 'unavailable').length, missing: Math.max(0, started.length - taskResults.length), coverage_rate: started.length ? taskResults.length / started.length : null, by_cohort: taskCorrectnessByCohort, invalid: task_results.length - validTaskResults.length, duplicates: duplicateTaskResults, ambiguous: ambiguousTaskResults, status: taskResults.length ? 'records supplied; not independently verified' : 'not measured' },
    exclusions: { records: validExclusions.length, invalid: invalidExclusions, by_repo: groupCounts(validExclusions, 'repo'), status: validExclusions.length ? 'records supplied; not independently verified' : 'not measured' },
    coverage: { comparisons: comparisons.length, excluded: invalidCoverage + duplicateCoverage + ambiguousCoverage, invalid: invalidCoverage, duplicates: duplicateCoverage, ambiguous: ambiguousCoverage, checks_compared: checksCompared, mismatches: mismatchCount, mismatch_rate: checksCompared ? mismatchCount / checksCompared : null, by_repo: groupCounts(comparisons, 'repo', rows => {
      const cohortChecks = rows.reduce((sum, row) => sum + Number(row.checks_compared), 0);
      const cohortMismatches = rows.reduce((sum, row) => sum + Number(row.mismatches), 0);
      return { comparisons: rows.length, checks_compared: cohortChecks, mismatches: cohortMismatches, mismatch_rate: cohortChecks ? cohortMismatches / cohortChecks : null };
    }), status: comparisons.length ? 'records supplied; not independently verified' : 'not measured' },
  };
}

function groupCounts(rows, field, project = group => ({ records: group.length })) {
  const grouped = new Map();
  for (const row of rows) {
    const repo = row[field].toLowerCase();
    if (!grouped.has(repo)) grouped.set(repo, []);
    grouped.get(repo).push(row);
  }
  return Object.fromEntries([...grouped].map(([repo, cohort]) => [repo, project(cohort)]));
}

export function parseCsv(text) {
  if (Buffer.byteLength(text, 'utf8') > MAX_INPUT_BYTES) throw new RangeError(`CSV exceeds ${MAX_INPUT_BYTES} bytes`);
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', quoted = false, quoteClosed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
    else if (quoted && char === '"') { quoted = false; quoteClosed = true; }
    else if (!quoted && char === '"') {
      if (cell || quoteClosed) throw new Error('CSV contains a quote inside an unquoted field');
      quoted = true;
    }
    else if (!quoted && char === ',') { row.push(cell); cell = ''; quoteClosed = false; }
    else if (!quoted && (char === '\n' || char === '\r')) {
      if (quoteClosed) quoteClosed = false;
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(value => value !== '')) rows.push(row);
      if (rows.length > MAX_RECORDS + 1) throw new RangeError(`CSV exceeds ${MAX_RECORDS} records`);
      row = [];
    } else if (!quoted && quoteClosed) throw new Error('CSV contains text after a quoted field');
    else cell += char;
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field');
  if (cell !== '' || row.length) { row.push(cell); if (row.some(value => value !== '')) rows.push(row); }
  if (rows.length > MAX_RECORDS + 1) throw new RangeError(`CSV exceeds ${MAX_RECORDS} records`);
  if (!rows.length) return [];
  const headers = rows.shift().map(value => value.trim());
  if (new Set(headers).size !== headers.length || headers.some(value => !value)) throw new Error('CSV headers must be non-empty and unique');
  const records = rows.map((values, index) => {
    if (values.length !== headers.length) throw new Error(`CSV row ${index + 2} has ${values.length} fields; expected ${headers.length}`);
    return Object.fromEntries(headers.map((header, column) => [header, values[column].trim()]));
  });
  Object.defineProperty(records, 'headers', { value: headers });
  return records;
}

if (process.argv[1]?.endsWith('summarize-impact.mjs')) {
  const args = process.argv.slice(2);
  if (args[0] === '--init-templates' && args.length === 2) {
    const directory = args[1];
    await mkdir(directory, { recursive: true });
    const paths = Object.entries(IMPACT_CSV_SCHEMAS).map(([name, fields]) => [name, `${directory}/${name}.csv`, fields.join(',') + '\n']);
    for (const [, path] of paths) {
      try { await stat(path); throw new Error(`refusing to overwrite ${path}`); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    for (const [, path, contents] of paths) await writeFile(path, contents, { flag: 'wx' });
    console.log(`Created blank diagnosis, setup, exclusions, coverage, and task_results CSV templates in ${directory}; no observations were added.`);
    process.exit(0);
  }
  let asOf = new Date();
  if (args[0] === '--as-of') {
    const value = args[1];
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) throw new TypeError('--as-of requires an ISO 8601 timestamp with timezone');
    asOf = new Date(value);
    args.splice(0, 2);
  }
  let rows = {};
  const readBounded = async path => {
    if ((await stat(path)).size > MAX_INPUT_BYTES) throw new RangeError(`Input exceeds ${MAX_INPUT_BYTES} bytes`);
    return readFile(path, 'utf8');
  };
  if (args.length === 1) {
    rows = JSON.parse(await readBounded(args[0]));
  }
  else if (args.length === 2 && Object.hasOwn(IMPACT_CSV_SCHEMAS, args[0])) {
    const records = parseCsv(await readBounded(args[1]));
    const header = records.headers ?? [];
    const missing = IMPACT_CSV_SCHEMAS[args[0]].filter(name => !header.includes(name));
    const unknown = header.filter(name => !IMPACT_CSV_SCHEMAS[args[0]].includes(name));
    if (missing.length || unknown.length) throw new Error(`invalid ${args[0]} CSV columns; missing: ${missing.join(', ') || 'none'}; unknown: ${unknown.join(', ') || 'none'}`);
    rows = { [args[0]]: records.map(row => ({ ...row, ...(Object.hasOwn(row, 'real') ? { real: row.real.toLowerCase() === 'true' } : {}) })) };
  }
  else if (args.length) throw new Error('usage: node tools/summarize-impact.mjs [--init-templates DIRECTORY | --as-of ISO_TIMESTAMP] [records.json | diagnosis|setup|exclusions|coverage|task_results records.csv]');
  console.log(JSON.stringify(summarizeImpact({ ...rows, asOf }), null, 2));
}
