# Ugly Sweater CI

[![CI](https://github.com/eliosaliba166-bit/ugly-sweater-ci/actions/workflows/test.yml/badge.svg)](https://github.com/eliosaliba166-bit/ugly-sweater-ci/actions/workflows/test.yml)

Ugly Sweater CI reads GitHub Actions through a Fly Sprites connector. It turns failed checks into patches, flaky candidates into blinking bulbs, and skipped checks into holes. It can read its own CI at **eliosaliba166-bit/ugly-sweater-ci**. Fly keeps the GitHub token outside the Sprite. The app never writes to GitHub.

## Local demo

Requirements: Node.js 22+. No npm packages.

**Offline fixture:** run `node mock-gateway.mjs` in one terminal. In another, set `GATEWAY_BASE=http://127.0.0.1:8081/v1/gateway`, `GITHUB_CONNECTION_ID=fixture`, `SWEATER_REPO=eliosaliba166-bit/sweater-test-lab`, then run `node server.mjs` and open localhost:8080. The data is recorded fixture material, not live.

**First 10 seconds:** the page labels the source as recorded and not live. Press **Knit now**, inspect a named failure patch, then open Judge mode to see the gateway paths. The screen and tour use recorded fixture responses; this does not demonstrate a live connector or owner outcome.

**Connector mode:** on a Fly Sprite, configure the GitHub connector in Fly, set `GITHUB_CONNECTION_ID` and `SWEATER_REPO=owner/name`, then run `node server.mjs`. The app uses the platform gateway and performs read-only requests.

The 12 synthetic scenario checks cover code paths. They do not measure user outcomes. See the [five-step screenshot walkthrough](docs/ADOPT-SCREENSHOTS.md), the [adoption and measurement guide](docs/ADOPT.md), and the [frozen owner-trial protocol](docs/OWNER-TRIAL-PROTOCOL.md) with its empty [recording template](docs/impact-trial-template.json). The CI workflow shows how this repository runs its checks; it does not prove that other teams use the tool. Run checks with `npm test`.

The recorded study dated 2026-12-30 covers 10 public repositories and 8 runs each (80 runs), with 2 failed jobs and 0 flaky candidates. It used read-only public GitHub Actions gateway requests, at most 12 calls per repository, and two repositories concurrently. The sample contained no flaky candidates; it does not measure the tool's accuracy. This says nothing about project quality. It is recorded, not live; no maintainer validation or user outcomes were measured. Public scores count failures and flaky candidates only; skipped jobs remain visible as sweater holes.

![First view at 1280 by 720 pixels, using recorded repository data in a local mock; not a live site](evidence/tour/01-first-view-1280x720.png)

## Limits

No live connector or deployment is verified by this repository's local tests. The screenshot and offline mode use recorded fixture data. User benefit, Sprite resource use, uptime, and actual Fly cost have not been measured. Set a $1 spend limit. See [security](docs/SECURITY.md), [architecture](docs/ARCHITECTURE.md), [deployment steps](DEPLOY.md), and [owner status](STATUS-FOR-OWNER.md).



Where is the AI? No model runs inside the agent. It classifies GitHub Actions evidence with deterministic rules, uses template roasts, and shows a checkable decision log; Codex and Claude Code helped write the code.
