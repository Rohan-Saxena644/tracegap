# Recording guide

Use Node 22.16 or later, an installed Playwright Chromium, FFmpeg with libass and libx264, and FFprobe. Run `npm run build` and start `npm run preview -- --port 4173` in one terminal. Run `npm run test:browser` and then `npm run capture` in another terminal.

The capture script drives the production app through real interactions and saves the five screenshots to `demo/assets`. It verifies the MP4 duration, resolution, and stream count. If the binaries are outside PATH, set `TRACEGAP_FFMPEG` and `TRACEGAP_FFPROBE` to their paths.

Review the final playback for readable controls, subtitle timing, and the diagnosis and repeated-state scenes. Upload the verified file through the team’s approved video account and test playback in a signed-out browser before submitting its link.

The managed build session denied browser and listener startup. Footage and screenshots still require a desktop run.
