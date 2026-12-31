# Owner trial protocol (v1.1)

Frozen 2026-12-31, before any owner trial. This is a protocol and empty recording template, not a trial result. The companion `impact-trial-template.json` has zero rows.

## Task and cohort

For each separately named cohort, give a participant the same public failed GitHub Actions run and the same version of the tool. Ask them to identify the failed check and open its evidence. Do not use a local fixture as a participant trial. Record the repository, canonical run URL, instruction version, cohort, and whether it is baseline or post-use before the attempt. Do not combine cohorts after changing instructions or reclassify a cohort after seeing its results.

Use this exact task prompt: “Using this sweater page, identify one failed check in the linked GitHub Actions run and open the evidence for that check. Tell me when you are done.” Do not explain where the answer appears or coach the participant. Start timing when the participant receives the prompt; end when the named check evidence is open. Record the run URL and check name so an independent reviewer can confirm the task was possible.

Create one copy of the template per cohort and instruction version. Do not overwrite an earlier cohort file. If instructions change, assign a new version before collecting starts and report the cohorts separately.

## Events and denominator

Start at the first instruction step. Record every unique started attempt, including stopped and unfinished attempts. A completed attempt has a completion date and no stop step. A stopped attempt has a stop step and reason. An in-progress attempt has neither. Preserve the original start date. The setup completion rate is completed unique starts divided by all valid unique starts; report stopped, in-progress, invalid, and duplicate counts separately. IDs are case-insensitive within a repository. Use a random study ID with no name, email, account handle, or key that can identify a participant; keep any contact or consent record outside this project and out of the trial files.

Also record task availability and participant withdrawal separately from setup completion. If the canonical run is unavailable, access is denied, or the participant declines before starting, record an exclusion with its reason in `exclusions.csv`; do not count it as a start or silently discard it. The exclusion file records repository, date, and reason, without participant identity. The summary reports valid exclusions and invalid exclusion rows separately. If the participant starts and then stops, keep that attempt in the denominator. Report exclusions beside (not inside) the started-attempt denominator.

## Diagnosis and independent review

For diagnosis duration, record the first-seen and check-opened timestamps for the same real failed run; elapsed whole minutes must equal their timestamp difference. Do not infer time saved from a single duration. An independent reviewer must open each canonical Actions run and compare its date, conclusion, and named check categories. Record reviewer and source-entry IDs, timestamp, fields checked, disposition, and a short note. A submitted row is bookkeeping until a reviewer actually checks the run.

## Reporting gate

Before claiming an outcome, collect a baseline and a post-use cohort with the same task and event definitions. Report counts, denominators, medians, exclusions, missing values, and mismatches. Keep owner-reported records distinct from independently checked records. If no rows exist, say “not measured”; never convert an empty template or local demo into impact evidence.

Predeclare the primary measure and comparison before collecting either cohort. The primary measure is completed unique starts / all valid unique starts; diagnosis time is secondary and is reported only for valid, independently checked real-run records. Show the raw numerator and denominator for each cohort. A difference describes these cohorts only; it does not establish that the tool caused the difference or that the result generalizes.

## Evidence checklist

Before summarizing, confirm every row has a real repository and canonical run URL; the run is public and failed; dates are not in the future; each start has exactly one status (completed, stopped, or in progress); and every review names a different person from the row submitter. Missing evidence stays missing and is reported as such. This checklist does not prove that a participant or reviewer did the recorded work.

## Additional evidence safeguards (v1.1)

Before the first invitation, freeze the canonical run URL and expected failed check name for each task version. Keep the answer key outside participant-facing materials. A task is correct only when the participant opens evidence for that named check in that run; opening the sweater or a different check is not completion of the task.

Report task correctness separately from setup completion. For every started attempt, retain the expected check, the participant-reported check, and an independent review disposition (match, mismatch, or unavailable). Missing answers and unavailable evidence are reported as missing or unavailable, never counted as correct and never silently removed from the denominator.

Withdrawals after a start remain in the started denominator and are reported as stopped with the withdrawal step. A withdrawal before the first instruction step is an exclusion. Do not collect names, contact details, screen recordings, or unrelated repo content in this project; the protocol is not consent or privacy approval for a participant study.

An independent reviewer can check the public run and the recorded check name, but cannot prove who performed the task or that timing was recorded accurately. Report review bookkeeping separately from observed participant outcomes; neither review rows nor a completed protocol establish user benefit.
