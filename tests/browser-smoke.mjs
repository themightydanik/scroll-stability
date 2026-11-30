// Start Chromium with --remote-debugging-port=9333 and serve the production build.
// Usage: node tests/browser-smoke.mjs http://127.0.0.1:4173 [screenshot-directory]
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const base = process.argv[2]
assert(base, 'Pass the base URL for the harness')
const screenshots = process.argv[3]
const downloads = await mkdtemp(join(tmpdir(), 'scroll-downloads-'))
const target = await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' }).then(r => r.json())
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})
const requests = new Map()
const errors = []
let nextId = 0
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data)
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails)
  if (!requests.has(message.id)) return
  const { resolve, reject } = requests.get(message.id)
  requests.delete(message.id)
  if (message.error) reject(new Error(message.error.message))
  else resolve(message.result)
})
function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId
    requests.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const { result, exceptionDetails } = await command('Runtime.evaluate', { expression, returnByValue: true })
  assert(!exceptionDetails, JSON.stringify(exceptionDetails))
  return result.value
}
async function until(check) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await check()) return
    await delay(50)
  }
  throw new Error('Timed out waiting for browser state')
}
async function open(scenario, mode) {
  const url = new URL(base)
  url.search = new URLSearchParams({ scenario, mode })
  assert(!(await command('Page.navigate', { url: url.href })).errorText)
  await until(() => evaluate(`location.href === ${JSON.stringify(url.href)} &&
    document.querySelector('[name=scenario]')?.value === '${scenario}' &&
    document.querySelector('[name=mode]')?.value === '${mode}' &&
    document.querySelector('#scene')?.childElementCount > 0`))
}
async function viewport(width, height, mobile = false) {
  await command('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: mobile ? 2 : 1 })
  await command('Emulation.setTouchEmulationEnabled', { enabled: mobile })
}
async function shot(name) {
  if (!screenshots) return
  const { data } = await command('Page.captureScreenshot', { format: 'png' })
  await writeFile(join(screenshots, name + '.png'), Buffer.from(data, 'base64'))
}

try {
  if (screenshots) await mkdir(screenshots, { recursive: true })
  await command('Runtime.enable')
  await command('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
  await viewport(1366, 950)
  const scenes = {
    baseline: '.plain-block', 'sticky-story': '.story-panel', 'fixed-overlays': '.fixed-header',
    parallax: '.particles', 'dynamic-gallery': '.gallery-card',
  }
  for (const [scenario, selector] of Object.entries(scenes)) {
    for (const mode of ['control', 'mitigation', 'effects-disabled']) {
      await open(scenario, mode)
      assert(await evaluate(`!!document.querySelector('${selector}') && document.documentElement.scrollHeight > innerHeight * 3`), scenario + '/' + mode)
    }
  }
  for (const mode of ['control', 'mitigation', 'effects-disabled']) {
    await viewport(900, 800)
    await open('sticky-story', mode)
    const height = () => evaluate("document.querySelector('.story-panel').offsetHeight")
    const start = await height()
    await viewport(900, 700)
    await delay(120)
    assert.equal(await height(), mode === 'mitigation' ? start : 560)
    await viewport(950, 700)
    await until(async () => await height() === 560)
    const transform = await evaluate("document.querySelector('.story-copy').style.transform")
    assert.equal(!!transform, mode !== 'effects-disabled')
  }
  await viewport(1366, 950)
  await open('sticky-story', 'mitigation')
  await shot('desktop')
  await viewport(390, 844, true)
  await open('dynamic-gallery', 'control')
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 390)
  await shot('mobile')
  await evaluate("document.querySelector('#record').click(); scrollTo(0, 2400)")
  await until(() => evaluate("document.querySelector('#position').textContent === '2400 px'"))
  await evaluate('scrollTo(0, 500)')
  await until(() => evaluate("Number(document.querySelector('#reversals').textContent) > 0"))
  await evaluate(`{
    const filter = document.querySelector('.gallery-filter select')
    filter.value = 'Coast'
    filter.dispatchEvent(new Event('change'))
    document.querySelector('#scene button').click()
    document.querySelector('#record').click()
  }`)
  assert.equal(await evaluate("document.querySelectorAll('.gallery-card').length"), 20)
  await evaluate("scrollTo(0, 0); document.querySelector('#results').click()")
  assert.equal(await evaluate("document.querySelectorAll('#charts canvas').length"), 3)
  await shot('mobile-charts')
  await evaluate("document.querySelector('#dashboard').close(); document.querySelector('#json').click()")
  await until(async () => (await readdir(downloads)).some(file => file.endsWith('.json')))
  await evaluate("document.querySelector('#csv').click()")
  await until(async () => (await readdir(downloads)).some(file => file.endsWith('.csv')))
  const files = await readdir(downloads)
  const json = JSON.parse(await readFile(join(downloads, files.find(file => file.endsWith('.json'))), 'utf8'))
  assert.equal(json.scenario, 'dynamic-gallery')
  assert(json.summary.reversals > 0)
  assert(json.events.some(event => event.kind === 'gallery-load'))
  assert(json.events.some(event => event.kind === 'gallery-filter'))
  const csv = await readFile(join(downloads, files.find(file => file.endsWith('.csv'))), 'utf8')
  assert(csv.includes(json.sessionId) && csv.includes('"sample"') && csv.includes('"gallery-load"'))
  await evaluate("document.querySelector('#clear').click()")
  assert(await evaluate("document.querySelector('#results').disabled && document.querySelector('#status').textContent === 'Idle'"))
  assert.deepEqual(errors, [])
  console.log('Chromium smoke passed: 15 configurations, mitigation resize, mobile layout, recording, charts, JSON, CSV and clear')
} finally {
  socket.close()
  await fetch('http://127.0.0.1:9333/json/close/' + target.id).catch(() => {})
  await rm(downloads, { recursive: true, force: true })
}
