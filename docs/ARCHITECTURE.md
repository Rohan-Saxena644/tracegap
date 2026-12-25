# Architecture

![TraceGap architecture](architecture.svg)

```mermaid
flowchart TD
    UI[React workbench and replay] --> SESSION[Session controller]
    SESSION --> RUN[Pure TypeScript execution]
    RUN --> CHECK[Reference and variant checkpoints]
    CHECK --> DIAG[Trace compatibility]
    TEXT[Local explanation] --> NB[Naive Bayes]
    NB --> DIAG
    DIAG --> WORKER[Bounded search worker]
    WORKER --> ARENA[Comparative replay]
    DIAG --> SELECT[Adaptive selection]
    ARENA --> SELECT
    SELECT --> UI
    SESSION --> STORE[Local learning evidence]
```

| Responsibility | Source |
| --- | --- |
| Input validation, step bounds, traces and executable rules | [engine.ts](../src/core/engine.ts) |
| Variant catalog, generators, replay alignment and shrinking | [search.ts](../src/core/search.ts) |
| Checkpoint predictions, hybrid ranking, adaptive and transfer exercises | [session.ts](../src/core/session.ts) |
| Text features and local inference | [ml.ts](../src/core/ml.ts) |
| Search execution outside the UI thread | [search.worker.ts](../src/search.worker.ts) |
| Workbench, replay and visual state | [App.tsx](../src/App.tsx) and [Visualization.tsx](../src/Visualization.tsx) |
| Local evidence schema | [progress.ts](../src/core/progress.ts) |

The UI consumes the same engine as the worker, tests and benchmarks. The build emits static assets and a separate worker. The React client performs short reference and diagnostic runs synchronously. Counterexample searches are isolated in a disposable dedicated worker.
