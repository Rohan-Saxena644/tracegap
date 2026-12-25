# Learn the TraceGap implementation

## Reproduce the flagship by hand

Open the guided binary-search example with values `[2, 5, 8, 12, 16, 23, 38]` and target `23`. The first midpoint is 3 and its value is 12. Ascending order eliminates indices 0–3, so the reference advances left to 4. Predicting 3 matches the variant that retains the midpoint.

Run the engine directly and inspect the witness that keeps a closed interval unchanged.

```sh
node --input-type=module -e "import {models,search} from './src/core/search.ts'; const x=search(models[0],{strategy:'exhaustive',seed:4021,maxCandidates:100,maxMs:200,preferRepeated:true}); console.log(x.witness?.input,x.witness?.difference,x.witness?.variant.status)"
```

On a directed graph with edges 0→1 and 0→2, the first expansion enqueues 1 then 2. The reference removes 1 next. The stack variant removes 2. Distances happen to match for this graph. Trace a graph where one branch reaches a vertex through a longer path to see why traversal order matters for shortest paths.

For `[3, -2, 4, 6, -1, 2]` and k = 3, the first sum is 5. The next window sum is 5 + 6 − 3 = 8. The add-only variant predicts 11. Set all values negative to explore the zero-initialized maximum separately.

## Interview questions and answers

| Question | Answer grounded in the code |
| --- | --- |
| 1. What does the binary search interval represent? | In `execute`, left and right are inclusive. If a target exists, a correct branch retains at least one matching position. |
| 2. Why is left = mid + 1 necessary? | Comparison eliminates mid. Keeping it can leave left and right unchanged, particularly on a singleton. |
| 3. Why does the engine accept duplicate values? | A sorted array is nondecreasing. Correctness only requires the returned index to contain the target, and the independent oracle tests that property. |
| 4. How do you handle an unsorted array? | `validate` rejects it. The Arena’s deliberately violated precondition experiment bypasses that rule solely for the variant. |
| 5. Why use FIFO in BFS? | Vertices are expanded by discovery order. In an unweighted graph this processes each layer before a later layer. |
| 6. Why mark a vertex during enqueue? | A discovery set prevents enqueuing competing paths to the same vertex. The first discovered parent yields a shortest path. Other marking schemes can be valid with appropriate duplicate control. |
| 7. Does stack traversal always compute incorrect distances? | No. It can return the same distances for some graphs. The comparison preserves ordering and returned distances as distinct observations. |
| 8. How does the running sum update work? | `execute` adds the new rightmost value and subtracts the value at the old start. All other entries are shared by the two windows. |
| 9. Why initialize best from the first window? | With all-negative totals, zero can be larger than every valid answer. The first complete window is a legal baseline. |
| 10. What makes a trace event replayable? | It includes typed state snapshots, changed fields, operation, source-line ID, and potentially a checkpoint phase and occurrence. |
| 11. Why use snapshots here? | The small enforced inputs and event cap make copying straightforward. Snapshot storage is proportional to event count times state size. |
| 12. When is repeated-state detection justified? | Binary search uses a deterministic transition on fixed input and the same pair of endpoints. Repetition implies the same next outcome. BFS may instead hit a configured limit. |
| 13. How do you align two traces? | `aligned` matches the phase and its occurrence. Missing checkpoints count as observed behavioral differences. |
| 14. Where does the first prediction divergence come from? | `diagnose` checks supplied fields in the semantic checkpoint’s operation order and reports the first mismatch. An answer that skips a field supplies no evidence for it. |
| 15. How are search domains bounded? | `enumerate` generates small valid arrays and graphs. `search` guards candidate count, elapsed time and generator iterations. |
| 16. What makes shrinking safe? | A simplification must decrease the complexity score, validate, and preserve the distinguishing phase, field and variant termination status. |
| 17. What is differential execution? | Run two implementations on the same input and compare observable behavior. TraceGap compares reference and executable misconception rather than looking for an arbitrary wrong output. |
| 18. How are explanations tokenized? | `features` uses Unicode normalization, word and symbol tokens, and consecutive bigrams. The pipeline is shared by training and inference. |
| 19. What does Naive Bayes learn here? | `train.ts` learns class priors and feature log likelihoods with add-one smoothing. The additive inference score is inexpensive for a small class set. |
| 20. Why split by scenario groups? | Near-duplicate paraphrases across the split inflate measured performance. The authored groups stay together, though the tiny corpus still limits conclusions. |
| 21. How can ML affect a diagnosis? | It can boost a model from weight one to two after execution compatibility is established. A text match cannot overcome a contradictory trace. |
| 22. What does information gain measure? | The expected entropy reduction after an answer. Deterministic predicted responses partition current hypotheses, and the gain equals entropy across the answer groups. |
| 23. Why use a worker for search? | The bounded search still loops over many runs. A background worker preserves main-thread responsiveness and can be terminated on cancel. |
| 24. What do the property tests add? | They generate varied inputs and compare reference results to independent, typically simpler oracles rather than checking only fixed fixtures. |
| 25. What was measured in the adaptive benchmark? | Identification under fixed, random and adaptive selection using stable simulated learners and a six-question budget. The benchmark records unresolved cases and latency. |
| 26. How do you distinguish trace overhead from algorithm complexity? | The measured timings include snapshots and invariants. `ENGINE_DESIGN.md` documents extra scans and array operations that exceed the textbook recurrence. |

For a practical interview, trace the flagship by hand, run the search command, then explain why a single wrong prediction can be compatible with more than one executable hypothesis.
