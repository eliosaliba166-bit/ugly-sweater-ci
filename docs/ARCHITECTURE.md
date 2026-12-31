# Architecture

![SVG architecture diagram](architecture.svg)

The connector gateway holds GitHub credentials. The Sprite requests recent repository Actions data, normalizes it through src/gateway.mjs, and the scheduled agent persists a bounded snapshot and deterministic SVG. server.mjs serves the page and APIs; the embed uses the same sweater and badge routes. Public repository search validates metadata before reading Actions. The app does not write to GitHub.
