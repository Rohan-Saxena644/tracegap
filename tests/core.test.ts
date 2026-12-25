import { expect, test } from 'vitest'
import fc from 'fast-check'
import { execute, validate } from '../src/core/engine.ts'
import { inspect, models, search } from '../src/core/search.ts'
test('closed intervals agree with linear membership', () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: -20, max: 20 }), {
        minLength: 1,
        maxLength: 20,
      }),
      fc.integer({ min: -22, max: 22 }),
      (values, target) => {
        values.sort((a, b) => a - b)
        const run = execute({ kind: 'binary', values, target })
        expect(run.status).toBe('COMPLETED')
        if (values.includes(target))
          expect(values[run.result as number]).toBe(target)
        else expect(run.result).toBe(-1)
      },
    ),
    { seed: 4021, numRuns: 300 },
  )
})
test('search produces real distinguishing executions for every model', () => {
  for (const model of models) {
    const output = search(model, {
      strategy: 'exhaustive',
      seed: 4021,
      maxCandidates: 4000,
      maxMs: 4000,
    })
    expect(output.witness, model.id).toBeDefined()
    const witness = output.witness!
    expect(validate(witness.input, model.id === 'unsorted')).toBeUndefined()
    expect(inspect(witness.input, model)?.difference).toEqual(
      witness.difference,
    )
  }
})
test('left retention can repeat a deterministic state', () => {
  const model = models[0]
  const output = search(model, {
    strategy: 'exhaustive',
    seed: 4021,
    maxCandidates: 100,
    maxMs: 200,
    preferRepeated: true,
  })
  expect(output.witness?.variant.status).toBe('REPEATED_STATE_DETECTED')
  expect(output.witness?.difference.field).toBe('left')
})

import { agrees } from './oracles.ts'
import { aligned, complexity, randomInputs } from '../src/core/search.ts'
import {
  diagnose,
  labs,
  locate,
  parseAnswer,
  questionFor,
  response,
  selectQuestion,
  transfer,
} from '../src/core/session.ts'
import { infer, features } from '../src/core/ml.ts'
import learned from '../src/core/model.json'
import {
  readProgress,
  resetProgress,
  saveProgress,
} from '../src/core/progress.ts'
import type { Input } from '../src/core/engine.ts'

test('BFS and sliding window agree with independent oracles and replay preserves snapshots', () => {
  for (const kind of ['bfs', 'window'] as const) {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const input = randomInputs(kind, seed).next().value!
        const run = execute(input)
        expect(agrees(input, run.result)).toBe(true)
        expect(run.events.at(-1)?.operation).toBe('terminate')
        run.events.forEach((event, i) => {
          expect(event.id).toBe(i)
          expect(labs[kind].code.some(([line]) => event.line === line)).toBe(
            true,
          )
          if (i > 0) expect(event.before).toEqual(run.events[i - 1].after)
        })
        expect(execute(input)).toEqual(run)
      }),
      { seed: 4021, numRuns: 300 },
    )
  }
})
test('invalid inputs, branch variants and step limits are explicit', () => {
  expect(execute({ kind: 'window', values: [-9], k: 0 }).status).toBe(
    'INVALID_INPUT',
  )
  expect(execute({ kind: 'binary', values: [2, 1], target: 1 }).status).toBe(
    'INVALID_INPUT',
  )
  expect(
    execute({
      kind: 'bfs',
      nodes: 2,
      edges: [
        [0, 1],
        [1, 0],
      ],
      source: 0,
      directed: false,
    }).status,
  ).toBe('INVALID_INPUT')
  expect(execute(labs.binary.example, 'reference', 1).status).toBe(
    'STEP_LIMIT_REACHED',
  )
  expect(execute({ kind: 'window', values: [-9, -3], k: 1 }).result).toBe(-3)
  expect(
    execute({ kind: 'binary', values: [1], target: 1 }, 'last-candidate')
      .result,
  ).toBe(-1)
})
test('seeded search preserves meaning after shrinking and respects the candidate cap', () => {
  for (const m of models) {
    const bounds = {
      strategy: 'random',
      maxMs: 3000,
      maxCandidates: 100,
      seed: 47,
    } as const
    const a = search(m, bounds),
      b = search(m, bounds)
    expect(a.explored).toBeLessThanOrEqual(100)
    expect(a.witness?.id).toBe(b.witness?.id)
    if (a.witness) {
      expect(complexity(a.witness.input)).toBeLessThanOrEqual(
        a.witness.initialComplexity,
      )
      expect(inspect(a.witness.input, m)?.difference).toEqual(
        a.witness.difference,
      )
    }
  }
  expect(
    search(models[0], {
      strategy: 'exhaustive',
      maxMs: 100,
      maxCandidates: 0,
      seed: 0,
    }).status,
  ).toBe('budget exhausted')
})
test('training and runtime share feature extraction; trace contradiction gates text', () => {
  expect(features('Ｌeft = mid + 1')).toContain('left =')
  expect(infer(learned, '🪐').abstained).toBe(true)
  const { example, guide } = labs.binary
  const event = execute(example).events.find(
    (e) => e.checkpoint?.phase === 'narrow',
  )!
  const q = questionFor(example, event, 'left')
  const diagnosis = diagnose(q, event, { left: 3 }, guide.reason)
  expect(diagnosis.first?.expected).toBe(4)
  expect(diagnosis.ranked[0].candidate.id).toBe('left-mid')
  expect(diagnosis.ranked[0].textSupport).toBe(true)
  expect(diagnose(q, event, { left: 99 }, guide.reason).unknown).toBe(true)
  expect(diagnose(q, event, {}, '').incomplete).toBe(true)
  expect(diagnose(q, event, { left: 4 }, guide.reason).correct).toBe(true)
  expect(() => parseAnswer('[0]', 4)).toThrow()
})
test('adaptive question responses come from execution and transfer uses another input', () => {
  const kind = 'binary'
  const seen: Input[] = [labs.binary.example]
  const hypotheses = [
    { id: 'reference', weight: 1 },
    { id: 'left-mid', weight: 2 },
    { id: 'wrong-half', weight: 1 },
  ]
  const next = selectQuestion(kind, hypotheses, seen)!
  expect(next.gain).toBeGreaterThan(0)
  for (const hypothesis of hypotheses) {
    expect(
      response(next.question, execute(next.question.input, hypothesis.id)),
    ).toEqual(next.answers[hypothesis.id])
  }
  expect(seen).not.toContainEqual(next.question.input)
  const follow = transfer(
    kind,
    'boundaries',
    [...seen, next.question.input],
    'left-mid',
  )!
  expect(follow.input).not.toEqual(next.question.input)
  const ref = execute(follow.input)
  const flawed = execute(follow.input, 'left-mid')
  expect(aligned(flawed, locate(follow, ref)!)).toBeDefined()
  expect(response(follow, ref)).not.toEqual(response(follow, flawed))
})
test('learning progress is bounded, validated, and deletable', () => {
  const data = new Map<string, string>()
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
    removeItem: (key: string) => {
      data.delete(key)
    },
  }
  saveProgress(
    store,
    Array.from({ length: 130 }, (_, at) => ({
      concept: 'boundaries',
      correct: true,
      mode: 'transfer' as const,
      at,
    })),
  )
  expect(readProgress(store)).toHaveLength(100)
  resetProgress(store)
  expect(data.size).toBe(0)
  expect(readProgress(store)).toEqual([])
})
