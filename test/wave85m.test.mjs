// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarizeImpact } from '../tools/summarize-impact.mjs';
import { TOUR_STEPS } from '../tools/tour.mjs';

const protocol = await readFile('docs/OWNER-TRIAL-PROTOCOL.md', 'utf8');
const template = JSON.parse(await readFile('docs/impact-trial-template.json', 'utf8'));

test('Impact stays unmeasured while the owner trial template has no observations', () => {
  assert.match(protocol, /Owner trial protocol \(v1\.1\)/);
  assert.equal(template.protocol_version, 'owner-trial-v1.1');
  assert.equal(template.status, 'empty template; no observations recorded');
  for (const field of ['setup', 'diagnosis', 'coverage', 'reviews']) assert.deepEqual(template[field], []);
  const result = summarizeImpact({ setup: template.setup, diagnosis: template.diagnosis, coverage: template.coverage });
  assert.equal(result.setup.status, 'not measured');
  assert.equal(result.diagnosis.status, 'not measured');
  assert.equal(result.coverage.status, 'not measured');
});

test('Impact owner-trial rows require real repository runs and remain unverified', () => {
  assert.match(protocol, /Do not use a local fixture as a participant trial/);
  assert.match(protocol, /A submitted row is bookkeeping until a reviewer actually checks the run/);
  const result = summarizeImpact({ diagnosis: [{ repo: 'demo/fixture', run_url: 'http://localhost/actions/runs/1', real: false, run_conclusion: 'failure' }] });
  assert.equal(result.diagnosis.observations, 0);
  assert.equal(result.diagnosis.invalid, 1);
  assert.equal(result.diagnosis.status, 'not measured');
});

test('Impact reporting gate requires matched before and after cohorts', () => {
  assert.match(protocol, /collect a baseline and a post-use cohort with the same task and event definitions/);
  assert.match(protocol, /A difference describes these cohorts only/);
  assert.match(protocol, /does not establish that the tool caused the difference/);
});

test('Design demo path puts Knit now, named evidence, then Judge mode in order', async () => {
  assert.deepEqual(TOUR_STEPS.slice(0, 4).map(([name]) => name), ['01-first-view', '02-knit-now', '03-failure-patch', '04-judge-mode']);
  const readme = await readFile('README.md', 'utf8');
  assert.match(readme, /\*\*First 10 seconds:\*\*[\s\S]*Press \*\*Knit now\*\*, inspect a named failure patch, then open Judge mode/);
});

test('Design phone and desktop proof contains readable first-view content and the clear primary action', async () => {
  for (const name of ['00-first-view-390', '01-first-view-1280x720']) {
    const view = JSON.parse(await readFile(`evidence/tour/${name}.viewport.json`, 'utf8'));
    assert.ok(view.textAreaRatio >= 0.025, `${name}: visible content density`);
    assert.ok(view.keywords.includes('knit now'), `${name}: primary action is visible`);
    assert.equal(view.sourceVisible, true);
    assert.equal(view.sweaterVisible, true);
    assert.equal(view.knitVisible, true);
    assert.ok(view.documentWidth <= view.width, `${name}: no horizontal overflow`);
  }
});
