// Runs the emitted client and the emitted worker with DOM emulation.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { runInNewContext, SourceTextModule } from 'node:vm'
import { JSDOM, VirtualConsole } from 'jsdom'

const dist = new URL('../dist/', import.meta.url)
const assets = readdirSync(new URL('assets/', dist))
const read = (name) => readFileSync(new URL(name, dist), 'utf8')
const main = assets.find((name) => /^index-.*\.js$/.test(name))
const worker = assets.find((name) => /^search\.worker-.*\.js$/.test(name))
assert.ok(main && worker, 'Run npm run build first')
const faults = []
const diagnostics = new VirtualConsole()
diagnostics.on('jsdomError', (error) => faults.push(error.message))
const dom = new JSDOM(read('index.html'), {
  url: 'http://tracegap.test/',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
  virtualConsole: diagnostics,
})
const { window } = dom
window.scrollTo = () => {}
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
window.Worker = class {
  constructor(url) {
    assert.ok(String(url).endsWith(worker))
    this.active = true
    this.scope = {
      postMessage: (data) => {
        if (this.active) this.onmessage?.({ data: structuredClone(data) })
      },
    }
    runInNewContext(read('assets/' + worker), { self: this.scope, performance })
  }
  postMessage(data) {
    setTimeout(() => {
      if (this.active) this.scope.onmessage({ data: structuredClone(data) })
    }, 0)
  }
  terminate() {
    this.active = false
  }
}
const bundle = new SourceTextModule(read('assets/' + main), {
  context: dom.getInternalVMContext(),
  initializeImportMeta(meta) {
    meta.url = 'http://tracegap.test/assets/' + main
  },
})
await bundle.link(() => {
  throw new Error('Unexpected external module')
})
await bundle.evaluate()
const document = window.document
function wait(ms = 15) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
async function until(predicate, message) {
  for (let i = 0; i < 90; i++) {
    if (predicate()) return
    await wait()
  }
  throw new Error(message + '\n' + document.body.textContent.slice(-1900))
}
const has = (text) => document.body.textContent.includes(text)
const button = (text) =>
  [...document.querySelectorAll('button')].find((el) =>
    el.textContent.trim().includes(text),
  )
async function click(text) {
  await until(() => button(text), `Missing button "${text}"`)
  button(text).click()
  await wait()
}
function fill(selector, value) {
  const el = document.querySelector(selector)
  assert.ok(el, selector)
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(el),
    'value',
  ).set
  setter.call(el, value)
  el.dispatchEvent(
    new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', {
      bubbles: true,
    }),
  )
}
await until(() => has('What happens next?'), 'Initial React mount')
await click('Edit input')
fill('#input-json', '{"kind":"binary","values":[1,2,4,9,12],"target":9}')
await click('Apply input')
await until(
  () => document.querySelector('.array-caption strong')?.textContent === '9',
  'Input edit',
)
await click('Load guided example')
assert.equal(document.querySelector('#answer').value, '3')
await click('Run prediction')
await until(() => has('supported by local ML'), 'Hybrid diagnosis')
await click('Generate counterexample')
await until(() => has('Repeated state detected'), 'Production worker result')
document.querySelector('[aria-label="Next comparison checkpoint"]').click()
await until(() => has('probe 1 · 2/4'), 'Comparison replay')
await click('Ask a distinguishing question')
await until(() => has('Adaptive question'), 'Adaptive selection')
await click('Arena')
await click('Try a transfer check')
await until(() => has('Transfer check'), 'Transfer exercise')
const field = document.querySelector('label[for=answer]').textContent
const bounds = [...document.querySelectorAll('.state-grid dd')].map((el) =>
  Number(el.textContent),
)
const target = Number(
  document.querySelector('.array-caption strong').textContent,
)
const probe = Number(document.querySelector('.cell.active strong').textContent)
const expected = field.includes('left')
  ? probe < target
    ? bounds[1] + 1
    : bounds[0]
  : field.includes('right')
    ? probe > target
      ? bounds[1] - 1
      : bounds[2]
    : bounds[1]
fill('#answer', String(expected))
await click('Run prediction')
await until(() => has('Prediction matched'), 'Transfer evaluation')
await click('Next prediction')
await until(() => has('What happens next?'), 'Continue predicting')
assert.equal(document.querySelector('#answer').value, '')
assert.equal(document.querySelector('#reason').value, '')
await click('Learning map')
await until(() => has('Boundary reasoning · transfer'), 'Learning evidence')
assert.equal(
  JSON.parse(window.localStorage.getItem('tracegap-learning-v1')).at(-1).mode,
  'transfer',
)
await click('Reset progress')
await click('Delete progress')
assert.equal(window.localStorage.getItem('tracegap-learning-v1'), null)
await click('Laboratory')
await click('Load guided example')
await click('Run prediction')
await until(() => has('supported by local ML'), 'Restore binary diagnosis')
await click('Arena')
fill('#model-select', 'right-mid')
await click('Generate counterexample')
await until(() => has('Repeated state detected'), 'Right-boundary witness')
await click('Ask a distinguishing question')
await until(() => has('Adaptive question'), 'Selected Arena hypothesis')
assert.equal(
  document.querySelector('label[for=answer]').textContent,
  'next right boundary',
)
fill('#answer', document.querySelectorAll('.state-grid dd')[1].textContent)
await click('Run prediction')
await until(
  () => has('This response fits Midpoint retained on the right'),
  'Adaptive result',
)
await click('Arena')
assert.equal(document.querySelector('#model-select').value, 'right-mid')
assert.ok(has('Repeated state detected'))
fill('#model-select', 'unsorted')
await click('Generate counterexample')
await until(() => has('Precondition rejected'), 'Unsorted-input witness')
assert.ok(has('Ordinary binary-search predictions use sorted inputs.'))
assert.equal(button('Try a transfer check'), undefined)
await click('Jump to divergence')
assert.ok(has('Initial state'))
for (const [lab, title] of [
  ['Breadth-first search', 'Stack used in place of queue'],
  ['Sliding window', 'Outgoing element left in the sum'],
]) {
  await click('Laboratory')
  await click(lab)
  await click('Load guided example')
  await click('Run prediction')
  await until(() => has(title), lab + ' diagnosis')
  await click('Generate counterexample')
  await until(() => has(' candidates · '), lab + ' worker result')
}
assert.deepEqual(faults, [])
console.log(
  'Production DOM checks passed for three guided labs, input editing, real classifier inference, bundled worker logic, replay, transfer, and progress reset.',
)
window.close()
