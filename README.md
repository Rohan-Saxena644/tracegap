# TraceGap

**Your code passed. But did you understand why?**

TraceGap is a browser-based programming comprehension lab. Learners predict an intermediate state, compare it against real execution, and use a generated counterexample to investigate the first difference. An optional explanation contributes evidence through a trained local classifier. A later question checks the reasoning on a different input.

Built for **ForgeHacks December 2026 · AI + Education**.

## Try the flagship lab

1. Open **Laboratory** and choose **Load guided example** in Binary search.
2. Select **Run prediction** to compare the predicted lower bound with the actual update.
3. Select **Generate counterexample** to inspect how retaining the midpoint can repeat the same interval.
4. Replay the reference and variant in **Arena**. Try a distinguishing question or a transfer check.

The guided BFS and sliding-window sessions use the same execution and diagnosis pipeline. BFS visits ascending neighbors so queue-order questions have a well-defined reference answer.

## Run locally

Use Node 22.16 or later. The recorded benchmarks used Node 26.13.1.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For a production preview, run `npm run build` followed by `npm run preview`. Any static host can serve `dist/`. The core has no account, API-key, or cloud-service requirement.

```sh
npm test
npm run train
npm run benchmark
npm run build
npm run test:dom
npx playwright install chromium
npm run test:browser
```

## Inside the workbench

![Architecture diagram](docs/architecture.svg)

- **Execution traces** carry before and after states, source-line IDs, invariants, and semantic checkpoints.
- **Thirteen executable variants** cover binary search, BFS, and maximum-sum fixed-size windows.
- **Hybrid diagnosis** ranks compatible executable models and uses the learned text signal to break some ties. It can leave an answer unexplained.
- **A background worker** searches bounded input domains and shrinks a witness while preserving its observed difference.
- **Adaptive questions** use information gain over executable predictions. Transfer checks ask about the same concept using different input.
- **Learning history** stores recent prediction outcomes locally and provides a delete control.

## Measured evidence

| Measurement | Result |
| --- | ---: |
| Reference agreement with independent oracles | 3,000 / 3,000 |
| Replay-verified search trials | 260 / 260 |
| 16-class text accuracy on held-out synthetic explanations | 9 / 33 |
| Hybrid accuracy on paired synthetic trace and explanation cases | 139 / 176 |
| Adaptive episodes resolved within six questions | 130 / 150 |

See [benchmarks](docs/BENCHMARKS.md) for timings, methodology, limits, and comparisons. These authored examples and simulated learners support engineering evaluation. Human learning effectiveness remains unmeasured.

## Demo and submission

[Demo video](https://youtu.be/cxAkt-3uQ8s) · [Capture and verification commands](demo/recording-guide.md) · [Devpost submission text](docs/DEVPOST.md) · [Project status](docs/PROJECT_STATUS.md)

The production bundle passed DOM interaction checks. Run `bash demo/finish.sh` on a desktop with Chromium and FFmpeg to capture browser footage and screenshots and run Playwright. Source is hosted in the [TraceGap repository](https://github.com/Rohan-Saxena644/tracegap). The repository includes the Vercel static build configuration.

## Learn the implementation

[Engineering walkthrough and interview prep](docs/LEARNING_GUIDE.md) · [Model details](docs/ML_MODEL.md) · [Privacy](docs/PRIVACY.md) · [Resume bullets](docs/RESUME.md)

Released under the [MIT License](LICENSE).
