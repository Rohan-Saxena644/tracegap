// AI-assisted synthetic examples. Independent scenario groups stay together.
const groups: Record<string, [string[], string[], string[]]> = {
  'left-mid': [
    [
      'when the target is bigger I set left = mid',
      'the lower bound becomes the middle index',
      'keep the midpoint as the new start',
    ],
    [
      'I keep the current probe as the low endpoint',
      'I raise lo to the position I just tested',
    ],
    [
      'I move the start up to the element just examined',
      'on a higher target the left pointer lands on the probe itself',
    ],
  ],
  'right-mid': [
    [
      'when the target is smaller I set right = mid',
      'the upper bound becomes the middle index',
      'keep the midpoint as the new end',
    ],
    [
      'the high endpoint stops on the current probe',
      'hi becomes the location we just compared',
    ],
    [
      'I move the end down to the element just examined',
      'on a lower target the right pointer lands on the probe itself',
    ],
  ],
  'wrong-half': [
    [
      'the target is bigger so I shrink the right boundary',
      'if the key is below the pivot I search the upper half',
      'a low middle value tells me to keep the smaller half',
    ],
    [
      'after seeing a small number I discard everything above it',
      'the target is smaller so I advance the lower bound',
    ],
    [
      'I move towards smaller elements when the probe is too small',
      'the upper section is the one to keep when the middle exceeds the key',
    ],
  ],
  'last-candidate': [
    [
      'stop when left and right are equal',
      'only continue while low is strictly less than high',
      'one element remaining is too few to check',
    ],
    [
      'when the two endpoints meet I return missing',
      'a singleton interval never enters the loop',
    ],
    [
      'once both pointers land on the same cell the algorithm is done',
      'there is nothing to compare after the interval narrows to one slot',
    ],
  ],
  unsorted: [
    [
      'binary search works even if values are shuffled',
      'the list does not need sorting',
      'the order of the elements does not matter',
    ],
    [
      'I can split an unordered list the same way',
      'the middle gives a direction on any arrangement',
    ],
    [
      'I run it on the numbers in their original scrambled order',
      'checking a midpoint works regardless of where the smaller values are',
    ],
  ],
  stack: [
    [
      'visit the newest item from the stack',
      'remove the last thing added to the queue',
      'the most recently enqueued vertex is processed first',
    ],
    [
      'I pop from the back of the worklist',
      'the fresh neighbors take priority over earlier nodes',
    ],
    [
      'the node we appended last goes next',
      'we go down the latest branch before returning to earlier arrivals',
    ],
  ],
  'flat-distance': [
    [
      'each discovered neighbor gets distance one',
      'every adjacent vertex is one away from the source',
      'assign one to the new node rather than using the parent distance',
    ],
    [
      'the next layer is still at distance 1',
      'all neighbors get a constant hop count',
    ],
    [
      'I give each new vertex a one because I crossed one edge',
      'the depth restarts at one when expanding any node',
    ],
  ],
  'forget-discovered': [
    [
      'clear the visited set before expanding each node',
      'I forget which earlier vertices were discovered',
      'start with a fresh seen set on every iteration',
    ],
    [
      'visited only tracks neighbors during the current expansion',
      'the labels for previously seen nodes are erased between pops',
    ],
    [
      'after walking one edge I reset the list of nodes we have seen',
      'I discard the discovery history when moving to the next vertex',
    ],
  ],
  overwrite: [
    [
      'replace distance when we encounter an already discovered node',
      'update the parent again each time a neighbor is found',
      'the newest route always replaces the previous distance',
    ],
    [
      'when a route reaches the same vertex I write its new hop count',
      'revisiting a known node changes its parent to this one',
    ],
    [
      'I record the latest route even for a vertex that already has a distance',
      'if a second path arrives I store that length in the visited vertex',
    ],
  ],
  'omit-outgoing': [
    [
      'I add the incoming value to the old sum',
      'the running total only adds the new item',
      'keep the old element in the total when the window moves',
    ],
    [
      'there is no need to remove the number that falls out',
      'just increase the existing sum by the new right edge',
    ],
    [
      'the prior total stays and I put the entering number on top',
      'the value leaving does not change the accumulator',
    ],
  ],
  'off-window': [
    [
      'advance the start before choosing what to subtract',
      'I remove the second value of the old window',
      'subtract the element at the new start index',
    ],
    [
      'the outgoing item lives at start plus one',
      'after shifting the left edge remove the number under it',
    ],
    [
      'I use the new left endpoint as the value that leaves',
      'deduct the first number in the new interval',
    ],
  ],
  'zero-best': [
    [
      'start the maximum at zero',
      'best cannot be below 0',
      'for all negatives I return 0 because it is larger',
    ],
    [
      'use zero as the floor for the best sum',
      'I initialize best to zero and keep it when sums are negative',
    ],
    [
      'if every window is below zero the answer remains 0',
      'an empty total of zero beats a negative result',
    ],
  ],
  'early-best': [
    [
      'compare best before adding and subtracting',
      'check the previous total before sliding',
      'I update the maximum with the old sum',
    ],
    [
      'record the candidate before moving the window edges',
      'I do the max assignment before the roll',
    ],
    [
      'the comparison uses the sum from the previous position',
      'once I calculate the new total the best has already been chosen',
    ],
  ],
  correct: [
    [
      'skip mid by setting left = mid + 1',
      'take the oldest queued vertex first',
      'subtract the outgoing value and add the incoming one',
    ],
    [
      'the new distance is the parent distance plus one',
      'initialize the best using the first entire window',
      'continue even when the interval has exactly one index',
    ],
    [
      'put the lower bound just after the checked midpoint',
      'process the earliest arrival before newly discovered vertices',
      'remove the old leftmost number as the new rightmost number enters',
    ],
  ],
  ambiguous: [
    [
      'I think the boundary moves somehow',
      'it looks like the usual next step',
      'I would update it by one maybe',
    ],
    ['one of the vertices comes next', 'I am guessing based on the picture'],
    ['I changed one of the indexes', 'maybe it does the same thing again'],
  ],
  unrelated: [
    [
      'how do I change my password',
      'a cat ate my lunch',
      'the screen is made of glass',
    ],
    ['what time does the train arrive', 'I need to buy a pen'],
    ['the weather looks pleasant today', 'my bicycle has a flat tire'],
  ],
}
export const dataset = Object.entries(groups).flatMap(([label, parts]) =>
  parts.flatMap((sentences, group) =>
    sentences.map((text) => ({
      label,
      group: label + '/' + group,
      split: group === 2 ? 'test' : 'train',
      text,
    })),
  ),
)
export const keywords: Record<string, string[]> = {
  'left-mid': ['left = mid', 'lower bound becomes', 'new start'],
  'right-mid': ['right = mid', 'upper bound becomes', 'new end'],
  'wrong-half': [
    'smaller half',
    'discard everything above',
    'search the upper',
  ],
  'last-candidate': ['endpoints meet', 'singleton', 'strictly less'],
  unsorted: ['shuffled', 'unordered', 'scrambled'],
  stack: ['stack', 'newest', 'appended last'],
  'flat-distance': ['distance one', 'constant hop', 'distance 1'],
  'forget-discovered': ['clear the visited', 'fresh seen', 'reset'],
  overwrite: ['replac', 'overwrite', 'latest route'],
  'omit-outgoing': ['only adds', 'no need to remove', 'old element'],
  'off-window': ['new start', 'start plus one', 'second value'],
  'zero-best': ['zero', '0'],
  'early-best': ['before sliding', 'previous total', 'old sum'],
  correct: ['mid + 1', 'oldest', 'and add', 'plus one'],
  ambiguous: ['guess', 'maybe'],
  unrelated: ['weather', 'password', 'train'],
}
