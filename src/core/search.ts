import { execute, same, sorted, validate } from './engine.ts'
import type {
  Algorithm,
  Event,
  GraphInput,
  Input,
  Run,
  Value,
} from './engine.ts'
export type Model = {
  id: string
  kind: Algorithm
  title: string
  concept: string
  explanation: string
}
export const models: Model[] = [
  {
    id: 'left-mid',
    kind: 'binary',
    title: 'Midpoint retained on the left',
    concept: 'boundaries',
    explanation:
      'A comparison has already ruled out mid. For a closed interval, move left to mid + 1. Keeping mid can recreate the same interval.',
  },
  {
    id: 'right-mid',
    kind: 'binary',
    title: 'Midpoint retained on the right',
    concept: 'boundaries',
    explanation:
      'Set right to mid − 1 after ruling out mid. Setting it to mid can repeat the final interval.',
  },
  {
    id: 'wrong-half',
    kind: 'binary',
    title: 'Wrong half discarded',
    concept: 'boundaries',
    explanation:
      'When the middle value is below the target, discard the left half. Ascending order makes every earlier value too small.',
  },
  {
    id: 'last-candidate',
    kind: 'binary',
    title: 'Final candidate skipped',
    concept: 'boundaries',
    explanation:
      'With inclusive endpoints, left = right still describes one candidate. Use left ≤ right.',
  },
  {
    id: 'unsorted',
    kind: 'binary',
    title: 'Sorted-input precondition ignored',
    concept: 'sorted',
    explanation:
      'The reference rejects unsorted arrays. The experiment deliberately bypasses that check to show what running binary search outside its domain can do.',
  },
  {
    id: 'stack',
    kind: 'bfs',
    title: 'Stack used in place of queue',
    concept: 'queue',
    explanation:
      'Removing the newest vertex changes traversal order. BFS removes the oldest vertex so it expands layers in increasing distance.',
  },
  {
    id: 'flat-distance',
    kind: 'bfs',
    title: 'Every neighbor gets distance one',
    concept: 'distance',
    explanation:
      'Each edge adds one to the distance of the vertex being expanded. Only direct neighbors are one edge from the source.',
  },
  {
    id: 'forget-discovered',
    kind: 'bfs',
    title: 'Discovered vertices forgotten',
    concept: 'discovery',
    explanation:
      'Keep discovery information across expansions. Forgetting it permits redundant work and can hit the execution limit on cycles.',
  },
  {
    id: 'overwrite',
    kind: 'bfs',
    title: 'Existing distance overwritten',
    concept: 'discovery',
    explanation:
      'With a FIFO queue, first discovery gives a shortest path. Replacing its parent and distance later can invalidate that result.',
  },
  {
    id: 'omit-outgoing',
    kind: 'window',
    title: 'Outgoing element left in the sum',
    concept: 'rolling',
    explanation:
      'Moving one position adds the incoming element and removes the element leaving the window.',
  },
  {
    id: 'off-window',
    kind: 'window',
    title: 'Wrong outgoing element',
    concept: 'rolling',
    explanation:
      'Remove the value at the old start before advancing it. The next value still belongs to the new window.',
  },
  {
    id: 'zero-best',
    kind: 'window',
    title: 'Maximum starts at zero',
    concept: 'window-best',
    explanation:
      'Initialize best with the first complete window. Zero may be larger than every real window when values are negative.',
  },
  {
    id: 'early-best',
    kind: 'window',
    title: 'Maximum checked before the slide',
    concept: 'window-best',
    explanation:
      'Compare with best after updating the sum. Checking the previous sum can miss the final window.',
  },
]
export function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
function* arrays(
  length: number,
  ordered: boolean,
  min = -1,
): Generator<number[]> {
  if (!length) {
    yield []
    return
  }
  for (let n = min; n <= 1; n++) {
    for (const tail of arrays(length - 1, ordered, ordered ? n : -1))
      yield [n, ...tail]
  }
}
function* subsets<T>(items: T[], size: number, from = 0): Generator<T[]> {
  if (!size) {
    yield []
    return
  }
  for (let i = from; i <= items.length - size; i++) {
    for (const rest of subsets(items, size - 1, i + 1))
      yield [items[i], ...rest]
  }
}
export function* enumerate(
  kind: Algorithm,
  precondition = false,
): Generator<Input> {
  for (let size = 1; size <= (kind === 'bfs' ? 4 : 5); size++) {
    if (kind === 'bfs') {
      for (const directed of [false, true]) {
        const possible: GraphInput['edges'] = []
        for (let a = 0; a < size; a++)
          for (let b = directed ? 0 : a + 1; b < size; b++)
            if (a !== b) possible.push([a, b])
        for (let count = 0; count <= Math.min(4, possible.length); count++) {
          for (const edges of subsets(possible, count)) {
            for (let source = 0; source < size; source++)
              yield { kind, nodes: size, directed, edges, source }
          }
        }
      }
    } else {
      for (const values of arrays(size, kind === 'binary' && !precondition)) {
        if (kind === 'binary') {
          if (precondition && sorted(values)) continue
          for (const target of [0, 1, -1, 2, -2]) yield { kind, values, target }
        } else {
          for (let k = 1; k <= size; k++) yield { kind, values, k }
        }
      }
    }
  }
}
export function* randomInputs(
  kind: Algorithm,
  seed: number,
  precondition = false,
): Generator<Input> {
  const next = rng(seed)
  const int = (n: number) => Math.floor(next() * n)
  while (true) {
    const size = 2 + int(5)
    if (kind === 'bfs') {
      const directed = int(2) === 0
      const edges: GraphInput['edges'] = []
      for (let a = 0; a < size; a++)
        for (let b = directed ? 0 : a + 1; b < size; b++)
          if (a !== b && next() < 0.32) edges.push([a, b])
      yield { kind, nodes: size, directed, edges, source: int(size) }
    } else {
      const values = Array.from({ length: size }, () => int(15) - 7)
      if (kind === 'window') yield { kind, values, k: 1 + int(size) }
      else {
        if (!precondition) values.sort((a, b) => a - b)
        yield { kind, values, target: int(2) ? values[int(size)] : int(19) - 9 }
      }
    }
  }
}
export function aligned(run: Run, event: Event) {
  const key = event.checkpoint
  if (!key) return undefined
  return run.events.find(
    (other) =>
      other.checkpoint?.phase === key.phase &&
      other.checkpoint.occurrence === key.occurrence,
  )
}
export type Difference = {
  phase: string
  occurrence: number
  field: string
  reference: Value | undefined
  variant: Value | undefined
}
export function difference(
  reference: Run,
  variant: Run,
): Difference | undefined {
  if (reference.status === 'INVALID_INPUT')
    return {
      phase: 'precondition',
      occurrence: 1,
      field: 'status',
      reference: reference.status,
      variant: variant.status,
    }
  for (const event of reference.events) {
    const checkpoint = event.checkpoint
    if (!checkpoint || checkpoint.phase === 'finish') continue
    const other = aligned(variant, event)?.checkpoint
    if (!other)
      return {
        phase: checkpoint.phase,
        occurrence: checkpoint.occurrence,
        field: 'checkpoint',
        reference: 'reached',
        variant: 'missing',
      }
    for (const [field, value] of Object.entries(checkpoint.fields)) {
      if (!same(value, other.fields[field]))
        return {
          phase: checkpoint.phase,
          occurrence: checkpoint.occurrence,
          field,
          reference: value,
          variant: other.fields[field],
        }
    }
  }
  if (
    reference.status !== variant.status ||
    !same(reference.result, variant.result)
  )
    return {
      phase: 'finish',
      occurrence: 1,
      field: reference.status !== variant.status ? 'status' : 'result',
      reference:
        reference.status !== variant.status
          ? reference.status
          : reference.result,
      variant:
        reference.status !== variant.status ? variant.status : variant.result,
    }
  const extra = variant.events.find(
    (event) =>
      event.checkpoint &&
      event.checkpoint.phase !== 'finish' &&
      !aligned(reference, event),
  )
  if (extra?.checkpoint)
    return {
      phase: extra.checkpoint.phase,
      occurrence: extra.checkpoint.occurrence,
      field: 'checkpoint',
      reference: 'missing',
      variant: 'reached',
    }
}
export function complexity(input: Input) {
  if (input.kind === 'bfs')
    return (
      100 * input.nodes +
      10 * input.edges.length +
      input.source +
      Number(input.directed)
    )
  return (
    100 * input.values.length +
    input.values.reduce((n, v) => n + Math.abs(v), 0) +
    (input.kind === 'binary' ? Math.abs(input.target) : input.k)
  )
}
function* simplifications(input: Input): Generator<Input> {
  if (input.kind === 'bfs') {
    for (let i = 0; i < input.edges.length; i++)
      yield { ...input, edges: input.edges.filter((_, n) => i !== n) }
    for (let i = 0; i < input.nodes; i++) {
      if (i === input.source) continue
      const remap = (node: number) => (node > i ? node - 1 : node)
      yield {
        ...input,
        nodes: input.nodes - 1,
        source: remap(input.source),
        edges: input.edges
          .filter((edge) => !edge.includes(i))
          .map(([a, b]) => [remap(a), remap(b)]),
      }
    }
  } else {
    for (let i = 0; i < input.values.length; i++) {
      yield { ...input, values: input.values.filter((_, n) => i !== n) }
      const values = [...input.values]
      values[i] = Math.trunc(values[i] / 2)
      yield { ...input, values }
    }
    if (input.kind === 'binary')
      yield { ...input, target: Math.trunc(input.target / 2) }
    else if (input.k > 1) yield { ...input, k: input.k - 1 }
  }
}
export type Bounds = {
  strategy: 'exhaustive' | 'random'
  maxCandidates: number
  maxMs: number
  seed: number
  skip?: Input
  preferRepeated?: boolean
}
export type Witness = {
  id: string
  modelId: string
  input: Input
  reference: Run
  variant: Run
  difference: Difference
  initialComplexity: number
  minimizationSteps: number
}
export function inspect(
  input: Input,
  model: Model,
): Omit<Witness, 'initialComplexity' | 'minimizationSteps'> | undefined {
  if (input.kind !== model.kind || validate(input, model.id === 'unsorted'))
    return
  if (
    model.id === 'unsorted' &&
    (input.kind !== 'binary' || sorted(input.values))
  )
    return
  const reference = execute(input),
    variant = execute(input, model.id)
  const first = difference(reference, variant)
  if (first)
    return {
      id: model.id + ':' + JSON.stringify(input),
      modelId: model.id,
      input,
      reference,
      variant,
      difference: first,
    }
}
export function search(
  model: Model,
  bounds: Bounds,
  onProgress?: (n: number) => void,
) {
  const start = performance.now()
  const candidates =
    bounds.strategy === 'exhaustive'
      ? enumerate(model.kind, model.id === 'unsorted')
      : randomInputs(model.kind, bounds.seed, model.id === 'unsorted')
  const seen = new Set<string>()
  let explored = 0
  let iterations = 0
  let witness: Witness | undefined
  let firstWitnessMs: number | undefined
  const within = () =>
    explored < bounds.maxCandidates && performance.now() - start < bounds.maxMs
  const tryInput = (input: Input) => {
    const key = JSON.stringify(input)
    if (seen.has(key) || same(input, bounds.skip)) return
    seen.add(key)
    explored++
    if (explored % 25 === 0) onProgress?.(explored)
    return inspect(input, model)
  }
  for (const input of candidates) {
    if (!within() || ++iterations > bounds.maxCandidates * 10) break
    const found = tryInput(input)
    if (
      !found ||
      (bounds.preferRepeated &&
        found.variant.status !== 'REPEATED_STATE_DETECTED')
    )
      continue
    firstWitnessMs = performance.now() - start
    witness = {
      ...found,
      initialComplexity: complexity(found.input),
      minimizationSteps: 0,
    }
    break
  }
  if (witness) {
    let improved = true
    while (within() && improved) {
      improved = false
      for (const smaller of simplifications(witness.input)) {
        if (!within()) break
        if (
          validate(smaller, model.id === 'unsorted') ||
          complexity(smaller) >= complexity(witness.input)
        )
          continue
        const found = tryInput(smaller)
        if (
          !found ||
          found.difference.phase !== witness.difference.phase ||
          found.difference.field !== witness.difference.field ||
          found.variant.status !== witness.variant.status
        )
          continue
        witness = {
          ...found,
          initialComplexity: witness.initialComplexity,
          minimizationSteps: witness.minimizationSteps + 1,
        }
        improved = true
        break
      }
    }
  }
  return {
    witness,
    bounds,
    explored,
    firstWitnessMs,
    durationMs: performance.now() - start,
    status: witness
      ? 'witness found'
      : within() && iterations <= bounds.maxCandidates * 10
        ? 'domain exhausted'
        : 'budget exhausted',
  }
}
export type SearchResult = ReturnType<typeof search>
