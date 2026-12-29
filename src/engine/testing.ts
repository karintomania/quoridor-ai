import { createGame } from './board'
import type { Cell, GameState } from './types'

/** Test helper: the opening position with some fields replaced. */
export function position(overrides: Partial<GameState>): GameState {
  return { ...createGame(), ...overrides }
}

/** Test helper: cells as sorted "row,col" strings, so order does not matter. */
export function cells(list: readonly Cell[]): string[] {
  return list.map((c) => `${c.row},${c.col}`).sort()
}
