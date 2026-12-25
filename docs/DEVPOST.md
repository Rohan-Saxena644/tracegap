# TraceGap

**Your code passed. But did you understand why?**

**Track** · AI + Education

## Inspiration

A student can get working code from an AI assistant and pass the tests while still holding the wrong mental model of its execution. Passing the test answers whether the program worked on tested inputs. TraceGap also asks the learner to forecast the next state and check their reasoning against the program.

## What it does

Pick binary search, breadth-first search, or a fixed-size sliding window. Predict an intermediate value and optionally explain the rule you used. TraceGap executes the algorithm, identifies the first difference, and ranks modeled misconceptions that could produce the observation. The Arena generates a small input where a candidate behaves differently, then shows both executions side by side. Follow-up questions can distinguish candidates or check the same concept on new input.

## How we built it

React renders typed states from a pure TypeScript execution engine. The engine instruments source-aligned checkpoints and runs 13 alternate implementations. A dedicated Web Worker enumerates or samples bounded inputs, compares runs, and greedily shrinks a witness. Multinomial Naive Bayes interprets optional written explanations locally, while observable compatibility determines which hypotheses can rank. Follow-up selection computes information gain across each candidate question’s executable answers.

## What makes it different

A plausible explanation becomes an experiment. In the guided session, keeping mid as the left boundary gives an incorrect prediction. TraceGap generates a singleton array and an absent target for which the flawed rule repeats the same interval. The student can replay the concrete failure, then apply the corrected rule on a new input.

## Challenges

Trace alignment had to survive missing checkpoints and different execution lengths. We keyed comparisons by semantic phase and occurrence and explicitly distinguished repeated binary states from execution bounds. The small synthetic text dataset also yields a weak standalone classifier. We kept trace evidence as a gate and gave the classifier a limited role in ranking.

## Accomplishments

The reference algorithms agreed with independent oracles in 3,000 generated cases. Both search strategies produced 260 replay-verified witness trials across all supported variants. On paired synthetic trace and explanation cases, 139 of 176 were resolved correctly by the hybrid method. The adaptive simulation resolved 130 of 150 episodes within six questions. All core interactions work without an account or inference endpoint.

## What we learned

Small counterexamples can expose a structural difference even when a larger or more familiar input produces the correct result by accident. Useful follow-ups depend on what learners can observe and answer. Executable constraints let a limited language model contribute a signal while narrower deterministic evidence governs the diagnosis.

## What’s next

Evaluate the workflow with students and educators, expand the corpus with authorized and reviewed examples, and add more algorithms and teacher-authored variants.

## Technologies

React, TypeScript, Vite, CSS, SVG, Lucide, Web Workers, localStorage, multinomial Naive Bayes, Vitest, fast-check, Playwright and jsdom.

## Judge walkthrough

Open the application, choose **Load guided example**, and click **Run prediction**. Inspect the first divergence and the text evidence. Generate the counterexample, jump to the comparison divergence, and try a transfer check. Open the Engineering inspector for execution details. No credentials are needed.

## Submission checklist

- Supply a publicly viewable source URL and a static deployment URL.
- Attach the captures from `demo/assets` after the browser run.
- Upload the verified silent MP4 through the team’s approved account and paste its public video link.
- List each team member, select AI + Education, and verify the published links while signed out.

Submission closes December 27 at noon EST, equivalent to 10:30 PM IST. The team’s target is December 27 at 5:00 PM IST. [Official rules](https://forgehacks-december-2026.devpost.com/rules)
