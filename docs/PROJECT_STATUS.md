# Project status · December 28, 2026

## Implemented and verified locally

- [x] Instrumented binary search, BFS and fixed-size sliding windows with editable supported inputs
- [x] Thirteen executable misconceptions, trace-constrained diagnosis, and optional browser-local Naive Bayes inference
- [x] Bounded exhaustive and seeded search, local shrinking, cancellation, and side-by-side checkpoint replay
- [x] Adaptive questions, transfer checks, concept dependencies, and locally deletable learning history
- [x] Three guided workflows and an engineering inspector
- [x] Nine passing Vitest tests, including fast-check properties and independent oracle comparisons
- [x] TypeScript and Vite production build, plus emitted-bundle DOM checks with real client and worker algorithms
- [x] Benchmarks, architecture diagram, judging matrix, Devpost text, interview guide, and source license
- [x] Four Playwright cases, storyboard, subtitles, scripted capture, and FFprobe verification logic

The first binary witness was generated after two examined candidates. Input `[-1]` with target 0 moves left to 1 in the reference. The variant keeps left at 0 and repeats the same deterministic interval.

## Measured evidence

The recorded benchmark run produced 3,000 oracle agreements and 260 replay-verified witnesses. Text-only top-1 was 9/33 with macro-F1 0.241. Hybrid ranking resolved 139/176 paired synthetic cases. Adaptive selection resolved 130/150 simulations under a six-question cap. See [the report](BENCHMARKS.md) and [raw results](../benchmarks/results.json).

## Polish pass

Prediction feedback now shows the observed value after a correct answer and offers a direct route to the next checkpoint. Moving the replay clears the previous answer and reasoning. Arena follow-ups now use the selected variant and preserve the displayed witness while a learner answers the question. The sortedness comparison points learners to the input prerequisite.

The production-bundle checks cover continuing from a transfer check, changing the Arena hypothesis after a diagnosis, returning to its witness, and jumping to an unsorted-input rejection. The browser test's edited-target assertion now reads the displayed input value directly.

## Submission and follow-up

- [x] Push the application source to GitHub. Local `main` matches the recorded `origin/main` at `f92bca1`.
- [x] Re-run the nine core tests, production build and production-bundle DOM checks for submission.
- [x] Verify a 114-second, 1920 × 1080 fallback walkthrough using outputs from actual execution and local inference. FFprobe reports one video stream with no audio. The file is `release/tracegap-execution-walkthrough.mp4`.
- [ ] Run the four browser tests on the desktop and review the mobile, keyboard, and replay interactions.
- [ ] Capture browser screenshots and the 170-second live app recording with `bash demo/finish.sh`.
- [ ] Optionally deploy the production bundle through the project owner's hosting account.
- [x] Publish the [demo video](https://youtu.be/cxAkt-3uQ8s) and submit TraceGap to ForgeHacks. The owner confirmed submission before the deadline.

The managed session could not open a local listener or launch Chromium. The bundled client and search logic passed under jsdom. Browser rendering and dedicated-worker scheduling still need a desktop check. The fallback MP4 visualizes recorded engine outputs with captions. The desktop command records the actual browser interaction.

The [recording guide](../demo/recording-guide.md) preserves the desktop capture procedure. The [Devpost text](DEVPOST.md) records the submission materials.

Free-text classification is limited by the synthetic corpus. The sorted-input prerequisite is presented as a distinct Arena experiment. A student study and broader model evaluation are future work.
