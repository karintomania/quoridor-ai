export interface Cell {
  row: number
  col: number
}

export type Orientation = 'h' | 'v'

/**
 * A wall sits on one of the 8x8 inner intersections. `row`/`col` name the cell
 * above and left of that intersection. 'h' separates rows `row` and `row + 1`,
 * 'v' separates columns `col` and `col + 1`; both span two cells.
 */
export interface Wall {
  row: number
  col: number
  orientation: Orientation
}

export type Player = 0 | 1

export type Move = { type: 'pawn'; to: Cell } | { type: 'wall'; wall: Wall }

export interface GameState {
  readonly pawns: readonly [Cell, Cell]
  readonly walls: readonly Wall[]
  readonly wallsLeft: readonly [number, number]
  readonly turn: Player
  readonly winner: Player | null
}
