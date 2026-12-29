import type { Cell, GameState, Player, Wall } from './types'

export const SIZE = 9
export const WALLS_PER_PLAYER = 10
/** The fewest walls a handicapped player can be given. */
export const MIN_WALLS = 3
export const GOAL_ROW: readonly [number, number] = [0, SIZE - 1]

export function createGame(
  wallsLeft: readonly [number, number] = [WALLS_PER_PLAYER, WALLS_PER_PLAYER],
): GameState {
  return {
    pawns: [{ row: SIZE - 1, col: 4 }, { row: 0, col: 4 }],
    walls: [],
    wallsLeft,
    turn: 0,
    winner: null,
  }
}

export function other(player: Player): Player {
  return player === 0 ? 1 : 0
}

export function inBounds({ row, col }: Cell): boolean {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col
}

/** Tells whether a wall lies between two orthogonally adjacent cells. */
export type BlockedLookup = (a: Cell, b: Cell) => boolean

export function createBlockedLookup(walls: readonly Wall[]): BlockedLookup {
  const edges = new Set<number>()
  const id = (row: number, col: number) => row * SIZE + col
  const edge = (a: number, b: number) => Math.min(a, b) * SIZE * SIZE + Math.max(a, b)

  for (const { row, col, orientation } of walls) {
    for (const i of [0, 1]) {
      edges.add(
        orientation === 'h'
          ? edge(id(row, col + i), id(row + 1, col + i))
          : edge(id(row + i, col), id(row + i, col + 1)),
      )
    }
  }
  return (a, b) => edges.has(edge(id(a.row, a.col), id(b.row, b.col)))
}
