import { createBlockedLookup, inBounds, other, sameCell } from './board'
import type { Cell, GameState } from './types'

export const DIRECTIONS: readonly Cell[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
]

export function step(cell: Cell, direction: Cell): Cell {
  return { row: cell.row + direction.row, col: cell.col + direction.col }
}

/** Cells the pawn of the player to move can reach this turn. */
export function pawnMoves(state: GameState): Cell[] {
  const blocked = createBlockedLookup(state.walls)
  const from = state.pawns[state.turn]
  const opponent = state.pawns[other(state.turn)]
  const open = (a: Cell, b: Cell) => inBounds(b) && !blocked(a, b)

  return DIRECTIONS.flatMap((direction) => {
    const next = step(from, direction)
    if (!open(from, next)) return []
    if (!sameCell(next, opponent)) return [next]

    const jump = step(next, direction)
    if (open(next, jump)) return [jump]

    return DIRECTIONS.filter((d) => isPerpendicular(d, direction))
      .map((d) => step(next, d))
      .filter((side) => open(next, side))
  })
}

function isPerpendicular(a: Cell, b: Cell): boolean {
  return a.row * b.row + a.col * b.col === 0
}
