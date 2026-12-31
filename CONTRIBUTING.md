# Contributing

Use Node.js 22 and built-in Node test tools. No npm dependencies are required.

1. Make a focused change and add a regression in test/.
2. Run node --test test/<focused-file>.test.mjs.
3. Run npm test before proposing a broader change.
4. Keep the connector read-only, never log credentials, and label fixture data.

Do not commit runtime state, connector configuration, or secrets.
