import { readFileSync, writeFileSync } from 'node:fs'
const results = JSON.parse(readFileSync('benchmarks/results.json', 'utf8')) as {
  simulations: {
    method: string
    episodes: number
    identified: number
    questions: { median: number }
  }[]
}
const palette = ['#8292bd', '#a996e9', '#83dfbd']
const rows = results.simulations
  .map((r, i) => {
    const y = 123 + i * 67
    const w = (410 * r.identified) / r.episodes
    const title = r.method[0].toUpperCase() + r.method.slice(1)
    return `<text x="40" y="${y + 20}" fill="#eef0f8" font-size="19">${title}</text>
    <rect x="165" y="${y}" width="410" height="28" rx="5" fill="#262b40"/>
    <rect x="165" y="${y}" width="${w.toFixed(1)}" height="28" rx="5" fill="${palette[i]}"/>
    <text x="592" y="${y + 20}" fill="#eef0f8" font-size="18">${r.identified} / ${r.episodes}</text>
    <text x="165" y="${y + 48}" fill="#b8c1d9" font-size="15">Median questions across all episodes: ${r.questions.median}</text>`
  })
  .join('\n')
writeFileSync(
  'docs/adaptive-results.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 710 348" role="img" aria-labelledby="title">
<title id="title">Simulated learner identification by exercise selection strategy</title>
<rect width="710" height="348" rx="18" fill="#151824"/>
<g font-family="system-ui,sans-serif">
<text x="40" y="52" fill="#eef0f8" font-weight="700" font-size="26">Adaptive questions resolve more simulations</text>
<text x="40" y="80" fill="#b8c1d9" font-size="16">Identified profiles within a six-question budget</text>
${rows}
</g></svg>\n`,
)
