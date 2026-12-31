# Security

The GitHub token stays in the Fly Sprites connector and never enters the Sprite process. Gateway calls are read-only; public lookup checks that GitHub metadata explicitly identifies a repository as public and active before requesting Actions results. Unclear or private metadata stops the lookup.

The public lookup is not an authorization boundary for a connector that has already been granted broad access. Configure the connector's repository scope as narrowly as its platform permits. The local tests prove the app's metadata gate and path allowlist, not the behavior of a live connector or a penetration test.

## Runtime model

No model runs inside the agent. It reads structured GitHub Actions evidence, applies deterministic rules, and uses template roasts. No model key or model connector is configured.


