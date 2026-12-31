# Local resource budget (fixture load)

Measured on 2026-12-30 on local Windows, not on a Fly Sprite. `node tools/load-local.mjs` sent 1,000 successful `/api/v1/health` requests in batches of 20: 1,108.6 ms total (902.1 requests/second), 0.875 seconds of server CPU, and 61.63 MiB server working set after the run. One run is a smoke measurement, not a peak or sustained-load guarantee.

Operational guardrails for the public lookup are 20 requests per source IP per hour and 200 per app process per hour. These counters reset on restart and are per instance. The health endpoint is not part of that lookup limit. A conservative local deployment budget is one CPU core and 128 MiB memory; Sprite capacity and limits need a separate measurement.

The Fly cost model is usage based: a sleeping Sprite costs almost nothing; set an owner spend limit of $1. This is a planning statement, not a measured bill.

Repeat locally with `npm run load-local`. The result can vary by machine and background load.
