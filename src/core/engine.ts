export type BinaryInput = { kind: 'binary'; values: number[]; target: number }
export type GraphInput = {
  kind: 'bfs'
  nodes: number
  edges: [number, number][]
  source: number
  directed: boolean
}
export type WindowInput = { kind: 'window'; values: number[]; k: number }
export type Input = BinaryInput | GraphInput | WindowInput
export type Algorithm = Input['kind']
export type BinaryState = {
  kind: 'binary'
  left: number
  right: number
  mid: number | null
  index: number | null
}
export type GraphState = {
  kind: 'bfs'
  queue: number[]
  current: number | null
  distance: (number | null)[]
  parent: (number | null)[]
  order: number[]
  discovered: number[]
}
export type WindowState = {
  kind: 'window'
  start: number
  end: number
  sum: number
  best: number | null
  incoming: number | null
  outgoing: number | null
}
export type State = BinaryState | GraphState | WindowState
export type Value = number | string | null | (number | null)[]
export type Status =
  | 'COMPLETED'
  | 'STEP_LIMIT_REACHED'
  | 'REPEATED_STATE_DETECTED'
  | 'INVALID_INPUT'
  | 'EXECUTION_ERROR'
export type Event = {
  id: number
  operation:
    | 'initialize'
    | 'compare'
    | 'update'
    | 'dequeue'
    | 'expand'
    | 'roll'
    | 'terminate'
  line: string
  before: State
  after: State
  changes: string[]
  concept: string
  invariants: [string, boolean][]
  checkpoint?: {
    phase: string
    occurrence: number
    fields: Record<string, Value>
  }
}
export type Run = {
  status: Status
  events: Event[]
  result: Value
  message?: string
}
const integer = (n: unknown, min: number, max: number) =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
export const sorted = (values: number[]) =>
  values.every((value, index) => index === 0 || values[index - 1] <= value)
