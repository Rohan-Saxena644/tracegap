import { execFileSync } from 'node:child_process'
import { cpus, platform, arch } from 'node:os'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execute, same } from '../src/core/engine.ts'
import type { Algorithm, Input, Value } from '../src/core/engine.ts'
import {
  complexity,
  enumerate,
  inspect,
  models,
  randomInputs,
  rng,
  search,
} from '../src/core/search.ts'
import {
  diagnose,
  locate,
  questionFor,
  response,
  selectQuestion,
} from '../src/core/session.ts'
import type { Question } from '../src/core/session.ts'
import { infer } from '../src/core/ml.ts'
import model from '../src/core/model.json' with { type: 'json' }
import { agrees } from '../tests/oracles.ts'
import { dataset, keywords } from '../training/dataset.ts'

const seed = 4021
const kinds = ['binary', 'bfs', 'window'] as const
function stats(values: number[]) {
  if (!values.length) return { n: 0, median: null, p95: null }
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return {
    n: sorted.length,
    median:
      sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
  }
}
function take<T>(generator: IterableIterator<T>, n: number) {
  return Array.from({ length: n }, () => generator.next().value as T)
}
function measure<T>(fn: () => T) {
  const start = performance.now()
  const result = fn()
  return { result, ms: performance.now() - start }
}
const correctness = kinds.map((kind) => {
  const source = randomInputs(kind, seed)
  const samples = take(source, 1000)
  for (const sample of samples.slice(0, 30)) execute(sample)
  const runs = samples.map((input) => {
    const { result, ms } = measure(() => execute(input))
    const replay = measure(() =>
      result.events.reduce((n, event) => n + event.changes.length, 0),
    )
    return {
      input,
      ms,
      replayMs: replay.ms,
      ok: result.status === 'COMPLETED' && agrees(input, result.result),
      status: result.status,
      length: result.events.length,
      bytes: Buffer.byteLength(JSON.stringify(result.events)),
    }
  })
  return {
    kind,
    cases: runs.length,
    failures: runs.filter((item) => !item.ok),
    traceMs: stats(runs.map((r) => r.ms)),
    replayReadMs: stats(runs.map((r) => r.replayMs)),
    traceLength: stats(runs.map((r) => r.length)),
    traceBytes: stats(runs.map((r) => r.bytes)),
  }
})
const bounds = { seed, maxCandidates: 4000, maxMs: 850 }
const searches = models.flatMap((m) =>
  (['exhaustive', 'random'] as const).map((strategy) => {
    const trials = Array.from({ length: 10 }, (_, i) =>
      search(m, {
        ...bounds,
        strategy,
        seed: seed + i,
        preferRepeated: m.id === 'left-mid',
      }),
    )
    const verified = trials.filter(
      (t) =>
        t.witness &&
        same(t.witness.difference, inspect(t.witness.input, m)?.difference),
    )
    return {
      model: m.id,
      strategy,
      trials: 10,
      verified: verified.length,
      budgetExhaustions: trials.filter((t) => t.status === 'budget exhausted')
        .length,
      statuses: trials.map((t) => t.status),
      explored: stats(trials.map((x) => x.explored)),
      durationMs: stats(trials.map((x) => x.durationMs)),
      firstWitnessMs: stats(
        trials.flatMap((x) =>
          x.firstWitnessMs === undefined ? [] : [x.firstWitnessMs],
        ),
      ),
      initialComplexity: stats(
        verified.map((t) => t.witness!.initialComplexity),
      ),
      finalComplexity: stats(verified.map((t) => complexity(t.witness!.input))),
      example: verified[0]?.witness?.input,
      difference: verified[0]?.witness?.difference,
    }
  }),
)
function metrics(rows: { label: string; predicted: string }[]) {
  const labels = [
    ...new Set([...rows.map((x) => x.label), ...rows.map((x) => x.predicted)]),
  ].sort()
  const goldLabels = [...new Set(rows.map((row) => row.label))]
  const matrix = Object.fromEntries(
    labels.map((label) => [
      label,
      Object.fromEntries(
        labels.map((predicted) => [
          predicted,
          rows.filter((x) => x.label === label && x.predicted === predicted)
            .length,
        ]),
      ),
    ]),
  )
  const perClass = goldLabels.map((label) => {
    const tp = matrix[label][label],
      support = rows.filter((x) => x.label === label).length
    const predicted = rows.filter((x) => x.predicted === label).length
    const precision = predicted ? tp / predicted : 0,
      recall = tp / support
    return {
      label,
      support,
      precision,
      recall,
      f1:
        precision + recall
          ? (2 * precision * recall) / (precision + recall)
          : 0,
    }
  })
  return {
    n: rows.length,
    correct: rows.filter((x) => x.label === x.predicted).length,
    accuracy: rows.filter((x) => x.label === x.predicted).length / rows.length,
    macroF1: perClass.reduce((n, x) => n + x.f1, 0) / perClass.length,
    perClass,
    matrix,
  }
}
function keyword(text: string) {
  const ordered = Object.entries(keywords)
    .map(([label, terms]) => ({
      label,
      matches: terms.filter((term) => text.toLowerCase().includes(term)).length,
    }))
    .sort((a, b) => b.matches - a.matches)
  return ordered[0].matches > ordered[1].matches ? ordered[0].label : 'abstain'
}
const held = dataset.filter((row) => row.split === 'test')
const inferRows = held.map((row) => ({
  ...row,
  output: infer(model, row.text),
}))
const textEvaluation = {
  train: dataset.length - held.length,
  heldOut: held.length,
  artifactBytes: readFileSync('src/core/model.json').length,
  keyword: metrics(held.map((x) => ({ ...x, predicted: keyword(x.text) }))),
  learned: metrics(
    inferRows.map((x) => ({ ...x, predicted: x.output.ranks[0].label })),
  ),
  abstentions: inferRows.filter((x) => x.output.abstained).length,
  ambiguousAndUnrelatedAbstentions: inferRows.filter(
    (x) => ['ambiguous', 'unrelated'].includes(x.label) && x.output.abstained,
  ).length,
  inferenceMs: stats(
    Array.from(
      { length: 330 },
      (_, i) => infer(model, held[i % held.length].text).durationMs,
    ),
  ),
}
const paired = held.flatMap((row) => {
  const modelEntry = models.find((m) => m.id === row.label)
  if (!modelEntry || modelEntry.id === 'unsorted') return []
  const inputs = [
    ...take(randomInputs(modelEntry.kind, seed), 16),
    ...take(enumerate(modelEntry.kind), 160),
  ]
  return inputs
    .flatMap((input) => {
      const ref = execute(input),
        variant = execute(input, modelEntry.id)
      const first = ref.events
        .flatMap((event) =>
          Object.keys(event.checkpoint?.fields ?? {}).map((field) =>
            questionFor(input, event, field),
          ),
        )
        .find(
          (q) =>
            q.phase !== 'finish' &&
            response(q, variant) !== undefined &&
            !same(response(q, ref), response(q, variant)),
        )
      if (!first) return []
      const event = locate(first, ref)!
      const value = response(first, variant)!
      const hybrid = diagnose(first, event, { [first.field]: value }, row.text)
      const trace = diagnose(first, event, { [first.field]: value }, '')
      const top = (r: typeof hybrid.ranked) =>
        r[0]?.weight > 0
          ? r[0].weight === r[1]?.weight
            ? 'abstain'
            : r[0].candidate.id
          : 'abstain'
      return [
        {
          label: row.label,
          learned: infer(model, row.text, [
            ...models
              .filter((m) => m.kind === first.input.kind)
              .map((m) => m.id),
            'correct',
            'ambiguous',
            'unrelated',
          ]).ranks[0].label,
          keyword: keyword(row.text),
          hybrid: top(hybrid.ranked),
          trace: top(trace.ranked),
        },
      ]
    })
    .slice(0, 8)
})
const pairedEvaluation = Object.fromEntries(
  (['keyword', 'learned', 'trace', 'hybrid'] as const).map((key) => [
    key,
    metrics(paired.map((row) => ({ label: row.label, predicted: row[key] }))),
  ]),
)
function simulationInputs(kind: Algorithm) {
  return [...take(enumerate(kind), 54), ...take(randomInputs(kind, 8321), 26)]
}
function questionPool(inputs: Input[]) {
  return inputs.flatMap((input) =>
    execute(input).events.flatMap((event) =>
      event.checkpoint?.phase === 'finish'
        ? []
        : Object.keys(event.checkpoint?.fields ?? {}).map((field) =>
            questionFor(input, event, field),
          ),
    ),
  )
}
const simulations = (['fixed', 'random', 'adaptive'] as const).map((method) => {
  const worst = 6
  const episodes = kinds.flatMap((kind) => {
    const ids = [
      'reference',
      ...models
        .filter((m) => m.kind === kind && m.id !== 'unsorted')
        .map((m) => m.id),
    ]
    const inputs = simulationInputs(kind)
    const pool = questionPool(inputs)
    const cached = new Map(
      inputs.map((input) => [
        input,
        new Map(ids.map((id) => [id, execute(input, id)])),
      ]),
    )
    const predict = (q: Question, id: string) =>
      response(q, cached.get(q.input)?.get(id) ?? execute(q.input, id))
    return ids.flatMap((learner) =>
      Array.from({ length: 10 }, (_, trial) => {
        const next = rng(seed + trial)
        let remaining = [...ids]
        const asked: Input[] = []
        const used = new Set<Question>()
        let count = 0
        const timings: number[] = []
        while (remaining.length > 1 && count < worst) {
          const pick = measure(() => {
            if (method === 'adaptive')
              return selectQuestion(
                kind,
                remaining.map((id) => ({ id, weight: 1 })),
                asked,
                80,
                inputs,
              )?.question
            const available = pool.filter(
              (q) =>
                !used.has(q) &&
                remaining.every((id) => predict(q, id) !== undefined),
            )
            return method === 'fixed'
              ? available[0]
              : available[Math.floor(next() * available.length)]
          })
          timings.push(pick.ms)
          const q = pick.result
          if (!q) break
          count++
          asked.push(q.input)
          used.add(q)
          const answer: Value | undefined = response(
            q,
            execute(q.input, learner),
          )
          remaining = remaining.filter((id) =>
            same(answer, response(q, execute(q.input, id))),
          )
        }
        return {
          learner,
          identified: remaining.length === 1 && remaining[0] === learner,
          remaining,
          count,
          timings,
        }
      }),
    )
  })
  return {
    method,
    episodes: episodes.length,
    identified: episodes.filter((e) => e.identified).length,
    unresolved: episodes.filter((e) => !e.identified).length,
    questions: stats(episodes.map((e) => e.count)),
    solvedQuestions: stats(
      episodes.filter((e) => e.identified).map((e) => e.count),
    ),
    selectionMs: stats(episodes.flatMap((e) => e.timings)),
  }
})
let revision: string | null = null
try {
  revision = execFileSync('git', ['rev-parse', 'HEAD'], {
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .toString()
    .trim()
} catch {}
const sourceFiles = [
  ...readdirSync('src/core')
    .filter((file) => file !== 'evidence.json')
    .map((file) => 'src/core/' + file),
  'benchmarks/run.ts',
  'tests/oracles.ts',
  'training/dataset.ts',
  'training/train.ts',
]
const fingerprint = createHash('sha256')
  .update(
    sourceFiles
      .sort()
      .map((file) => file + '\n' + readFileSync(file, 'utf8'))
      .join('\n'),
  )
  .digest('hex')
const results = {
  methodology: {
    revision,
    sourceFingerprint: fingerprint,
    node: process.version,
    platform: platform() + ' ' + arch(),
    cpu: cpus()[0]?.model,
    logicalCores: cpus().length,
    seed,
    bounds,
    traceWarmup: 30,
    traceCasesPerLab: 1000,
    randomArrayAndGraphSizes: '2–6',
    simulationQuestionCap: 6,
  },
  correctness,
  textEvaluation,
  pairedEvaluation,
  searches,
  simulations,
}
writeFileSync(
  'benchmarks/results.json',
  JSON.stringify(results, null, 2) + '\n',
)
writeFileSync(
  'src/core/evidence.json',
  JSON.stringify(
    {
      cases: correctness.reduce((n, row) => n + row.cases, 0),
      correct: correctness.reduce(
        (n, row) => n + row.cases - row.failures.length,
        0,
      ),
      searches: searches.reduce((n, row) => n + row.trials, 0),
      witnesses: searches.reduce((n, row) => n + row.verified, 0),
      textCases: held.length,
      adaptive: simulations[2].identified,
      episodes: simulations[2].episodes,
    },
    null,
    2,
  ) + '\n',
)
console.log(
  JSON.stringify(
    {
      correctness: correctness.map((x) => ({
        kind: x.kind,
        cases: x.cases,
        failures: x.failures.length,
        p95: x.traceMs.p95,
      })),
      text: {
        accuracy: textEvaluation.learned.accuracy,
        f1: textEvaluation.learned.macroF1,
        baseline: textEvaluation.keyword.accuracy,
        heldOut: held.length,
        p95: textEvaluation.inferenceMs.p95,
      },
      paired: Object.fromEntries(
        Object.entries(pairedEvaluation).map(([k, v]) => [k, [v.correct, v.n]]),
      ),
      witnesses: [
        searches.reduce((a, s) => a + s.verified, 0),
        searches.reduce((a, s) => a + s.trials, 0),
      ],
      simulations,
    },
    null,
    2,
  ),
)
