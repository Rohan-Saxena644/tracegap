# Instrumented engine

`execute` strictly validates user inputs and dispatches on a discriminated input union. Each operation snapshots the state before and after, records changed keys, and identifies a source line, concept, and relevant invariants. The workbench uses the recorded line ID directly.

Binary search has closed bounds. At a comparison, sorted order permits throwing away the probed midpoint and one side. Its state cycle detector checks the pair of endpoints at the start of each iteration. The array and target are fixed and the modeled transition is deterministic, so a repeated pair establishes a recurring execution state in these variants. BFS reports a step limit when a broken discovery rule keeps generating work.

BFS stores each node’s distance and parent on discovery. Ascending neighbor order is part of the question contract. A queue replacement can change the order while leaving distances unchanged on some graphs. Forgetting discovery allows repeated processing. Overwriting an already discovered vertex’s distance can corrupt shortest-path results.

The window engine initializes from the first k values and updates the sum from the two changing endpoints. Starting the maximum with zero returns a sum that may correspond to no window. Comparing the best before the slide can omit the last candidate.

| Variant | Executed change |
| --- | --- |
| left-mid | On the rightward branch set left to mid. |
| right-mid | On the leftward branch set right to mid. |
| wrong-half | Reverse the comparison direction for choosing the retained half. |
| last-candidate | Use left less than right as the loop guard. |
| unsorted | Run binary search after deliberately bypassing sortedness validation. |
| stack | Remove the latest queued vertex. |
| flat-distance | Assign distance 1 to every newly discovered neighbor. |
| forget-discovered | Clear discovery before each expansion. |
| overwrite | Reassign a reached vertex’s distance and parent. |
| omit-outgoing | Add only the incoming element. |
| off-window | Subtract the value at the new start. |
| zero-best | Treat zero as a lower bound for the best total. |
| early-best | Check the maximum immediately before each roll. |

Snapshot cost is proportional to state size per event. The production caps are 20 array items, 8 vertices, 56 graph edges and 128 events per run. The educational binary implementation performs an O(n) precondition check and O(n) invariant scan per update, on top of the O(log n) search transitions. The BFS implementation scans edges per expanded vertex and uses array removal from the front, so its measured tracing path differs from adjacency-list BFS with an O(1) queue. The rolling recurrence is O(n), with an O(k) verification sum per slide. Trace compression is a possible extension if the input limits grow.
