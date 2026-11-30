import { createRecorder, readGeometry } from './diagnostics'

type Recorder = ReturnType<typeof createRecorder>

export function record(recorder: Recorder, update: (finished: boolean) => void) {
  const start = performance.now()
  const now = () => performance.now() - start
  let previousFrame: number | null = null
  let lastUpdate = 0
  let frame = 0
  let running = true
  const listeners = new AbortController()

  function listen(target: EventTarget | null, name: string, kind: Parameters<Recorder['event']>[1]) {
    target?.addEventListener(name, () => recorder.event(now(), kind), {
      passive: true, signal: listeners.signal,
    })
  }
  listen(window, 'scroll', 'scroll')
  listen(window, 'resize', 'resize')
  listen(window.visualViewport, 'scroll', 'visual-scroll')
  listen(window.visualViewport, 'resize', 'visual-resize')
  function orientation() {
    return matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape'
  }
  matchMedia('(orientation: portrait)').addEventListener('change', () => {
    recorder.event(now(), 'orientation', orientation())
  }, { signal: listeners.signal })
  document.addEventListener('visibilitychange', () => {
    recorder.event(now(), 'visibility', document.visibilityState)
    previousFrame = null
  }, { signal: listeners.signal })

  function stop() {
    if (!running) return
    running = false
    cancelAnimationFrame(frame)
    listeners.abort()
    recorder.session.summary.elapsedMs = now()
    update(true)
  }
  function tick() {
    const time = now()
    recorder.sample(time, readGeometry(window), previousFrame === null ? null : time - previousFrame)
    previousFrame = time
    if (recorder.session.summary.capped) {
      stop()
      return
    }
    if (time - lastUpdate >= 250) {
      update(false)
      lastUpdate = time
    }
    frame = requestAnimationFrame(tick)
  }
  recorder.event(0, 'visibility', document.visibilityState)
  recorder.sample(0, readGeometry(window), null)
  frame = requestAnimationFrame(tick)
  return { stop, event: (kind: 'gallery-filter' | 'gallery-load', detail: string) => recorder.event(now(), kind, detail) }
}
