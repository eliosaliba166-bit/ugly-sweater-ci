# Local performance evidence

Measured locally on 2026-12-30 with Node v24.16.0 and the synthetic eight-job fixture. These figures are not Sprite or network measurements.

- Sweater render: 100 measured renders, 0.007 ms mean, 0.020 ms p95; SVG 1,542 bytes (`node tools/measure-monorepo.mjs`).
- Agent soak: 500 synthetic polls in 3,011.8 ms (6.024 ms mean); 1,471,072-byte before/after heap delta; history/log retained at 12/100 (`node tools/soak.mjs`). This is a single process heap delta, not peak or retained memory.
- The last local HTTP timing remains the 2026-12-29 mock-server record above: first observed SVG request 1.94 ms; 200 requests averaged 0.43 ms, p95 0.60 ms. It is not a current run or Sprite timing.

## Wave 48M study page budgets

Measured locally on 2026-12-30 with Node v24.16.0. Served `/study` HTML: 4,702 bytes; empty `/api/study` response: 29 bytes. The explicit demo screenshot fixture is separate and not a repository measurement. Enforced budgets: study HTML at most 20,000 bytes and study JSON at most 100,000 bytes. `node tools/a11y-check.mjs` also checked landmarks, focus styling, reduced motion, empty state, and contrast; failures: 0. Chromium screenshots at 390px and 1366px have no horizontal page overflow; these are local browser captures, not physical-device measurements.
