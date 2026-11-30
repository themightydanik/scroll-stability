import type { Mode, Scenario } from './config'

export const defaults = { minDelta: 0.5, largeDelta: 100, longFrame: 50, geometryDelta: 1 }
export const limits = { samples: 72_000, events: 144_000 }

export interface Geometry {
  scrollY: number
  innerWidth: number
  innerHeight: number
  clientHeight: number
  scrollHeight: number
  visualWidth: number | null
  visualHeight: number | null
  visualOffsetTop: number | null
  visualPageTop: number | null
  visualScale: number | null
}

export type Direction = 'up' | 'down' | 'still'
export interface Sample extends Geometry {
  t: number
  delta: number
  direction: Direction
  frameMs: number | null
}

const signals = ['large-scroll-delta', 'long-frame', 'document-height', 'viewport-change'] as const
type Signal = typeof signals[number]
type EventKind = Signal | 'reversal' | 'scroll' | 'resize' | 'visual-scroll' | 'visual-resize' |
  'touch-reversal' | 'visual-offset-top' | 'visual-page-top' | 'controls-height' |
  'visibility' | 'gallery-filter' | 'gallery-load' | 'orientation'
export interface RecordEvent { t: number; kind: EventKind; detail?: string | number }
export interface Environment {
  device: string
  iosVersion: string
  browser: string
  browserVersion: string
  engine: string
  orientation: string
  url: string
}

export interface Session {
  schemaVersion: 1
  sessionId: string
  scenario: Scenario
  mode: Mode
  environment: Environment
  startedAt: string
  thresholds: typeof defaults
  samples: Sample[]
  events: RecordEvent[]
  summary: { elapsedMs: number; reversals: number; touchReversals: number; anomalies: number; droppedEvents: number; capped: boolean }
}

export function viewportChange(before: Geometry, after: Geometry, threshold: number) {
  const width = Math.abs(before.innerWidth - after.innerWidth) >= threshold
  const layoutHeight = Math.abs(before.innerHeight - after.innerHeight) >= threshold ||
    Math.abs(before.clientHeight - after.clientHeight) >= threshold
  const visual = (['visualWidth', 'visualHeight'] as const).some(key => {
    const a = before[key]
    const b = after[key]
    return a === null || b === null ? a !== b : Math.abs(a - b) >= threshold
  }) || Math.abs((before.visualScale ?? 1) - (after.visualScale ?? 1)) >= 0.01
  if (width) return 'layout-width'
  if (layoutHeight) return 'layout-height'
  if (visual) return 'visual-only'
  return null
}

export function createRecorder(
  metadata: Pick<Session, 'scenario' | 'mode' | 'environment'>,
  thresholds = defaults,
) {
  const session: Session = {
    schemaVersion: 1, sessionId: crypto.randomUUID?.() ?? Array.from(
      crypto.getRandomValues(new Uint32Array(4)), x => x.toString(16).padStart(8, '0'),
    ).join('-'),
    ...metadata, startedAt: new Date().toISOString(), thresholds: { ...thresholds },
    samples: [], events: [],
    summary: { elapsedMs: 0, reversals: 0, touchReversals: 0, anomalies: 0, droppedEvents: 0, capped: false },
  }
  let lastDirection: Direction = 'still'
  let viewportReference: Sample | undefined
  let documentHeight: number | undefined
  const visualReferences = new Map<'visualOffsetTop' | 'visualPageTop', number>()
  function event(t: number, kind: EventKind, detail?: string | number) {
    if (session.events.length < limits.events) session.events.push({ t, kind, detail })
    else session.summary.droppedEvents++
    if (kind === 'touch-reversal') session.summary.touchReversals++
    if (kind === 'reversal') session.summary.reversals++
    if ((signals as readonly string[]).includes(kind)) session.summary.anomalies++
  }
  function sample(t: number, geometry: Geometry, frameMs: number | null) {
    const prior = session.samples.at(-1)
    const delta = prior ? geometry.scrollY - prior.scrollY : 0
    const direction = Math.abs(delta) < thresholds.minDelta ? 'still' : delta > 0 ? 'down' : 'up'
    const current: Sample = { ...geometry, t, delta, direction, frameMs }
    if (session.samples.length >= limits.samples) return
    session.samples.push(current)
    session.summary.capped = session.samples.length === limits.samples
    session.summary.elapsedMs = t
    if (direction !== 'still') {
      if (lastDirection !== 'still' && lastDirection !== direction) event(t, 'reversal', direction)
      lastDirection = direction
    }
    if (Math.abs(delta) >= thresholds.largeDelta) event(t, 'large-scroll-delta', delta)
    if (frameMs !== null && frameMs >= thresholds.longFrame) event(t, 'long-frame', frameMs)
    if (viewportReference) {
      const change = viewportChange(viewportReference, current, thresholds.geometryDelta)
      if (change) {
        event(t, 'viewport-change', change)
        viewportReference = current
      }
    } else viewportReference = current
    for (const [key, kind] of [
      ['visualOffsetTop', 'visual-offset-top'], ['visualPageTop', 'visual-page-top'],
    ] as const) {
      const value = current[key]
      if (value === null) {
        visualReferences.delete(key)
        continue
      }
      const reference = visualReferences.get(key) ?? value
      const delta = value - reference
      if (!visualReferences.has(key)) visualReferences.set(key, value)
      if (Math.abs(delta) >= thresholds.geometryDelta) {
        event(t, kind, delta)
        visualReferences.set(key, value)
      }
    }
    documentHeight ??= current.scrollHeight
    const documentDelta = current.scrollHeight - documentHeight
    if (Math.abs(documentDelta) >= thresholds.geometryDelta) {
      event(t, 'document-height', documentDelta)
      documentHeight = current.scrollHeight
    }
  }
  return { session, event, sample }
}

export function readGeometry(win: Window): Geometry {
  const root = win.document.documentElement
  const viewport = win.visualViewport
  return {
    scrollY: win.scrollY, innerWidth: win.innerWidth, innerHeight: win.innerHeight,
    clientHeight: root.clientHeight, scrollHeight: root.scrollHeight,
    visualWidth: viewport?.width ?? null, visualHeight: viewport?.height ?? null,
    visualOffsetTop: viewport?.offsetTop ?? null, visualPageTop: viewport?.pageTop ?? null,
    visualScale: viewport?.scale ?? null,
  }
}
