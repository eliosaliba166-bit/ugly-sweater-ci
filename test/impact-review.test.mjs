// SPDX-License-Identifier: MIT
import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeImpactReviews } from '../tools/impact-review.mjs';

const run = 'https://github.com/owner/repo/actions/runs/93';
const review = (overrides = {}) => ({
  run_url: run, reviewer_id: 'reviewer_a1', reviewed_at: '2026-12-30T16:00:00Z',
  fields_checked: 'conclusion;date;check categories', disposition: 'match', note: 'Conclusion and check categories agree.',
  ...overrides,
});

test('Impact review ledger reconciles exact runs and keeps mismatch outcomes visible', () => {
  const result = summarizeImpactReviews({
    records: [{ run_url: run, entered_by: 'owner_1' }, { run_url: 'https://github.com/owner/repo/actions/runs/94', entered_by: 'owner_1' }],
    reviews: [review(), review({ run_url: 'https://github.com/owner/repo/actions/runs/94', disposition: 'mismatch', note: 'Run conclusion differs from supplied row.' })],
    asOf: new Date('2026-12-30T17:00:00Z'),
  });
  assert.deepEqual({ runs: result.supplied_runs, reviewed: result.referenced_reviews, match: result.match, mismatch: result.mismatch, open: result.unresolved_mismatches, unreviewed: result.unreviewed },
    { runs: 2, reviewed: 2, match: 1, mismatch: 1, open: 1, unreviewed: 0 });
  assert.match(result.verification, /bookkeeping only.*not independently verified/);
});

test('Impact review ledger rejects future, incomplete, duplicated, and unlinked rows', () => {
  const result = summarizeImpactReviews({
    records: [{ run_url: run, entered_by: 'owner_1' }],
    reviews: [
      review(), review(), review({ reviewer_id: 'owner_1' }),
      review({ run_url: 'https://github.com/other/repo/actions/runs/95', entered_by: 'owner_1' }),
      review({ reviewed_at: '2026-12-31T00:00:00Z' }),
      review({ fields_checked: 'conclusion;date' }),
      review({ reviewed_at: '2026-02-30T16:00:00Z' }),
    ],
    asOf: new Date('2026-12-30T17:00:00Z'),
  });
  assert.deepEqual({ match: result.match, duplicates: result.duplicates, invalid: result.invalid, unreferenced: result.unreferenced, unreviewed: result.unreviewed },
    { match: 1, duplicates: 1, invalid: 4, unreferenced: 1, unreviewed: 0 });
});

test('Impact review ledger isolates ambiguous source rows and excludes ownerless runs from denominator', () => {
  const result = summarizeImpactReviews({
    records: [
      { run_url: run, entered_by: 'owner_1' },
      { run_url: run.toUpperCase().replace('HTTPS://', 'https://'), entered_by: 'owner_2' },
      { run_url: 'https://github.com/owner/repo/actions/runs/97', entered_by: 'bad id' },
      { run_url: 'https://github.com/owner/repo/actions/runs/98', entered_by: 'owner_3' },
    ],
    reviews: [
      review({ reviewer_id: 'reviewer_b', note: 'Checked conflicting source entries.' }),
      review({ run_url: 'https://github.com/owner/repo/actions/runs/97', reviewer_id: 'reviewer_c', note: 'No valid source submitter.' }),
      review({ run_url: 'https://github.com/owner/repo/actions/runs/98', reviewer_id: 'reviewer_d' }),
    ],
    asOf: new Date('2026-12-30T17:00:00Z'),
  });
  assert.deepEqual({ supplied: result.supplied_runs, reviewable: result.reviewable_runs, ambiguous: result.ambiguous_runs,
    duplicateRecords: result.duplicate_records, invalidSources: result.invalid_sources, invalid: result.invalid,
    reviewed: result.referenced_reviews, unreviewed: result.unreviewed },
  { supplied: 3, reviewable: 1, ambiguous: 1, duplicateRecords: 1, invalidSources: 1, invalid: 2, reviewed: 1, unreviewed: 0 });
});

test('Impact review ledger accepts enterprise Actions hosts and bounds slow inputs', () => {
  const gheRun = 'https://example.ghe.com/owner/repo/actions/runs/96';
  const result = summarizeImpactReviews({ records: [{ run_url: gheRun, entered_by: 'owner_1' }], reviews: [review({ run_url: gheRun })], asOf: new Date('2026-12-30T17:00:00Z') });
  assert.equal(result.match, 1);
  assert.throws(() => summarizeImpactReviews({ records: [], reviews: Array(10_001).fill(review()) }), /exceeds 10000 rows/);
});
