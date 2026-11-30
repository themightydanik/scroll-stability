import type { Session } from './diagnostics'
import { modes, scenarios } from './config'

export function showCharts(root: HTMLElement, session: Session) {
  root.replaceChildren()
  const description = document.createElement('p')
  const { environment, summary } = session
  description.textContent = [
    scenarios[session.scenario], modes[session.mode], session.startedAt, environment.device,
    environment.iosVersion && `iOS ${environment.iosVersion}`, environment.browser,
    environment.browserVersion, environment.engine, environment.orientation,
  ].filter(Boolean).join(' · ')
  const stats = document.createElement('p')
  stats.textContent = `${session.samples.length} samples · ${summary.reversals} scroll Y reversals · ${summary.touchReversals} finger reversals · ${summary.anomalies} signals`
  const legend = document.createElement('p')
  legend.textContent = 'Blue marks scroll Y reversals. Purple marks finger reversals. Orange marks anomaly signals. Green marks changes in the plotted visual viewport offset. Viewport values use CSS pixels.'
  root.append(description, stats, legend)
  for (const [key, title] of [
    ['scrollY', 'Scroll position'], ['innerHeight', 'Window height'], ['visualHeight', 'Visual viewport height'], ['visualOffsetTop', 'Visual viewport offsetTop'],
    ['visualPageTop', 'Visual viewport pageTop'],
  ] as const) {
    const figure = document.createElement('figure')
    const caption = document.createElement('figcaption')
    const points = session.samples.flatMap(s => {
      const value = s[key]
      return value === null ? [] : [{ t: s.t, value }]
    })
    figure.append(caption)
    root.append(figure)
    if (!points.length) {
      caption.textContent = title + ' · unavailable'
      continue
    }
    const min = Math.min(...points.map(p => p.value))
    const max = Math.max(...points.map(p => p.value))
    const duration = Math.max(1, summary.elapsedMs)
    caption.textContent = `${title} · ${min.toFixed(1)} to ${max.toFixed(1)} px · 0 to ${(duration / 1000).toFixed(1)} s`
    const canvas = document.createElement('canvas')
    canvas.width = 1800
    canvas.height = 420
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', caption.textContent)
    figure.append(canvas)
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    const x = (t: number) => 16 + t / duration * (canvas.width - 32)
    const y = (v: number) => 20 + (1 - (v - min) / Math.max(1, max - min)) * (canvas.height - 40)
    for (const event of session.events) {
      const offset = (key === 'visualOffsetTop' && event.kind === 'visual-offset-top') ||
        (key === 'visualPageTop' && event.kind === 'visual-page-top')
      const lane = event.kind === 'reversal' ? 0 : event.kind === 'touch-reversal' ? 12 :
        offset ? canvas.height - 22 :
        ['large-scroll-delta', 'long-frame', 'document-height', 'viewport-change'].includes(event.kind) ?
          canvas.height - 10 : null
      if (lane === null) continue
      ctx.fillStyle = lane === 0 ? '#257ba6' : lane === 12 ? '#86449a' : offset ? '#26805c' : '#b05324'
      ctx.fillRect(x(event.t), lane, 6, 10)
    }
    ctx.strokeStyle = '#285c4c'
    ctx.lineWidth = 4
    ctx.beginPath()
    let started = false
    for (const sample of session.samples) {
      const value = sample[key]
      if (value === null) {
        started = false
        continue
      }
      if (started) ctx.lineTo(x(sample.t), y(value))
      else ctx.moveTo(x(sample.t), y(value))
      started = true
    }
    ctx.stroke()
  }
}
