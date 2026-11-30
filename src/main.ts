import './style.css'
import { configuration, modes, scenarios } from './config'
import { createRecorder, defaults, readGeometry, type Sample, type Session } from './diagnostics'
import { mounts } from './scenes'
import { record } from './recording'
import { download } from './export'
import { showCharts } from './charts'

const select = <T extends HTMLElement>(id: string) => document.querySelector<T>('#' + id)!
const { scenario, mode } = configuration(location.search)
const config = select<HTMLFormElement>('configuration')
const metadata = select<HTMLFormElement>('metadata')
const recordButton = select<HTMLButtonElement>('record')
const clear = select<HTMLButtonElement>('clear')
const results = select<HTMLButtonElement>('results')
const json = select<HTMLButtonElement>('json')
const csv = select<HTMLButtonElement>('csv')
const dashboard = select<HTMLDialogElement>('dashboard')
const counters = ['elapsed', 'direction', 'position', 'viewport', 'visual', 'reversals', 'touch-reversals', 'anomalies']
const fields = Object.fromEntries(counters.map(id => [id, select(id)]))
let session: Session | undefined
let recording: ReturnType<typeof record> | undefined

function options(name: string, labels: Record<string, string>, value: string) {
  const field = config.elements.namedItem(name) as HTMLSelectElement
  for (const [key, label] of Object.entries(labels)) field.add(new Option(label, key, false, key === value))
}
options('scenario', scenarios, scenario)
options('mode', modes, mode)
select('scene-title').textContent = scenarios[scenario]
mounts[scenario](select('scene'), mode, (kind, detail) => recording?.event(kind, detail))

function render() {
  const latest: Partial<Sample> & ReturnType<typeof readGeometry> = session?.samples.at(-1) ?? readGeometry(window)
  const summary = session?.summary
  const values = [
    `${((summary?.elapsedMs ?? 0) / 1000).toFixed(1)} s`, latest.direction ?? 'Still',
    `${Math.round(latest.scrollY)} px`, `${latest.innerWidth} × ${latest.innerHeight}`,
    latest.visualHeight === null ? 'Unavailable' : `${Math.round(latest.visualWidth!)} × ${Math.round(latest.visualHeight)}`,
    String(summary?.reversals ?? 0), String(summary?.touchReversals ?? 0), String(summary?.anomalies ?? 0),
  ]
  counters.forEach((id, index) => {
    if (fields[id].textContent !== values[index]) fields[id].textContent = values[index]
  })
}

function sync(active = !!recording) {
  for (const button of [clear, results, json, csv]) button.disabled = !session || active
  for (const field of [...config.elements, ...metadata.elements]) {
    if (field instanceof HTMLElement) field.toggleAttribute('disabled', active)
  }
  recordButton.textContent = active ? 'Stop recording' : 'Start recording'
  const status = select('status')
  status.textContent = active ? 'Recording' : session?.summary.capped ? 'Sample limit reached' : session ? 'Recorded' : 'Idle'
  status.classList.toggle('active', active)
  for (const id of ['diagnostics', 'settings']) {
    select(id).querySelector('summary')!.setAttribute('aria-disabled', String(active))
  }
  render()
}

for (const id of ['diagnostics', 'settings']) {
  select(id).querySelector('summary')!.addEventListener('click', event => {
    if (recording) event.preventDefault()
  })
}

recordButton.addEventListener('click', () => {
  if (recording) {
    recording.stop()
    return
  }
  select<HTMLDetailsElement>('settings').open = false
  if (!metadata.checkValidity()) {
    select<HTMLDetailsElement>('settings').open = true
    metadata.reportValidity()
    return
  }
  const data = new FormData(metadata)
  const field = (key: string) => String(data.get(key) ?? '').trim()
  const url = new URL(location.pathname, location.origin)
  url.search = new URLSearchParams({ scenario, mode }).toString()
  const thresholds = { ...defaults }
  for (const key of Object.keys(thresholds) as Array<keyof typeof defaults>) thresholds[key] = Number(field(key))
  const recorder = createRecorder({
    scenario, mode,
    environment: {
      device: field('device'), iosVersion: field('iosVersion'), browser: field('browser'),
      browserVersion: field('browserVersion'), engine: field('engine'),
      orientation: matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape', url: url.href,
    },
  }, thresholds)
  session = recorder.session
  sync(true)
  recording = record(recorder, select('scene'), select('controls'), finished => {
    if (finished) {
      recording = undefined
      sync()
    } else if (select<HTMLDetailsElement>('diagnostics').open) render()
  })
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') recording?.stop()
})
for (const format of ['json', 'csv'] as const) {
  select(format).addEventListener('click', () => {
    if (session) download(session, format)
  })
}
clear.addEventListener('click', () => {
  session = undefined
  select('charts').replaceChildren()
  sync()
})
results.addEventListener('click', () => {
  if (!session) return
  showCharts(select('charts'), session)
  dashboard.showModal()
})
select<HTMLDetailsElement>('diagnostics').addEventListener('toggle', render)
sync()
