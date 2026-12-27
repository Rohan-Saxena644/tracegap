# Recording guide

Use Node 22.16 or later, an installed Playwright Chromium, FFmpeg with libass and libx264, and FFprobe. Run `bash demo/finish.sh` in a desktop terminal from the repository. The script builds the production app, starts a local preview, captures the 170-second video, and runs Playwright after the video is ready. It saves the output to `demo/tracegap.mp4`. If port 4173 is occupied by a previous preview, stop that preview first.

The capture script drives the production app through real interactions and saves the five screenshots to `demo/assets`. It verifies the MP4 duration, resolution, and stream count. If the binaries are outside PATH, set `TRACEGAP_FFMPEG` and `TRACEGAP_FFPROBE` to their paths.

Review the final playback for readable controls, subtitle timing, and the diagnosis and repeated-state scenes. Upload the verified file through the team’s approved video account and test playback in a signed-out browser before submitting its link.

The managed build session denied browser and listener startup. Footage and screenshots still require a desktop run.
