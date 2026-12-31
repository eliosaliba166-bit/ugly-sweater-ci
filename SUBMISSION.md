# Ugly Sweater CI submission

## Form (two sentences)

Ugly Sweater CI reads GitHub Actions results through a Fly Sprites connector and turns failures, flaky candidates, and skipped jobs into a sweater with a visible decision log. Its recorded 2026-12-30 sample covers 10 public repositories and 80 runs, finding 2 failed jobs and 0 flaky candidates; that small sample says nothing about project quality.

## Description (120 words)

Ugly Sweater CI turns GitHub Actions checks into a sweater. Failures become patches, flaky checks become blinking bulbs, and skipped checks become holes. It runs on a Fly Sprite and reads results through a Sprites connector, keeping GitHub credentials outside the app. Search a public repository, compare two, and inspect check evidence. Decision log explains each classification. Flaky checks show a failed run followed by a pass on the same commit; repeated failures stay red. Roasts are templates, and no model runs inside the agent. A recorded study dated 2026-12-30 sampled 10 repositories and 80 runs: 2 failed jobs, 0 flaky candidates. This sample says nothing about project quality. No maintainer validation, user impact, or time saved has been measured.

## AI tools

Codex and Claude Code helped write the code and documentation. No model runs inside the agent.

## Honest limits

The study used read-only public GitHub Actions gateway requests, up to the last 8 completed runs per repository, at most 12 calls per repository, and two repositories concurrently. It is recorded, not live; a flaky candidate is not proof, and no maintainer validation was performed. No flaky candidates appeared in the sample; this does not measure the tool's accuracy. This says nothing about project quality. Live connector behavior, Sprite deployment, cost, uptime, adoption, maintainer outcomes, and contest result remain unverified or unmeasured. Synthetic checks are code-path checks, not production outcomes. The app does not post to GitHub.

## Links

- Live URL: https://sweater-capx6.sprites.app (owner-reported; current deployment not rechecked)
- Repository: https://github.com/eliosaliba166-bit/ugly-sweater-ci

## Video

See [video details and checks](video/README.md). The 12 current PNG frames show the local sweater, decision log, share previews, Knit now, Judge mode, adoption steps, and study limits. The older eight-scene MP4 is excluded from the release and export packages; rebuild it before upload. Scene labels say LOCAL BUILD unless a live capture succeeds.
