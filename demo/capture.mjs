import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const origin = process.env.TRACEGAP_BASE_URL ?? 'http://127.0.0.1:4173'
const results = JSON.parse(await readFile('benchmarks/results.json', 'utf8'))
const architecture = await readFile('docs/architecture.svg', 'utf8')
await mkdir('demo/raw', { recursive: true })
await mkdir('demo/assets', { recursive: true })
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  reducedMotion: 'reduce',
  recordVideo: { dir: 'demo/raw', size: { width: 1920, height: 1080 } },
})
const page = await context.newPage()
const video = page.video()
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const start = performance.now()
async function at(seconds) {
  await sleep(Math.max(0, start + seconds * 1000 - performance.now()))
}
const click = (name) => page.getByRole('button', { name, exact: true }).click()
function card(title, body) {
  return page.setContent(`<!doctype html><meta charset="UTF-8"><title>${title}</title><style>
  body{background:#0e1018;color:#edf0fb;font:28px system-ui;margin:0;padding:82px 160px}h1{font-size:72px;color:#baa8ff;letter-spacing:-3px;margin:10px 0 32px}
  p{line-height:1.45}small{font:20px monospace;letter-spacing:4px;color:#bca8ff}pre{padding:30px;background:#191c2a;border:1px solid #363c56;border-radius:15px;font:27px/1.55 monospace}
  strong{color:#83dfbd}svg{max-width:1020px;height:auto;display:block;margin:0 0 16px}</style>
  <small>TRACEGAP · COMPREHENSION LAB</small><h1>${title}</h1>${body}`)
}
async function transferAnswer() {
  const field = await page.locator('label[for=answer]').textContent()
  const [left, mid, right] = (
    await page.locator('.state-grid dd').allTextContents()
  ).map(Number)
  const target = Number(
    await page.locator('.array-caption strong').textContent(),
  )
  const probe = Number(await page.locator('.cell.active strong').textContent())
  const expected = field.includes('left')
    ? probe < target
      ? mid + 1
      : left
    : field.includes('right')
      ? probe > target
        ? mid - 1
        : right
      : mid
  await page.locator('#answer').fill(String(expected))
  await click('Run prediction')
  await page.getByText('Prediction matched', { exact: true }).waitFor()
}
let completed = false
try {
  const binary = results.correctness.find((row) => row.kind === 'binary')
  await card(
    'The test passed.',
    `<pre>while left ≤ right:
    mid = left + floor((right − left) / 2)
    if a[mid] == target: return mid
    if a[mid] &lt; target: left = mid + 1
    else: right = mid − 1
return −1</pre><p><strong>${binary.cases - binary.failures.length}/${binary.cases} binary-search oracle checks passed</strong></p>`,
  )
  await at(15)
  await page.goto(origin)
  await page.getByRole('heading', { name: 'What happens next?' }).waitFor()
  await page.screenshot({ path: 'demo/assets/laboratory.png' })
  await at(20)
  await click('Load guided example')
  await at(28)
  await click('Run prediction')
  await page.getByText('supported by local ML').waitFor()
  await page.screenshot({ path: 'demo/assets/diagnosis.png' })
  await at(44)
  await page.getByText('Engineering inspector', { exact: true }).click()
  await at(60)
  await click('Generate counterexample')
  await page.getByText('Repeated state detected', { exact: true }).waitFor()
  await at(69)
  await click('Next comparison checkpoint')
  await at(77)
  await click('Jump to divergence')
  await page.screenshot({ path: 'demo/assets/arena.png' })
  await at(86)
  await click('Next comparison checkpoint')
  await at(95)
  await click('Ask a distinguishing question')
  await page.getByRole('heading', { name: 'Adaptive question' }).waitFor()
  await at(105)
  await click('Arena')
  await click('Try a transfer check')
  await at(112)
  await transferAnswer()
  await at(120)
  for (const [name, file, hold] of [
    ['Breadth-first search', 'bfs', 129],
    ['Sliding window', 'sliding-window', 140],
  ]) {
    await click('Laboratory')
    await page.getByRole('button', { name }).click()
    await click('Load guided example')
    await page.screenshot({ path: `demo/assets/${file}.png` })
    await click('Run prediction')
    await click('Generate counterexample')
    await page.locator('.arena-meta').waitFor()
    await at(hold)
  }
  const pairs = results.pairedEvaluation
  const correct = results.correctness.reduce(
    (n, row) => n + row.cases - row.failures.length,
    0,
  )
  const adaptive = results.simulations.find((row) => row.method === 'adaptive')
  await card(
    'Engineering evidence',
    architecture +
      `<p><strong>${correct}</strong> reference checks matched independent oracles.<br>
    Hybrid diagnosis resolved <strong>${pairs.hybrid.correct}/${pairs.hybrid.n}</strong> paired synthetic cases.<br>
    Information gain resolved <strong>${adaptive.identified}/${adaptive.episodes}</strong> simulated episodes.</p>`,
  )
  await at(160)
  await page.goto(origin)
  await at(170.3)
  completed = true
} finally {
  await context.close()
  if (completed) await video.saveAs('demo/raw/tracegap.webm')
  await browser.close()
}
await writeFile(
  'demo/raw/capture-status.json',
  JSON.stringify(
    { recordedAt: new Date().toISOString(), input: origin },
    null,
    2,
  ) + '\n',
)
function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit' })
    child.on('error', reject)
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(command + ' exited ' + code)),
    )
  })
}
await run(process.env.TRACEGAP_FFMPEG ?? 'ffmpeg', [
  '-y',
  '-i',
  'demo/raw/tracegap.webm',
  '-map',
  '0:v:0',
  '-an',
  '-t',
  '170',
  '-vf',
  "tpad=stop_mode=clone:stop_duration=2,subtitles=demo/captions.srt:force_style='FontSize=18,Outline=2,MarginV=23'",
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '20',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  'demo/tracegap.mp4',
])
const ffprobe = process.env.TRACEGAP_FFPROBE ?? 'ffprobe'
const { execFileSync } = await import('node:child_process')
const report = JSON.parse(
  execFileSync(ffprobe, [
    '-v',
    'error',
    '-show_streams',
    '-show_format',
    '-of',
    'json',
    'demo/tracegap.mp4',
  ]).toString(),
)
const stream = report.streams[0]
if (
  report.streams.length !== 1 ||
  stream.codec_type !== 'video' ||
  stream.width !== 1920 ||
  stream.height !== 1080 ||
  Math.abs(Number(report.format.duration) - 170) > 0.2
)
  throw new Error('Unexpected video stream layout or duration.')
await writeFile('demo/ffprobe.json', JSON.stringify(report, null, 2) + '\n')
console.log('Verified 1920 × 1080 MP4, 170 seconds, one video stream.')
