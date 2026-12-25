import type { GraphInput, Input, Value } from '../src/core/engine.ts'
export function graphOracle(input: GraphInput) {
  const n = input.nodes
  const distances = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
  )
  for (const [a, b] of input.edges) {
    distances[a][b] = 1
    if (!input.directed) distances[b][a] = 1
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        distances[i][j] = Math.min(
          distances[i][j],
          distances[i][k] + distances[k][j],
        )
      }
  return distances[input.source].map((d) => (Number.isFinite(d) ? d : null))
}
export function agrees(input: Input, result: Value) {
  if (input.kind === 'binary')
    return input.values.includes(input.target)
      ? input.values[result as number] === input.target
      : result === -1
  if (input.kind === 'bfs')
    return JSON.stringify(result) === JSON.stringify(graphOracle(input))
  const sums = Array.from(
    { length: input.values.length - input.k + 1 },
    (_, i) => input.values.slice(i, i + input.k).reduce((a, b) => a + b, 0),
  )
  return result === Math.max(...sums)
}
