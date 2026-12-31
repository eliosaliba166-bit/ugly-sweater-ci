// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';

test('Impact evidence stays empty until all three real-world gaps have real records', async () => {
  const impact = summarizeImpact();
  assert.equal(impact.diagnosis.status, 'not measured');
  assert.equal(impact.setup.completion_rate, null);
  assert.equal(impact.coverage.mismatch_rate, null);
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  for (const phrase of [
    'no maintainer outcome has been measured',
    'No owner trials have been recorded',
    'No real-repository comparison has been recorded',
    'include incomplete trials in the denominator',
    'Do not count the synthetic monorepo fixture as coverage evidence',
  ]) assert.ok(guide.includes(phrase), `missing Impact safeguard: ${phrase}`);
});

test('Impact diagnosis, setup, and accuracy each have a separate record shape and denominator', async () => {
  const guide = await readFile('docs/ADOPT.md', 'utf8');
  assert.match(guide, /repo,run_url,real,run_conclusion,run_date,first_seen_at,check_opened_at,elapsed_minutes\n/);
  assert.match(guide, /trial_id,repo,real,instruction_version,cohort,start_date,completion_date,stopped_at_step,reason/);
  assert.match(guide, /repo,run_url,real,run_conclusion,run_date,failures,flaky,skipped,checks_compared,mismatches/);
  assert.match(guide, /completed trials divided by all valid started real trials/);
  assert.match(guide, /mismatches divided by checks compared/);
});

test('first ten seconds keep provenance and the primary action visible on both tested widths', async () => {
  const page = await readFile('public/index.html', 'utf8');
  const header = page.slice(page.indexOf('<header>'), page.indexOf('</header>'));
  assert.ok(header.indexOf('id="source-chip"') < page.indexOf('<main id="main">'));
  assert.match(page, /id="knit"/);
  for (const name of ['00-first-view-390', '01-first-view']) {
    const metrics = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.ok([390, 1280].includes(metrics.width));
    assert.ok(metrics.documentWidth <= metrics.width);
    assert.equal(metrics.sweaterVisible, true);
    assert.equal(metrics.sourceVisible, true);
    assert.equal(metrics.knitVisible, true);
  }
});

test('tour refresh contains all nine captures and the mobile and desktop first views', async () => {
  const tour = await readFile('test/tour.test.mjs', 'utf8');
  assert.match(tour, /manifest covers every refreshed screenshot and caption/);
  for (const name of ['00-first-view-390', '01-first-view']) {
    assert.match(tour, new RegExp(name));
    assert.ok((await readFile(`evidence/tour/${name}.png`)).length > 1000);
  }
});
