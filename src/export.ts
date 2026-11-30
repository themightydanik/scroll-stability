import type { Session } from './diagnostics'

export const json = (session: Session) => JSON.stringify(session, null, 2)

export function csv(session: Session) {
  // Fixed schema applies even to empty sessions. Shared metadata is repeated per row.
  const metadata = {
    schemaVersion: session.schemaVersion, sessionId: session.sessionId,
    scenario: session.scenario, mode: session.mode, startedAt: session.startedAt,
    ...session.environment, ...session.thresholds, ...session.summary,
  }
  const fields = ['t', 'delta', 'direction', 'frameMs', 'scrollY', 'innerWidth', 'innerHeight',
    'clientHeight', 'scrollHeight', 'visualWidth', 'visualHeight', 'visualOffsetTop',
    'visualPageTop', 'visualScale'] as const
  function row(values: unknown[]) {
    return values.map(value => {
      // Neutralize spreadsheet formulas in free-text metadata and event details.
      const safe = typeof value === 'string' && /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value
      return '"' + String(safe ?? '').replaceAll('"', '""') + '"'
    }).join(',')
  }
  const shared = Object.values(metadata)
  const header = row([...Object.keys(metadata), 'recordType', 'eventKind', 'eventDetail', ...fields])
  const records = [
    { t: 0, values: [...shared, 'session', '', '', 0, ...fields.slice(1).map(() => '')] },
    ...session.samples.map(s => ({ t: s.t, values: [...shared, 'sample', '', '', ...fields.map(key => s[key])] })),
    ...session.events.map(e => ({ t: e.t, values: [...shared, 'event', e.kind, e.detail, e.t, ...fields.slice(1).map(() => '')] })),
  ].sort((a, b) => a.t - b.t)
  return [header, ...records.map(record => row(record.values)), ''].join('\r\n')
}

export function download(session: Session, format: 'json' | 'csv') {
  const content = format === 'json' ? json(session) : csv(session)
  const url = URL.createObjectURL(new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `scrollstability-${session.sessionId}.${format}`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
