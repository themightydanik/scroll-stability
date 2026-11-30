import { describe, expect, it } from 'vitest'
import { configuration, modes, scenarios } from '../src/config'
import { createRecorder, viewportChange, type Geometry } from '../src/diagnostics'
import { csv, json } from '../src/export'
import { mounts } from '../src/scenes'

const geometry: Geometry = {
  scrollY: 0, innerWidth: 390, innerHeight: 700, clientHeight: 700, scrollHeight: 4000,
  visualWidth: 390, visualHeight: 680, visualOffsetTop: 0, visualPageTop: 0, visualScale: 1,
}
const metadata = {
  scenario: 'sticky-story', mode: 'mitigation',
  environment: {
    device: 'iPhone, "test"', iosVersion: '18', browser: 'Telegram', browserVersion: '1',
    engine: '=test', orientation: 'portrait', url: 'https://example.test/?scenario=sticky-story&mode=mitigation',
  },
} as const

describe('configuration', () => {
  it('maps every shareable scenario and mode to an isolated mount', () => {
    expect(Object.keys(mounts)).toEqual(Object.keys(scenarios))
    for (const scenario of Object.keys(scenarios)) {
      for (const mode of Object.keys(modes)) {
        expect(configuration(`?scenario=${scenario}&mode=${mode}`)).toEqual({ scenario, mode })
      }
    }
  })

  it('rejects unknown and inherited keys', () => {
    expect(configuration('?scenario=toString&mode=broken')).toEqual({ scenario: 'baseline', mode: 'control' })
  })
})

describe('diagnostics', () => {
  it('records discrete events separately and detects reversal across a pause', () => {
    const recorder = createRecorder(metadata)
    recorder.event(2, 'scroll')
    recorder.sample(3, geometry, null)
    recorder.sample(19, { ...geometry, scrollY: 40 }, 16)
    recorder.sample(35, { ...geometry, scrollY: 40.1 }, 16)
    recorder.sample(51, { ...geometry, scrollY: 20 }, 16)
    expect(recorder.session.samples.map(s => s.direction)).toEqual(['still', 'down', 'still', 'up'])
    expect(recorder.session.events).toEqual([
      { t: 2, kind: 'scroll', detail: undefined }, { t: 51, kind: 'reversal', detail: 'up' },
    ])
  })

  it('uses configured thresholds for signed scroll deltas and frame gaps', () => {
    const recorder = createRecorder(metadata, { minDelta: 1, largeDelta: 50, longFrame: 40, geometryDelta: 2 })
    recorder.sample(0, { ...geometry, scrollY: 100 }, null)
    recorder.sample(41, { ...geometry, scrollY: 40 }, 41)
    expect(recorder.session.events.map(e => e.kind)).toEqual(['large-scroll-delta', 'long-frame'])
    expect(recorder.session.samples.at(-1)?.delta).toBe(-60)
  })

  it('distinguishes layout width, layout height and visual changes', () => {
    expect(viewportChange(geometry, { ...geometry, innerWidth: 700 }, 1)).toBe('layout-width')
    expect(viewportChange(geometry, { ...geometry, clientHeight: 699 }, 1)).toBe('layout-height')
    expect(viewportChange(geometry, { ...geometry, visualHeight: 660 }, 1)).toBe('visual-only')
    expect(viewportChange(geometry, { ...geometry, visualOffsetTop: 20, visualPageTop: 20 }, 1)).toBeNull()
  })

  it('tracks document changes independently of viewport changes', () => {
    const recorder = createRecorder(metadata, { minDelta: 1, largeDelta: 50, longFrame: 40, geometryDelta: 2 })
    recorder.sample(0, geometry, null)
    recorder.sample(16, { ...geometry, innerHeight: 702, scrollHeight: 4001 }, 16)
    recorder.sample(32, { ...geometry, innerHeight: 702, scrollHeight: 4002 }, 16)
    expect(recorder.session.events.map(e => e.kind)).toEqual(['viewport-change', 'document-height'])
  })
})

describe('exports', () => {
  it('preserves metadata, thresholds, samples and events in versioned JSON', () => {
    const recorder = createRecorder(metadata)
    recorder.event(1, 'visual-resize')
    recorder.sample(2, geometry, null)
    const result = JSON.parse(json(recorder.session))
    expect(result).toMatchObject({ ...metadata, schemaVersion: 1, events: [{ kind: 'visual-resize', t: 1 }] })
    expect(result.samples[0]).toMatchObject({ scrollY: 0, visualHeight: 680, t: 2 })
    expect(Date.parse(result.startedAt)).toBeGreaterThan(0)
    expect(result.sessionId).toBeTruthy()
  })

  it('escapes CSV cells and orders the three row types by time', () => {
    const recorder = createRecorder(metadata)
    recorder.event(40, 'resize')
    recorder.sample(20, geometry, null)
    const rows = csv(recorder.session).trimEnd().split('\r\n')
    expect(rows).toHaveLength(4)
    expect(rows[0]).toContain('"recordType","eventKind","eventDetail","t"')
    expect(rows[1]).toContain('"session"')
    expect(rows[2]).toContain('"sample","","","20"')
    expect(rows[3]).toContain('"event","resize","","40"')
    expect(rows[3]).toContain('"iPhone, ""test"""')
    expect(rows[3]).toContain('"\'=test"')
  })
})
