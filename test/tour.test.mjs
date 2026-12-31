// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { FIRST_VIEW_ROUTE, TOUR_CAPTURE_NAMES, TOUR_STEPS } from '../tools/tour.mjs';
import { readFile as readText } from 'node:fs/promises';

test('judge tour evidence has ordered demo scenes, captioned captures, and honest fixture limits', async () => {
  assert.deepEqual(TOUR_STEPS.map(step => step[0]), [
    '01-first-view', '02-knit-now', '03-failure-patch', '04-judge-mode', '05-badge', '06-report', '07-study',
  ]);
  for (const [name, , expectedCaption] of TOUR_STEPS) {
    if (name === '07-study') { const image=await readFile(join('evidence','study','study-1366.png')); assert.deepEqual([...image.subarray(0,8)],[137,80,78,71,13,10,26,10]); const study=JSON.parse(await readText(join('evidence','study','study-1366.txt'),'utf8')); assert.equal(study.rows,10); assert.match(study.copy,/Recorded 2026-12-30/); continue; }
    const image = await readFile(join('evidence', 'tour', `${name}.png`));
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${name} must be PNG`);
    assert.ok((await stat(join('evidence', 'tour', `${name}.png`))).size > 1_000, `${name} should show useful content`);
    const caption = await readFile(join('evidence', 'tour', `${name}.caption.txt`), 'utf8');
    assert.equal(caption.trim(), expectedCaption);
    assert.match(caption, /fixture|local/i);
  }
  for (const name of ['02-knit-before', '02-knit-unravel']) {
    const image = await readFile(join('evidence', 'tour', `${name}.png`));
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok((await stat(join('evidence', 'tour', `${name}.png`))).size > 1_000);
    assert.match(await readFile(join('evidence', 'tour', `${name}.caption.txt`), 'utf8'), /fixture|local|unravel/i);
  }
});

test('tour capture manifest covers every refreshed screenshot and caption', async () => {
  assert.equal(TOUR_CAPTURE_NAMES.length, 11);
  for (const name of TOUR_CAPTURE_NAMES) {
    const image = await readFile(join('evidence', 'tour', `${name}.png`));
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok((await stat(join('evidence', 'tour', `${name}.png`))).size > 1_000, `${name} must contain rendered content`);
    assert.match(await readFile(join('evidence', 'tour', `${name}.caption.txt`), 'utf8'), /fixture|local|unravel/i);
  }
  const desktop = JSON.parse(await readFile('evidence/tour/01-first-view-1366x720.viewport.json', 'utf8'));
  assert.deepEqual([desktop.width, desktop.height], [1366, 720]);
  assert.ok(desktop.documentWidth <= 1366);
});

test('first-view captures use the app default theme and direct root route', async () => {
  assert.equal(FIRST_VIEW_ROUTE, '/');
  const source = await readText('tools/tour.mjs', 'utf8');
  assert.doesNotMatch(source, /navigate\(`\$\{base\}\/\?theme=grandma`\)/);
  assert.match(source, /navigate\(`\$\{base\}\$\{FIRST_VIEW_ROUTE\}`\)/);
});

test('adoption impact check requires real observations and states current limit', async () => {
  const guide = await readText('docs/ADOPT.md', 'utf8');
  assert.match(guide, /start when a maintainer first notices a failed Actions run/i);
  assert.match(guide, /observation count and median elapsed time/i);
  assert.match(guide, /No maintainer outcome has been measured/i);
  assert.match(guide, /repo,run_url,real,run_conclusion,run_date,first_seen_at,check_opened_at,elapsed_minutes\n/);
  assert.match(guide, /trial_id,repo,real,instruction_version,cohort,start_date,completion_date,stopped_at_step,reason/);
  assert.match(guide, /matching HTTPS GitHub Actions run URL/);
  assert.match(guide, /trial_id,repo,real,instruction_version,cohort,start_date,completion_date,stopped_at_step,reason/);
  assert.match(guide, /blank record format, not collected results/i);
});

test('first-view evidence includes exact phone and desktop captures', async () => {
  for (const [name, width, height] of [['00-first-view-390', 390, 844], ['01-first-view-1280x720', 1280, 720], ['01-first-view', 1280, 900]]) {
    const image = await readFile(join('evidence', 'tour', `${name}.png`));
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(image.readUInt32BE(16), width);
    assert.equal(image.readUInt32BE(20), height);
    assert.match(await readFile(join('evidence', 'tour', `${name}.caption.txt`), 'utf8'), /fixture|phone|local/i);
    const metrics = JSON.parse(await readFile(join('evidence', 'tour', `${name}.viewport.json`), 'utf8'));
    assert.equal(metrics.width, width);
    assert.equal(metrics.height, height);
    assert.ok(metrics.documentWidth <= width, `${name} must not scroll horizontally`);
    assert.ok(metrics.lastKnitFont >= 16, `last-knit must remain readable at 16px on both views`);
    assert.ok(metrics.bodyFont >= 16, `${name} body copy must be at least 16px`);
    assert.equal(metrics.imageLoaded, true, `${name} must show the rendered sweater, not an unloaded frame`);
    assert.equal(metrics.imageVisibility, 'visible');
    const heroTarget = width <= 650 ? 270 : height <= 720 ? 450 : 580;
    assert.ok(metrics.sweaterWidth >= heroTarget, `the sweater should fit the responsive first-view hero target (${heroTarget}px)`);
    assert.ok(metrics.textAreaRatio >= 0.025, `${name} needs visible text content, not just a frame`);
    assert.ok(metrics.textAreaRatio <= 1, `${name} visible text measurement must stay inside the screenshot`);
    assert.ok(metrics.keywords.length >= 2, `${name} must show the first-view content and actions`);
    assert.equal(metrics.sweaterVisible, true, `${name} must show the sweater in the first viewport`);
    for (const field of ['sourceVisible', 'knitVisible', 'roastVisible']) assert.equal(metrics[field], true, `${name} must show ${field} in the first viewport`);
    assert.ok(metrics.visibleInteractiveControls <= 6, `${name} must have at most six visible controls`); assert.equal(metrics.moreOpen, false);
  }
});

test('all first-view PNG dimensions match their machine-readable viewport records', async () => {
  for (const name of ['00-first-view-390', '01-first-view-1280x720', '01-first-view']) {
    const png = await readFile(join('evidence', 'tour', `${name}.png`));
    const metrics = JSON.parse(await readFile(join('evidence', 'tour', `${name}.viewport.json`), 'utf8'));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), metrics.width, `${name}: PNG width must match metrics`);
    assert.equal(png.readUInt32BE(20), metrics.height, `${name}: PNG height must match metrics`);
    assert.equal(metrics.imageLoaded, true);
    assert.ok(metrics.documentWidth <= metrics.width);
    assert.match(metrics.sourceLabel, /recorded github data.*not live/i, `${name} must label the recorded data before the demo action`);
    assert.equal(metrics.knitLabel, 'Knit now', `${name} must keep the primary action clear`);
  }
});

test('phone and desktop first views clearly label the recorded source as not live', async () => {
  for (const name of ['00-first-view-390', '01-first-view-1280x720', '01-first-view']) {
    const metrics = JSON.parse(await readFile(join('evidence', 'tour', `${name}.viewport.json`), 'utf8'));
    assert.equal(metrics.sourceVisible, true);
    assert.ok(metrics.sourceChipHeight <= 48, `${name} source label should stay compact above the fold`);
    assert.match(metrics.sourceLabel, /recorded github data.*not live/i);
  }
});

test('phone and desktop first views keep the main demo action explicit', async () => {
  for (const name of ['00-first-view-390', '01-first-view-1280x720', '01-first-view']) {
    const metrics = JSON.parse(await readFile(join('evidence', 'tour', `${name}.viewport.json`), 'utf8'));
    assert.equal(metrics.knitVisible, true);
    assert.equal(metrics.knitLabel, 'Knit now');
  }
});

test('tour script records visible first-view actions as acceptance evidence', async () => {
  const source = await readText('tools/tour.mjs', 'utf8');
  for (const field of ['sourceVisible', 'knitVisible', 'roastVisible']) assert.ok(source.includes(field), `missing first-view proof for ${field}`);
  for (const field of ['sourceLabel', 'knitLabel']) assert.ok(source.includes(field), `missing first-view trust/action proof for ${field}`);
  assert.match(source, /recorded github data\.\*not live/);
  assert.match(source, /lacks visible first-view content or actions/);
  assert.match(source, /attempt < 100/, 'wait for the browser profile lock to clear before cleanup');
  assert.match(source, /directory === out \? 580 : 450/, 'enforce a prominent desktop hero size that the two-column layout can render while retaining historical capture limits');
  assert.match(source, /height <= 720 \? 450/, 'require the compact desktop hero to remain visible at 1280x720');
  assert.match(source, /latest\.revealFinished/, 'wait for the progressive reveal to settle before taking first-view captures');
  assert.match(await readText('public/index.html', 'utf8'), /window\.__revealFinished=true/, 'expose a completion signal after the final sweater is shown');
});


test('primary controls keep a phone-friendly minimum touch height', async () => {
  const page = await readText('public/index.html', 'utf8');
  assert.ok(page.indexOf('<section class="card sweater-card"') < page.indexOf('<form id="repo-search"') && page.indexOf('<form id="repo-search"') < page.indexOf('<div id="repo-results"'), 'optional repository search follows the hero so it cannot push first-view controls below the fold');
  assert.ok(page.includes("min-height:44px"));
  assert.ok(page.includes("width:min(100%,720px)")); assert.match(page, /<details id="more"><summary>More<\/summary>/);
  assert.match(page, /#last-knit\{[^}]*font-size:1rem/);
  assert.doesNotMatch(page, /demo fixture/i, 'the page must not use the old demo-fixture wording');
  assert.doesNotMatch(page, /[Ãâï¿�]/, "page source must not contain mojibake");
});
