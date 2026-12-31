# CI seasons study

Recorded: 2026-12-30 (not live). 10 selected repositories, 80 completed runs.

Method: Read-only public GitHub Actions gateway study; up to the last 8 completed runs per repository, at most 12 gateway calls per repository, 2 repositories processed concurrently.

Public view formula: failures and flaky candidates only; skipped jobs are not penalized.

| Repository | Status | Runs | Jobs analysed | Failed jobs | Flaky candidates | Skipped | Public CI score | API calls | Latency (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| vercel/next.js | measured | 8 | 9 | 0 | 0 | 4 | 100 | 10 | 4453 |
| facebook/react | measured | 8 | 4 | 0 | 0 | 0 | 100 | 10 | 5326 |
| nodejs/node | measured | 8 | 13 | 0 | 0 | 5 | 100 | 10 | 4042 |
| pytorch/pytorch | measured | 8 | 14 | 0 | 0 | 13 | 100 | 10 | 4658 |
| microsoft/vscode | measured | 8 | 1 | 0 | 0 | 0 | 100 | 11 | 4538 |
| rust-lang/rust | measured | 8 | 20 | 1 | 0 | 9 | 92 | 10 | 4638 |
| django/django | measured | 8 | 13 | 1 | 0 | 7 | 92 | 10 | 3418 |
| home-assistant/core | measured | 8 | 32 | 0 | 0 | 24 | 100 | 10 | 4112 |
| kubernetes/kubernetes | measured | 8 | 8 | 0 | 0 | 0 | 100 | 10 | 5021 |
| golang/go | measured | 8 | 40 | 0 | 0 | 32 | 100 | 10 | 4685 |

Limits: Small sample: 10 selected public repositories. Last 8 completed runs only. A flaky candidate is not proof of a flaky test. No maintainer validation. Local result is recorded, not live. Nothing here rates project quality; a flaky candidate is not proof and no maintainer validation was performed.
