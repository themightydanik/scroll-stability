import type { Direction } from './diagnostics'

type FingerDirection = Exclude<Direction, 'still'>

export const touchDeadband = 8

// Keep only the current gesture's anchor and the latest significant finger direction.
export function createTouchDirection(deadband = touchDeadband) {
  let anchor: number | undefined
  let previous: FingerDirection | undefined

  return {
    start(y: number) { anchor = y },
    move(y: number) {
      if (anchor === undefined || Math.abs(y - anchor) < deadband) return
      const direction = y > anchor ? 'down' : 'up'
      anchor = y
      const reversal = previous !== undefined && direction !== previous
      previous = direction
      return reversal ? direction : undefined
    },
    end() { anchor = undefined },
    reset() {
      anchor = undefined
      previous = undefined
    },
  }
}
