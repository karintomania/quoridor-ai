import { createBlockedLookup, inBounds, SIZE } from './board'
import { DIRECTIONS, step } from './pawn'
import type { Cell, Wall } from './types'

/**
 * One shortest route from `from` to any cell of `goalRow` (breadth-first
 * search), both ends included, ignoring pawns. Null if walls leave no way
 * through. Of equally short routes, DIRECTIONS order decides.
 */
export function shortestPathToGoal(walls: readonly Wall[], from: Cell, goalRow: number): Cell[] | null {
  const blocked = createBlockedLookup(walls)
  const key = (cell: Cell) => cell.row * SIZE + cell.col
  /** The cell each reached cell was first reached from. */
  const previous = new Map<number, Cell | null>([[key(from), null]])
  const queue: Cell[] = [from]

  for (const cell of queue) {
    if (cell.row === goalRow) {
      const path: Cell[] = []
      for (let at: Cell | null = cell; at; at = previous.get(key(at))!) path.unshift(at)
      return path
    }
    for (const direction of DIRECTIONS) {
      const to = step(cell, direction)
      if (!inBounds(to) || previous.has(key(to)) || blocked(cell, to)) continue
      previous.set(key(to), cell)
      queue.push(to)
    }
  }
  return null
}

/** Steps along the shortest route to `goalRow`; Infinity if there is none. */
export function distanceToGoal(walls: readonly Wall[], from: Cell, goalRow: number): number {
  const path = shortestPathToGoal(walls, from, goalRow)
  return path ? path.length - 1 : Infinity
}
