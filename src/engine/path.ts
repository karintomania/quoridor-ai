import { createBlockedLookup, inBounds, SIZE } from './board'
import { DIRECTIONS, step } from './pawn'
import type { Cell, Wall } from './types'

/**
 * Steps from `from` to any cell of `goalRow` (breadth-first search), ignoring
 * pawns. Infinity if walls leave no way through.
 */
export function distanceToGoal(walls: readonly Wall[], from: Cell, goalRow: number): number {
  const blocked = createBlockedLookup(walls)
  const seen = new Set<number>([from.row * SIZE + from.col])
  let frontier: Cell[] = [from]

  for (let distance = 0; frontier.length > 0; distance++) {
    if (frontier.some((cell) => cell.row === goalRow)) return distance

    const next: Cell[] = []
    for (const cell of frontier) {
      for (const direction of DIRECTIONS) {
        const to = step(cell, direction)
        const key = to.row * SIZE + to.col
        if (!inBounds(to) || seen.has(key) || blocked(cell, to)) continue
        seen.add(key)
        next.push(to)
      }
    }
    frontier = next
  }
  return Infinity
}
