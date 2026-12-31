// SPDX-License-Identifier: MIT
const REVIEW_FIELDS = ['conclusion', 'date', 'check categories'];
const MAX_ROWS = 10_000;

function canonicalRun(value) {
  if (typeof value !== 'string' || value !== value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || (url.hostname !== 'github.com' && !url.hostname.endsWith('.ghe.com')) || url.username || url.password || url.port || url.search || url.hash) return null;
    if (!/^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/actions\/runs\/\d+$/i.test(url.pathname)) return null;
    return `${url.origin}${url.pathname}`.toLowerCase();
  } catch { return null; }
}

/** Validate the bookkeeping of independent review rows against supplied run records.
 * This checks references and completeness only; it cannot verify what a reviewer saw.
 */
export function summarizeImpactReviews({ records = [], reviews = [], asOf = new Date() } = {}) {
  if (!(asOf instanceof Date) || !Number.isFinite(asOf.valueOf())) throw new TypeError('asOf must be a valid Date');
  if (!Array.isArray(records) || !Array.isArray(reviews)) throw new TypeError('records and reviews must be arrays');
  if (records.length > MAX_ROWS || reviews.length > MAX_ROWS) throw new RangeError(`review input exceeds ${MAX_ROWS} rows`);
  const sourceRows = new Map();
  let invalidSources = 0, duplicateRecords = 0;
  for (const row of records) {
    const run = canonicalRun(row?.run_url);
    if (!run) { invalidSources++; continue; }
    const submitter = /^[A-Za-z][A-Za-z0-9_-]{2,31}$/.test(row?.entered_by || '') ? row.entered_by.toLowerCase() : null;
    if (!submitter) invalidSources++;
    const entries = sourceRows.get(run) || [];
    if (entries.length) duplicateRecords++;
    entries.push(submitter);
    sourceRows.set(run, entries);
  }
  const referenced = new Set(sourceRows.keys());
  const submitters = new Map([...sourceRows].map(([run, entries]) => [run, entries.length && entries[0] && entries.every(entry => entry === entries[0]) ? entries[0] : null]));
  const ambiguousRuns = [...sourceRows].filter(([run, entries]) => entries.length > 1 && new Set(entries).size > 1).length;
  const reviewableRuns = [...submitters.values()].filter(Boolean).length;
  const validRows = new Map();
  let invalid = 0, duplicates = 0, unreferenced = 0;
  for (const row of reviews) {
    const run = canonicalRun(row?.run_url);
    const datePart = typeof row?.reviewed_at === 'string' ? row.reviewed_at.slice(0, 10) : '';
    const parsedCalendar = /^\d{4}-\d\d-\d\d$/.test(datePart) ? new Date(`${datePart}T00:00:00Z`) : null;
    const calendarDate = parsedCalendar && Number.isFinite(parsedCalendar.valueOf()) && parsedCalendar.toISOString().slice(0, 10) === datePart;
    const reviewed = typeof row?.reviewed_at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?Z$/.test(row.reviewed_at)
      && calendarDate && Number.isFinite(Date.parse(row.reviewed_at)) && Date.parse(row.reviewed_at) <= asOf.valueOf();
    const fields = typeof row?.fields_checked === 'string' ? row.fields_checked.split(';').map(value => value.trim().toLowerCase()).filter(Boolean) : [];
    const valid = run && /^[A-Za-z][A-Za-z0-9_-]{2,31}$/.test(row?.reviewer_id || '') && reviewed
      && fields.length === REVIEW_FIELDS.length && new Set(fields).size === REVIEW_FIELDS.length
      && REVIEW_FIELDS.every(field => fields.includes(field)) && ['match', 'mismatch', 'unavailable'].includes(row?.disposition)
      && typeof row?.note === 'string' && row.note.trim().length >= 8 && row.note.length <= 500;
    if (!valid) { invalid++; continue; }
    if (!referenced.has(run)) { unreferenced++; continue; }
    const submitter = submitters.get(run);
    if (!submitter || row.reviewer_id.toLowerCase() === submitter) { invalid++; continue; }
    const rows = validRows.get(run) || [];
    rows.push(row);
    validRows.set(run, rows);
  }
  const counts = { match: 0, mismatch: 0, unavailable: 0 };
  let ambiguousReviews = 0;
  for (const rows of validRows.values()) {
    if (rows.length > 1) duplicates += rows.length - 1;
    const signature = row => JSON.stringify([row.reviewer_id.toLowerCase(), row.reviewed_at, row.fields_checked.split(';').map(value => value.trim().toLowerCase()).sort(), row.disposition, row.note.trim()]);
    if (new Set(rows.map(signature)).size !== 1) {
      if (rows.length > 1) ambiguousReviews++;
      continue;
    }
    counts[rows[0].disposition]++;
  }
  return {
    reviewed_as_of: asOf.toISOString(),
    supplied_runs: referenced.size,
    reviewable_runs: reviewableRuns,
    referenced_reviews: counts.match + counts.mismatch + counts.unavailable,
    unreviewed: Math.max(0, reviewableRuns - counts.match - counts.mismatch - counts.unavailable),
    ...counts,
    invalid,
    duplicates,
    unreferenced,
    invalid_sources: invalidSources,
    duplicate_records: duplicateRecords,
    ambiguous_runs: ambiguousRuns,
    ambiguous_reviews: ambiguousReviews,
    unresolved_mismatches: counts.mismatch,
    verification: 'review bookkeeping only; reviewer observations not independently verified',
  };
}

export const IMPACT_REVIEW_FIELDS = REVIEW_FIELDS;
