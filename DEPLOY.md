# Deploy steps

Planned owner values: org `elio-saliba`, Sprite `sweater`, and URL `https://sweater-capx6.sprites.app`. This project has not been deployed, so the Sprite, URL, and live spend cap are unverified. Set the spend limit to **$1** and do not add a card.

Fly's Sprites 2 quickstart documents `fly sprites create`, `fly sprites exec`, `fly sprites file push`, service registration, and plain SSH to `<org>@sprites.dev`. It shows service registration on port 8080 and SCP to `<sprite>--default--<org>@sprites.dev`. Check `fly sprites --help` against the installed flyctl version before an authorized run.

First, run `npm test` and review the contents of `release/`. By default, `deploy.sh` only prints the commands. With `--yes`, it creates `release.tar`, creates the named Sprite, pushes and unpacks the archive under `/app`, registers the `http` service on port 8080, and enables the public URL. This deployment command has not been run.

Before a live run, configure a GitHub connection in the Fly dashboard and grant access to the Sprite name prefix `sweater` with only read scopes needed for workflow runs, check runs, and annotations. Set `GITHUB_CONNECTION_ID` and `SWEATER_REPO=owner/repo` in the Sprite environment. Do not put a GitHub token in Sprite environment variables. The Sprites 2 gateway default is `http://sprite.internal/v1/gateway`. The public URL should be `https://sweater-capx6.sprites.app`; verify `/api/health` after an owner-authorized deployment.

The agent applies fixed rules to GitHub Actions evidence and uses template roasts. No model runs inside the app, so no model key is needed.

The service command is `fly sprites services register -o elio-saliba -s sweater http --port 8080 -- node /app/release/server.mjs`. Public URL access uses `fly sprites config update -o elio-saliba sweater --url-auth public`. Spend stays capped at $1.

Inside the Sprite, run `node tools/check-gateway.mjs`. `gateway: reachable` and `providers: github (connected)` mean the read-only gateway call worked; `gateway: no github connector` means the configured access is absent or denied; `gateway: not reachable` means the endpoint did not answer. This check prints provider names and counts only, never credential values. Startup prints the same gateway state.

Reviewed 2026-12-28 against Fly's [Sprites quickstart](https://docs.fly.io/sprites/quickstart) for creation, execution, file push, SSH transfer, and service registration, and [connector documentation](https://docs.fly.io/sprites/concepts/connectors) for credential isolation and name-prefix access.
