# Adaptive exercises

The current hypothesis set starts with a reference hypothesis and trace-compatible misconception variants. A compatible text signal can give a model weight two instead of one. An adaptive question launched from the Arena compares the current executable hypothesis with the reference. This keeps the experiment tied to the displayed traces when a learner inspects a different variant after a diagnosis.

For each candidate question, `selectQuestion` executes the hypotheses and looks up the answer at a shared observable checkpoint. It skips a question if a hypothesis fails to reach that checkpoint. The predicted answers partition hypotheses into groups. Assuming a deterministic response from a learner represented by a model, expected information gain reduces to the entropy of the predicted-answer groups. A small cost penalizes complex inputs and later checkpoints. Previously used inputs are excluded.

A submitted adaptive answer updates the compatible set for the chosen experiment. If the response fits several hypotheses, the lab preserves that uncertainty. An answer outside the modeled predictions remains unexplained.

`transfer` generates a separate input and prefers a checkpoint on the same concept where the chosen variant changes the answer. When no modeled difference is available, it uses an available same-concept checkpoint. The sortedness lesson is currently presented as a precondition comparison in the Arena. The logged transfer success is immediate practice evidence.

The benchmark simulates each executable type as a stable learner and compares the strategies under a six-question cap. Human learners can change strategies, guess, or combine misconceptions. See [results](BENCHMARKS.md).
