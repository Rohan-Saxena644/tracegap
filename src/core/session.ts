import { execute, format, same } from './engine.ts'
import type { Algorithm, Event, Input, Run, Value } from './engine.ts'
import {
  aligned,
  complexity,
  enumerate,
  models,
  randomInputs,
} from './search.ts'
import { infer } from './ml.ts'
import model from './model.json' with { type: 'json' }

export const labs = {
  binary: {
    title: 'Binary search',
    description:
      'Find a target in an ascending array by narrowing an inclusive interval.',
    example: {
      kind: 'binary',
      values: [2, 5, 8, 12, 16, 23, 38],
      target: 23,
    } as Input,
    guide: {
      phase: 'narrow',
      occurrence: 1,
      field: 'left',
      value: '3',
      reason: 'When the target is bigger I keep the midpoint as the new start.',
    },
    code: [
      ['b1', 'left, right = 0, n − 1'],
      ['b2', 'while left ≤ right:'],
      ['b3', '    mid = left + floor((right − left) / 2)'],
      ['b4', '    if a[mid] == target: return mid'],
      ['b5', '    if a[mid] < target: left = mid + 1'],
      ['b6', '    else: right = mid − 1'],
      ['b7', 'return −1'],
    ],
  },
  bfs: {
    title: 'Breadth-first search',
    description:
      'Explore a graph layer by layer. Neighbors are considered in ascending vertex order.',
    example: {
      kind: 'bfs',
      nodes: 5,
      edges: [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 4],
        [4, 3],
      ],
      source: 0,
      directed: true,
    } as Input,
    guide: {
      phase: 'take',
      occurrence: 2,
      field: 'current',
      value: '2',
      reason:
        'I remove the last thing added to the queue so the newest node goes first.',
    },
    code: [
      ['g1', 'queue = [source]; dist[source] = 0'],
      ['g2', 'while queue is not empty:'],
      ['g3', '    u = queue.removeFirst()'],
      ['g4', '    for v in orderedNeighbors(u):'],
      ['g5', '        if dist[v] is unset:'],
      ['g6', '            dist[v] = dist[u] + 1; parent[v] = u; queue.add(v)'],
      ['g7', 'return dist'],
    ],
  },
  window: {
    title: 'Sliding window',
    description:
      'Find the largest sum among contiguous windows of exactly k elements.',
    example: { kind: 'window', values: [3, -2, 4, 6, -1, 2], k: 3 } as Input,
    guide: {
      phase: 'roll',
      occurrence: 1,
      field: 'sum',
      value: '11',
      reason:
        'I add the incoming value to the old sum and keep the old element.',
    },
    code: [
      ['w1', 'sum = best = total(a[0 : k])'],
      ['w2', 'for end from k to n − 1:'],
      ['w3', '    sum += a[end] − a[end − k]; best = max(best, sum)'],
      ['w5', 'return best'],
    ],
  },
}
export type Question = {
  input: Input
  phase: string
  occurrence: number
  field: string
  concept: string
}
export function questionFor(
  input: Input,
  event: Event,
  field: string,
): Question {
  const { phase, occurrence } = event.checkpoint!
  return {
    input,
    phase,
    occurrence,
    field,
    concept:
      input.kind === 'bfs' && field === 'queue'
        ? event.operation === 'expand'
          ? 'discovery'
          : 'queue'
        : input.kind === 'window' && field === 'best'
          ? 'window-best'
          : event.concept,
  }
}
export function locate(q: Question, run: Run) {
  return run.events.find(
    (event) =>
      event.checkpoint?.phase === q.phase &&
      event.checkpoint.occurrence === q.occurrence,
  )
}
export function response(q: Question, run: Run): Value | undefined {
  return locate(q, run)?.checkpoint?.fields[q.field]
}
export function parseAnswer(text: string, expected: Value): Value {
  const normalized = text.trim()
  if (!normalized || normalized.length > 160)
    throw new Error('Enter one prediction before running the step.')
  if (typeof expected === 'string') return normalized.toUpperCase()
  const val = JSON.parse(normalized === '∅' ? 'null' : normalized)
  const number = (v: unknown) =>
    typeof v === 'number' && Number.isSafeInteger(v)
  if (Array.isArray(expected)) {
    if (
      !Array.isArray(val) ||
      val.length > 20 ||
      val.some((v) => v !== null && !number(v))
    )
      throw new Error('Enter an array of integers or nulls, such as [1, 2].')
  } else if (expected === null && val === null) return null
  else if (!number(val)) throw new Error('Enter an integer.')
  return val
}
export function diagnose(
  q: Question,
  event: Event,
  answers: Record<string, Value>,
  explanation: string,
) {
  const cp = event.checkpoint!
  const fields = Object.entries(cp.fields).filter(([field]) =>
    Object.hasOwn(answers, field),
  )
  const differences = fields
    .filter(([field, value]) => !same(answers[field], value))
    .map(([field, expected]) => ({
      field,
      expected,
      predicted: answers[field],
      line: event.line,
      operation: event.operation,
      concept: questionFor(q.input, event, field).concept,
    }))
  const candidates = models.filter(
    (model) => model.kind === q.input.kind && model.id !== 'unsorted',
  )
  const ml = explanation.trim()
    ? infer(model, explanation, [
        ...candidates.map((item) => item.id),
        'correct',
        'ambiguous',
        'unrelated',
      ])
    : undefined
  const ranked = candidates
    .map((candidate) => {
      const actual = aligned(execute(q.input, candidate.id), event)?.checkpoint
        ?.fields
      const supports = fields
        .filter(([key]) => actual && same(actual[key], answers[key]))
        .map(([key]) => key)
      const contradicts = fields
        .filter(([key]) => !supports.includes(key))
        .map(([key]) => key)
      const textSupport = Boolean(
        ml && !ml.abstained && ml.ranks[0]?.label === candidate.id,
      )
      return {
        candidate,
        supports,
        contradicts,
        textSupport,
        weight:
          contradicts.length || !differences.length ? 0 : textSupport ? 2 : 1,
      }
    })
    .sort((a, b) => b.weight - a.weight)
  return {
    ml,
    ranked,
    first: differences[0],
    additional: differences.slice(1),
    incomplete: fields.length === 0,
    correct: fields.length > 0 && differences.length === 0,
    unknown: differences.length > 0 && !ranked.some((item) => item.weight > 0),
  }
}
export type Diagnosis = ReturnType<typeof diagnose>
export type Hypothesis = { id: string; weight: number }
export type Adaptive = {
  question: Question
  gain: number
  score: number
  answers: Record<string, Value>
  evaluated: number
}
export function selectQuestion(
  kind: Algorithm,
  hypotheses: Hypothesis[],
  seen: Input[],
  budget = 80,
  pool?: Input[],
) {
  const total = hypotheses.reduce((sum, h) => sum + h.weight, 0)
  if (!total) return
  let best: Omit<Adaptive, 'evaluated'> | undefined
  let evaluated = 0
  const early = Array.from({ length: Math.floor(budget / 3) }, (_, i) => i)
  const sample = randomInputs(kind, 8321)
  const candidates = pool ?? [
    ...early.map(() => sample.next().value!),
    ...take(enumerate(kind), budget - early.length),
  ]
  const keys = new Set(seen.map((input) => JSON.stringify(input)))
  for (const input of candidates) {
    const key = JSON.stringify(input)
    if (keys.has(key)) continue
    keys.add(key)
    const runs = hypotheses.map((h) => execute(input, h.id))
    const reference =
      hypotheses[0].id === 'reference' ? runs[0] : execute(input)
    for (const event of reference.events) {
      if (!event.checkpoint || event.checkpoint.phase === 'finish') continue
      for (const field of Object.keys(event.checkpoint.fields)) {
        const q = questionFor(input, event, field)
        const predictions = runs.map((run) => response(q, run))
        if (predictions.some((value) => value === undefined)) continue
        evaluated++
        const groups = new Map<string, number>()
        predictions.forEach((value, i) => {
          const group = format(value)
          groups.set(
            group,
            (groups.get(group) ?? 0) + hypotheses[i].weight / total,
          )
        })
        const gain = [...groups.values()].reduce(
          (sum, p) => (p > 0 ? sum - p * Math.log2(p) : sum),
          0,
        )
        const score =
          gain - 0.00012 * complexity(input) - 0.017 * (event.id - 1)
        if (gain > 0 && (!best || score > best.score)) {
          best = {
            question: q,
            gain,
            score,
            answers: Object.fromEntries(
              hypotheses.map((h, i) => [h.id, predictions[i]!]),
            ),
          }
        }
      }
    }
  }
  return best && { ...best, evaluated }
}
function take<T>(items: Iterable<T>, count: number) {
  const result: T[] = []
  for (const item of items) {
    if (result.length >= count) break
    result.push(item)
  }
  return result
}
export function transfer(
  kind: Algorithm,
  concept: string,
  seen: Input[],
  modelId?: string,
) {
  const candidates = [
    ...take(randomInputs(kind, 7713), 50),
    ...take(enumerate(kind), 100),
  ].filter((input) => !seen.some((previous) => same(previous, input)))
  let fallback: Question | undefined
  for (const input of candidates) {
    for (const event of execute(input).events) {
      if (!event.checkpoint || event.checkpoint.phase === 'finish') continue
      for (const field of Object.keys(event.checkpoint.fields)) {
        const q = questionFor(input, event, field)
        if (q.concept !== concept) continue
        fallback ??= q
        if (!modelId) return q
        const alternative = response(q, execute(input, modelId))
        if (
          alternative !== undefined &&
          !same(alternative, event.checkpoint.fields[field])
        )
          return q
      }
    }
  }
  return fallback
}
