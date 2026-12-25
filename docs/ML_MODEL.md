# Local text model

The authored, AI-assisted synthetic dataset contains explanations for 13 modeled misconceptions plus correct, ambiguous, and unrelated classes. [Dataset source](../training/dataset.ts) declares scenario groups explicitly. Group 2 is held out for every label. Training sees 81 strings and evaluation uses 33 different strings. The split is deterministic and retains learner-like wording rather than inserting class IDs into the text.

`features` normalizes Unicode with NFKC, lowercases, keeps programming tokens such as `+` and `<=`, and generates count-based unigrams and adjacent bigrams. `npm run train` uses multinomial Naive Bayes with add-one smoothing and empirical class priors. The browser artifact stores rounded log likelihoods and priors for 791 features and 16 classes. The JSON artifact is 137,338 bytes. Runtime inference accumulates per-class log scores for known features, with O(C·F) work for C candidate labels and F recognized features.

The classifier abstains when fewer than two features are recognized, the top score margin is below 0.8, or the top label is ambiguous or unrelated. The app uses a score margin as a heuristic. Trace compatibility remains mandatory before text can boost a model. The unknown outcome is available whenever no executable model explains the prediction.

Held-out top-1 accuracy was 9 of 33 with macro-F1 of 0.241. The keyword baseline scored 8 of 33. The learned model abstained on 24 examples, including all four ambiguous and unrelated examples. Short explanations, unfamiliar phrasing, and several overlapping misconceptions remain difficult. Classroom performance and calibration remain unmeasured. The confusion matrix and per-class statistics are in [the benchmark JSON](../benchmarks/results.json).
