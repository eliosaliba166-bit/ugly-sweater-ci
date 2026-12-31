# Wave 64M hostile audit (2026-12-30)

## Findings

1. **Critical: the requested MP4 is not rebuilt.** The new 12-frame evidence is valid, but the bundled MP4 remains the previous eight-scene artifact. The frame checker now requires a SHA-256 render manifest so the old file cannot pass as the new cut. FFmpeg is absent in this workspace.
2. **Critical: current Sprite state is not verified.** Headless Edge received `net::ERR_NETWORK_ACCESS_DENIED`; the first frame and evidence record say LOCAL BUILD, and the stale screenshot was removed.
3. **Impact remains unproven.** Study results are absent, so no leaderboard data is shown. The project has its own Actions workflow and tests its badge/embed/report routes. The new screenshot walkthrough describes setup but does not measure setup time or establish external use.
4. **Text integrity is regression-checked.** Focused tests scan the report route, JSON, HTML and frame-generation evidence for mojibake; frame-pack validation also checks generated captions and DOM text.
5. **Scene layout is inspected.** Twelve local frames were generated, the 4x3 contact sheet was opened, every scene is labelled, and the central-80% density check passes at 6% or higher. Physical-device rendering remains unverified.

Remaining doubt: local fixture evidence and browser captures do not establish live service behavior, adoption, or user benefit.

## Verification record

- Root, fresh release, and fresh export focused API/study/Wave 64 tests: 13/13 each.
- Root frame-only checker: passed 12 frames, density, clean text, contact sheet, and captions.
- `doc-check` requires the missing render manifest; it cannot pass until FFmpeg produces the new MP4.
- Live capture, full fresh-copy suites, final video encoding, and user outcomes remain unverified.