export function validate(
  value: unknown,
  allowUnsorted = false,
): string | undefined {
  if (!value || typeof value !== 'object') return 'Expected a JSON object.'
  const input = value as Input
  if (input.kind === 'bfs') {
    if (!integer(input.nodes, 1, 8)) return 'Use 1 to 8 graph vertices.'
    if (
      !integer(input.source, 0, input.nodes - 1) ||
      typeof input.directed !== 'boolean'
    )
      return 'Choose a valid source and set directed to true or false.'
    if (
      !Array.isArray(input.edges) ||
      input.edges.length > 56 ||
      Array.from(input.edges).some(
        (edge) =>
          !Array.isArray(edge) ||
          edge.length !== 2 ||
          !integer(edge[0], 0, input.nodes - 1) ||
          !integer(edge[1], 0, input.nodes - 1) ||
          edge[0] === edge[1],
      )
    )
      return 'Enter valid vertex pairs with no self-loops.'
    const keys = input.edges.map(([a, b]) =>
      input.directed || a < b ? String([a, b]) : String([b, a]),
    )
    if (new Set(keys).size !== keys.length) return 'Remove duplicate edges.'
    return
  }
  if (input.kind !== 'binary' && input.kind !== 'window')
    return 'Choose binary, bfs or window.'
  if (
    !Array.isArray(input.values) ||
    input.values.length < 1 ||
    input.values.length > 20 ||
    Array.from(input.values).some((n) => !integer(n, -9999, 9999))
  )
    return 'Enter 1 to 20 integers between −9999 and 9999.'
  if (input.kind === 'binary') {
    if (!integer(input.target, -9999, 9999))
      return 'Enter an integer target between −9999 and 9999.'
    if (!allowUnsorted && !sorted(input.values))
      return 'Binary search requires ascending order.'
  } else if (!integer(input.k, 1, input.values.length))
    return 'Window size must be between 1 and the array length.'
}
export function execute(input: Input, variant = 'reference', limit = 128): Run {
  const error = validate(
    input,
    variant === 'unsorted' && input?.kind === 'binary',
  )
  const events: Event[] = []
  if (error)
    return { status: 'INVALID_INPUT', events, result: null, message: error }
  let status: Status = 'COMPLETED'
  let state: State
  let result: Value = null
  const occurrences = new Map<string, number>()
  const emit = (
    operation: Event['operation'],
    line: string,
    after: State,
    concept: string,
    invariants: Event['invariants'] = [],
    phase?: string,
    fields?: Record<string, Value>,
  ) => {
    if (events.length >= limit) throw new Error('step limit')
    const before = state ?? after
    const changes = Object.keys(after).filter(
      (key) =>
        JSON.stringify(before[key as keyof State]) !==
        JSON.stringify(after[key as keyof State]),
    )
    const occurrence = phase ? (occurrences.get(phase) ?? 0) + 1 : 0
    if (phase) occurrences.set(phase, occurrence)
    events.push({
      id: events.length,
      operation,
      line,
      before,
      after,
      concept,
      changes,
      invariants,
      checkpoint: phase && fields ? { phase, occurrence, fields } : undefined,
    })
    state = after
  }
  try {
    if (input.kind === 'binary') {
      const { values, target } = input
      let left = 0,
        right = values.length - 1
      let mid: number | null = null
      let index = -1
      const snapshot = (found: number | null = null): BinaryState => ({
        kind: 'binary',
        left,
        right,
        mid,
        index: found,
      })
      const ordered = sorted(values)
      emit('initialize', 'b1', snapshot(), 'sorted', [
        ['Ascending input', ordered],
      ])
      const seen = new Set<string>()
      while (variant === 'last-candidate' ? left < right : left <= right) {
        const key = String([left, right])
        if (seen.has(key)) {
          status = 'REPEATED_STATE_DETECTED'
          break
        }
        seen.add(key)
        mid = left + Math.floor((right - left) / 2)
        emit('compare', 'b3', snapshot(), 'boundaries', [], 'probe', { mid })
        if (values[mid] === target) {
          index = mid
          break
        }
        const oldWidth = right - left + 1
        const goRight = values[mid] < target
        if (goRight && variant !== 'wrong-half')
          left = mid + (variant === 'left-mid' ? 0 : 1)
        else if (!goRight && variant === 'wrong-half') left = mid + 1
        else right = mid - (variant === 'right-mid' ? 0 : 1)
        const candidatePreserved =
          !values.includes(target) ||
          values.slice(left, right + 1).includes(target)
        emit(
          'update',
          goRight ? 'b5' : 'b6',
          snapshot(),
          'boundaries',
          [
            ['Interval shrinks', right - left + 1 < oldWidth],
            ['A matching candidate remains', candidatePreserved],
          ],
          'narrow',
          { left, right },
        )
      }
      if (status === 'COMPLETED') result = index
      emit(
        'terminate',
        index >= 0 ? 'b4' : status === 'COMPLETED' ? 'b7' : 'b2',
        snapshot(status === 'COMPLETED' ? index : null),
        'boundaries',
        [],
        'finish',
        { index: result, status },
      )
    } else if (input.kind === 'bfs') {
      const { nodes, edges, source, directed } = input
      let queue = [source],
        order: number[] = []
      let current: number | null = null
      const distance: (number | null)[] = Array(nodes).fill(null)
      const parent: (number | null)[] = Array(nodes).fill(null)
      distance[source] = 0
      const discovered = new Set([source])
      const snapshot = (): GraphState => ({
        kind: 'bfs',
        queue: [...queue],
        order: [...order],
        current,
        distance: [...distance],
        parent: [...parent],
        discovered: [...discovered].sort((a, b) => a - b),
      })
      emit('initialize', 'g1', snapshot(), 'discovery')
      while (queue.length) {
        current = (variant === 'stack' ? queue.pop() : queue.shift())!
        order = [...order, current]
        emit('dequeue', 'g3', snapshot(), 'queue', [], 'take', {
          current,
          queue: [...queue],
        })
        if (variant === 'forget-discovered') discovered.clear()
        const u = current
        const neighbors = edges
          .flatMap(([a, b]) =>
            a === u ? [b] : !directed && b === u ? [a] : [],
          )
          .sort((a, b) => a - b)
        for (const v of neighbors) {
          if (discovered.has(v)) {
            if (variant === 'overwrite') {
              distance[v] = distance[u]! + 1
              parent[v] = u
            }
            continue
          }
          discovered.add(v)
          distance[v] = variant === 'flat-distance' ? 1 : distance[u]! + 1
          parent[v] = u
          queue.push(v)
        }
        emit(
          'expand',
          'g4',
          snapshot(),
          'distance',
          [
            ['Source distance stays zero', distance[source] === 0],
            [
              'Vertices are removed at most once',
              new Set(order).size === order.length,
            ],
          ],
          'expand',
          { queue: [...queue], distance: [...distance] },
        )
      }
      result = [...distance]
      emit('terminate', 'g7', snapshot(), 'distance', [], 'finish', {
        distance: result,
        status,
      })
    } else {
      const { values, k } = input
      let start = 0,
        end = k - 1
      let sum = values.slice(0, k).reduce((a, b) => a + b, 0)
      let best = variant === 'zero-best' ? Math.max(0, sum) : sum
      let incoming: number | null = null,
        outgoing: number | null = null
      const snapshot = (): WindowState => ({
        kind: 'window',
        start,
        end,
        sum,
        best,
        incoming,
        outgoing,
      })
      emit(
        'initialize',
        'w1',
        snapshot(),
        'window-best',
        [['Window contains k values', end - start + 1 === k]],
        'first',
        { sum, best },
      )
      for (let next = k; next < values.length; next++) {
        incoming = values[next]
        outgoing = values[start + (variant === 'off-window' ? 1 : 0)]
        if (variant === 'early-best') best = Math.max(best, sum)
        sum += incoming - (variant === 'omit-outgoing' ? 0 : outgoing)
        start++
        end = next
        if (variant !== 'early-best') best = Math.max(best, sum)
        emit(
          'roll',
          'w3',
          snapshot(),
          'rolling',
          [
            [
              'Running sum matches the window',
              sum === values.slice(start, end + 1).reduce((a, b) => a + b, 0),
            ],
          ],
          'roll',
          { incoming, outgoing, sum, best },
        )
      }
      result = best
      emit('terminate', 'w5', snapshot(), 'window-best', [], 'finish', {
        best,
        status,
      })
    }
  } catch (error) {
    status =
      error instanceof Error && error.message === 'step limit'
        ? 'STEP_LIMIT_REACHED'
        : 'EXECUTION_ERROR'
    result = null
  }
  return { status, events, result }
}
export function format(value: Value | undefined): string {
  if (value === undefined) return '—'
  if (value === null) return '∅'
  return Array.isArray(value)
    ? '[' + value.map((entry) => entry ?? '∅').join(', ') + ']'
    : String(value)
}
export function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}
