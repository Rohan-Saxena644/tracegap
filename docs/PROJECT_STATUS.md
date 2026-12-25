# Project status · December 25, 2026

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

## Remaining work

- [ ] Run the four browser tests on the desktop and review the mobile, keyboard, and replay interactions.
- [ ] Record the screenshots and 170-second silent MP4, then review the subtitles and FFprobe output.
- [ ] Push the initial commit to the GitHub repository created by the project owner, then deploy the static bundle.
- [ ] Publish the approved video and submit Devpost using working public links.

The managed workspace has an empty read-only `.git` directory. `git rev-parse HEAD` failed and no revision was reported. This session could not resolve github.com. Both the HTTP listener and Chromium startup were denied with permission errors, and Firefox headless also failed to start. The bundled client and search logic passed under jsdom, which does not verify real browser rendering or worker scheduling. No screenshots, video, deployment, or public links were verified here.

On the desktop, use the commands in [the recording guide](../demo/recording-guide.md). Initialize the checkout with `git init -b main`, stage the reviewed source, and create the initial commit. Reauthenticate GitHub if needed and push to the existing `Rohan-Saxena644/tracegap` repository. Import it into the authorized Vercel account or upload the static build to the team’s preferred static host. Publish the video to the approved account and follow [the Devpost checklist](DEVPOST.md).

Keep scope on submission readiness. Free-text classification is limited by the synthetic corpus. The sorted-input prerequisite is presented as a distinct Arena experiment. A student study and broader model evaluation are future work.
