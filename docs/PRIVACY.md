# Privacy

The static client makes no inference requests and has no analytics, accounts, or cloud persistence. Text explanations live in component state for the current exercise. They are neither written to browser storage nor passed to the search worker. The worker receives validated exercise inputs and a supported model identifier or metadata.

Browser storage retains up to 100 recent records containing concept, correctness, exercise mode, and time. **Learning map → Reset progress → Delete progress** removes that key. If storage is unavailable, the session can continue with in-memory evidence. A static hosting provider may apply its own traffic logging.

Diagnosis ranks supported patterns from limited evidence. A wrong prediction may have many explanations. The app uses qualified labels, can abstain, and measures recent exercises without reporting a mastery percentage.
