import { writeFileSync } from 'node:fs'
import { dataset } from './dataset.ts'
import { features } from '../src/core/ml.ts'
const rows = dataset.filter((row) => row.split === 'train')
const labels = [...new Set(rows.map((row) => row.label))]
const counts = labels.map((label) => {
  const local = rows.filter((row) => row.label === label)
  const frequencies = new Map<string, number>()
  for (const row of local)
    for (const token of features(row.text))
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1)
  return {
    frequencies,
    n: local.length,
    total: [...frequencies.values()].reduce((a, b) => a + b, 0),
  }
})
const vocabulary = [
  ...new Set(counts.flatMap((item) => [...item.frequencies.keys()])),
].sort()
const round = (n: number) => +n.toFixed(6)
const floors = counts.map((item) =>
  round(Math.log(1 / (item.total + vocabulary.length))),
)
const priors = counts.map((item) => round(Math.log(item.n / rows.length)))
const likelihoods = Object.fromEntries(
  vocabulary.map((token) => [
    token,
    counts.map((item) =>
      round(
        Math.log(
          ((item.frequencies.get(token) ?? 0) + 1) /
            (item.total + vocabulary.length),
        ),
      ),
    ),
  ]),
)
writeFileSync(
  'src/core/model.json',
  JSON.stringify({ labels, floors, priors, likelihoods }) + '\n',
)
console.log(
  'Trained on',
  rows.length,
  'synthetic explanations with',
  vocabulary.length,
  'features. Held out',
  dataset.length - rows.length,
)
