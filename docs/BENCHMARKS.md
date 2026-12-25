# Reproducible benchmarks

Run `npm run train`, then `npm run benchmark`. The latter writes the full [JSON report](../benchmarks/results.json), [adaptive chart](adaptive-results.svg), and the inspector’s measured summary. The recorded environment was Node 26.13.1 on Linux x64 with an Intel Core i7-13620H. Seeds start at 4021. The report preserves a source fingerprint because the workspace Git metadata was unavailable.

## Correctness and trace cost

| Algorithm | Oracle | Matches | Median trace events | Median serialized trace bytes |
| --- | --- | ---: | ---: | ---: |
| Binary search | Linear membership and returned index | 1,000 / 1,000 | 5 | 1,554 |
| BFS | Floyd–Warshall on unweighted adjacency distances | 1,000 / 1,000 | 6 | 2,891 |
| Sliding window | Brute-force summation | 1,000 / 1,000 | 3 | 1,224 |

The runner warms each algorithm with 30 traces, then measures 1,000 generated cases of size 2–6. Reference trace generation was below 0.04 ms at p95 for each lab on this host. Replay measurements time a scan of recorded change metadata in Node. Browser rendering latency is a separate measurement and remains unverified.

## Text and hybrid evaluation

| Evaluation | Keyword | Learned text | Trace compatibility | Hybrid |
| --- | ---: | ---: | ---: | ---: |
| Standalone 16-class held-out text | 8 / 33 | 9 / 33 | — | — |
| Paired synthetic prediction and explanation | 40 / 176 | 96 / 176 | 128 / 176 | 139 / 176 |

Standalone text top-1 macro-F1 was 0.241. That top-1 metric includes raw predictions regardless of abstention. The runtime abstained on 24 of those 33 descriptions. The paired experiment reuses test explanations alongside up to eight executable prediction scenarios per explanation, excludes variants without a compatible ordinary prediction checkpoint, and restricts learned candidates to that algorithm plus the special text labels. Trace and hybrid ties count as abstentions and therefore unresolved. These are correlated authored observations. They stand separately from the 33 text-only cases.

Local inference p95 was about 0.010 ms over 330 calls in Node. This measures feature extraction and ranking after loading the artifact. The 137,338-byte JSON artifact is included in the application bundle.

## Witness search

There were 10 trials per model and strategy across 13 models. Both the enumerated and seeded random strategies verified 130 of 130 trials by re-executing the witness and comparing the recorded difference. Each trial had an 850 ms wall-time limit and a 4,000-candidate limit. The flagship search requires a repeated-state witness. Per-model report rows include candidate counts, first-witness times, full search times, pre/post complexity, and status. Across model–strategy rows, all p95 full search times were below 15 ms on this host. Worker startup, browser scheduling, and replay rendering are outside those Node timings.

## Adaptive selection

![Simulation result chart](adaptive-results.svg)

Fixed, random and information-gain selectors use a shared input pool of up to 80 enumerated or seeded inputs per lab. Each of 15 reference or supported executable profiles was repeated 10 times. Fixed and random use a precomputed execution table for baseline selection. Their latency excludes that precomputation. The adaptive path times on-the-fly execution and scoring. Each episode allows at most six questions. Noisy answers and changes in learner strategy are outside the simulator.

| Strategy | Resolved | Unresolved | Median questions, all episodes |
| --- | ---: | ---: | ---: |
| Fixed | 30 / 150 | 120 | 6 |
| Random | 66 / 150 | 84 | 6 |
| Adaptive | 130 / 150 | 20 | 1 |

The adaptive selector’s p95 was about 9.6 ms. Some profiles remain indistinguishable at the permitted observable checkpoints and within the selection budget. These results describe software behavior without measuring human learning.
