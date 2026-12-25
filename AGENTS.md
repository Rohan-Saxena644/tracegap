# TraceGap

Start with [project status](docs/PROJECT_STATUS.md). The core lives in `src/core` and must stay independent of React. Model IDs in `search.ts`, execution variants in `engine.ts`, and labels in `training/dataset.ts` must stay aligned.

- Run `npm test`, `npm run build`, and `npm run test:dom` before reporting verification.
- Run `npm run train` after feature or training data changes. Run `npm run benchmark` after engine and diagnostic changes, then update the measured summaries.
- On a host that permits a local listener and Chromium, run `npm run test:browser` and follow `demo/recording-guide.md`.
- Keep explanations in memory and persist only local learning evidence. Keep the request for public repository creation, deployment, and publication with the user.
