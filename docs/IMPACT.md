# Impact evidence

## Problem and audience

Flaky CI wastes engineering time when a check fails in one attempt and passes in another. Ugly Sweater CI is for maintainers and contributors who need a quick, shareable view of public workflow results.

## What it adds

A CI dashboard is useful for investigation. This project adds an instantly readable health image and a compact flaky candidate report generated from public Actions data, with the source date and limits attached. The image is a summary, not a diagnosis.

## What has been measured

The recorded study dated 2026-12-30 sampled 10 selected public repositories, up to 8 completed runs each (80 runs total), using read-only public GitHub Actions gateway requests, at most 12 calls per repository, and 2 repositories processed concurrently. It observed 2 failed jobs and 0 flaky candidates. The sample contained no flaky candidates; it does not measure the tool's accuracy. This says nothing about project quality. A flaky candidate is not proof, no maintainer validated the findings, and the data is recorded rather than live. Skipped-job counts remain visible but do not reduce the public score.

## What has not been measured

Users, adoption, time saved, investigation time, maintainer agreement, and changes to CI reliability have not been measured. No benefit or project quality claim follows from the study.

## Current evidence boundary

The recorded sample is selected activity, not a before-and-after comparison or a representative sample of repositories. Its 2 failed jobs and 0 flaky candidates describe only those 80 runs. A local screenshot, fixture, synthetic scenario, or successful setup walkthrough cannot fill the missing owner-trial, reviewer, or outcome evidence. Keep each future evidence source separate and report its count and denominator before stating a rate.

The separate `summarizeImpactReviews` review ledger reports syntactically complete rows that have no matching source run as `unreferenced`; they do not enter the review numerator or denominator. Duplicate source rows are reported, conflicting submitter IDs make that run unreviewable, and runs without a valid submitter are excluded from the reviewable denominator. The ledger cannot confirm the reviewer opened the run. Treat it as bookkeeping, not as proof of product impact.

If more than one valid review row names the same run, the ledger counts exact repeats once. If those rows disagree on reviewer, time, fields checked, disposition, or note, it excludes the whole run as ambiguous. Row order cannot choose a match or mismatch. `duplicates` reports the extra rows and `ambiguous_reviews` reports conflicting run groups; an ambiguous run stays unreviewed. This does not establish that a reviewer opened the source run or that the product helped anyone.

Future review rows should preserve the canonical `run_url`, a pseudonymous `entered_by` ID for the source row, a different pseudonymous reviewer ID, `reviewed_at`, and the `conclusion`, `date`, and check categories; the recorded outcome is `match`, `mismatch`, or `unavailable`. The local ledger rejects a reviewer ID matching `entered_by`, but both IDs are owner-reported and this does not prove who opened a run. Include every eligible attempt in that window, including incomplete attempts; start a separately named cohort when the protocol changes. Those records do not prove the product caused a faster diagnosis or a successful setup. There are no owner trials, maintainer outcomes, or real-repository comparisons available.

For a future owner report, the reviewer must open each canonical Actions run URL; a valid row by itself is not verified evidence, and review outside this summary stays separate. Report completed trials divided by all unique started trials and mismatches divided by checks compared. Keep cohorts separate. These rates do not establish time saved, adoption, or benefit. Synthetic fixtures, screenshots, and local timings are not evidence of user benefit.

The machine-readable summary keeps owner trials, independent run review, diagnosis time, matched baseline, maintainer outcome, and adoption as separate evidence gaps. A submitted owner record does not fill the independent-review gap; a matched baseline is descriptive and does not establish a causal effect. Empty or fixture-only inputs leave each unsupported outcome marked `not measured`.

Trial IDs are scoped to their repository and compared case-insensitively; separate repositories can use the same ID. These entries are owner-reported and are not independently checked. If diagnosis duration is collected, define it from the first-seen timestamp to the owner's check-opened timestamp. Use all started trials in the denominator, including stopped and in-progress trials.

## Owner-trial readiness (not results)

The protocol is now frozen in [`OWNER-TRIAL-PROTOCOL.md`](OWNER-TRIAL-PROTOCOL.md); [`impact-trial-template.json`](impact-trial-template.json) is deliberately empty. Neither file records a participant or result.

Before the first invitation, freeze the task, instruction version, start/stop events, and outcome fields in a dated protocol. Keep every started attempt, including stopped and in-progress attempts, in the setup denominator. Ask an independent reviewer to open each cited Actions run and retain the run URL, fields checked, disposition, and a short note. Compare diagnosis time only within a separately named cohort using the same definitions and a baseline collected before the tool is shown. These steps make later evidence auditable; they are not evidence of benefit. As of this wave, all three evidence streams remain unmeasured.

### Evidence gates before reporting an outcome

1. **Owner trial:** record the frozen instruction version, repository, start event, completion or stop event, and every started attempt. Report completed starts over all valid starts; keep stopped and in-progress starts in the denominator. Do not count a local walkthrough as an owner trial.
2. **Independent check:** use a reviewer who did not enter the row. The reviewer must open the canonical public Actions run, compare its date, conclusion, and named checks with the row, and record match, mismatch, or unavailable. Report compared checks and mismatches as counts as well as a rate. A submitted row alone is not a review.
3. **Outcome comparison:** collect the same diagnosis measure before showing the tool and after it is used, with identical start/stop definitions and separately named cohorts. Report observation counts, medians, exclusions, and missing values. Do not attribute a change to the tool from an unmatched or self-reported comparison.

These gates define what evidence would be needed; they do not close the gaps. Current owner-trial, independent-review, baseline, adoption, and maintainer-outcome counts are zero recorded observations, so outcome rates and benefit remain **not measured**.
## Adoption paths

1. Add the health badge to a README:

   ```md
   [![CI sweater health](https://YOUR-SPRITE-URL/api/repo/badge.svg?name=OWNER/REPO)](https://YOUR-SPRITE-URL/?repo=OWNER%2FREPO)
   ```

2. Embed the sweater card on a project page:

   ```html
   <iframe title="CI sweater" src="https://YOUR-SPRITE-URL/embed?repo=OWNER%2FREPO" style="display:block;width:100%;height:100vh"></iframe>
   ```

3. Copy a Markdown report into a PR comment by hand:

   ```md
   CI snapshot (recorded DATE, not live): [OWNER/REPO report](https://YOUR-SPRITE-URL/api/report.md)
   Flaky entries are candidates for review, not confirmed flakes. Please inspect the linked workflow before acting.
   ```

Replace the placeholders with the owner's Sprite URL and repository. These snippets describe manual sharing; the app does not post to GitHub.
