export type TextModel = {
  labels: string[]
  floors: number[]
  priors: number[]
  likelihoods: Record<string, number[]>
}
export function features(text: string): string[] {
  const words =
    text
      .slice(0, 1600)
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}_]+|<=|>=|==|[+=<>-]/gu) ?? []
  return [...words, ...words.slice(1).map((word, i) => words[i] + ' ' + word)]
}
export function infer(
  model: TextModel,
  text: string,
  allowed?: readonly string[],
) {
  const started = performance.now()
  const tokens = features(text)
  const known = tokens.filter((token) =>
    Object.hasOwn(model.likelihoods, token),
  )
  const ranks = model.labels
    .flatMap((label, i) => {
      if (allowed && !allowed.includes(label)) return []
      const score = known.reduce(
        (sum, token) => sum + model.likelihoods[token][i],
        model.priors[i],
      )
      return [{ label, score }]
    })
    .sort((a, b) => b.score - a.score)
  const margin = (ranks[0]?.score ?? 0) - (ranks[1]?.score ?? 0)
  const abstained =
    known.length < 2 ||
    margin < 0.8 ||
    ['ambiguous', 'unrelated'].includes(ranks[0]?.label)
  return {
    ranks,
    margin,
    abstained,
    known: known.length,
    durationMs: performance.now() - started,
  }
}
