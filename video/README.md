# Ugly Sweater CI video

Target: a 12-scene, 60-second, silent 1920×1080 H.264 video at 30 fps, under 30 MB, with burned-in captions. Run `node tools/make-video.mjs`, then `node tools/check-video-pack.mjs`. Requirements: Node 22, headless Edge, and FFmpeg with libx264. Set EDGE_PATH and FFMPEG_PATH when needed. The source MP4 is still the older eight-scene version. It is excluded from release and export packages until a successful render writes a matching render-manifest.json.

The renderer labels the public page LIVE only when Edge captures the URL successfully on this run; otherwise it labels all material LOCAL BUILD. Study numbers appear only when an evidence file exists. Captures and a 4×3 contact sheet are in frames/ and contact-sheet.png. The checker verifies frame dimensions, central text/graphic density, labels, mojibake, captions, and that the MP4 hash matches this 12-scene render.

No user outcomes, time saved, uptime, Sprite cost, or production accuracy are measured. No publication or deployment is part of this build.
