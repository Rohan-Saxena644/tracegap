export const concepts = [
  {
    id: 'sorted',
    name: 'Sorted inputs',
    kind: 'binary',
    requires: [],
    detail: 'Ordering lets a comparison rule out a whole side.',
  },
  {
    id: 'boundaries',
    name: 'Boundary reasoning',
    kind: 'binary',
    requires: ['sorted'],
    detail: 'Keep valid candidates and shrink the inclusive interval.',
  },
  {
    id: 'queue',
    name: 'Queue semantics',
    kind: 'bfs',
    requires: [],
    detail: 'First in, first out preserves the order of the frontier.',
  },
  {
    id: 'discovery',
    name: 'Graph discovery',
    kind: 'bfs',
    requires: ['queue'],
    detail: 'Remember vertices when they enter the frontier.',
  },
  {
    id: 'distance',
    name: 'Shortest paths',
    kind: 'bfs',
    requires: ['discovery'],
    detail: 'In an unweighted graph, each edge adds one hop.',
  },
  {
    id: 'rolling',
    name: 'Incremental sums',
    kind: 'window',
    requires: [],
    detail: 'Add the entering value and remove the leaving value.',
  },
  {
    id: 'window-best',
    name: 'Window maxima',
    kind: 'window',
    requires: ['rolling'],
    detail: 'Compare totals from complete, valid windows.',
  },
] as const
export type Evidence = {
  concept: string
  correct: boolean
  mode: 'prediction' | 'adaptive' | 'transfer'
  at: number
}
const key = 'tracegap-learning-v1'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export function readProgress(store: Store): Evidence[] {
  try {
    const data: unknown = JSON.parse(store.getItem(key) ?? '[]')
    if (!Array.isArray(data)) return []
    return data
      .filter(
        (row) =>
          row &&
          typeof row.correct === 'boolean' &&
          Number.isFinite(row.at) &&
          ['prediction', 'adaptive', 'transfer'].includes(row.mode) &&
          concepts.some((c) => c.id === row.concept),
      )
      .slice(-100)
  } catch {
    return []
  }
}
export function saveProgress(store: Store, evidence: Evidence[]) {
  store.setItem(key, JSON.stringify(evidence.slice(-100)))
}
export function resetProgress(store: Store) {
  store.removeItem(key)
}
