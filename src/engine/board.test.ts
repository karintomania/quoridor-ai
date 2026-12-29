import { describe, expect, it } from 'vitest'
import { createBlockedLookup, createGame, GOAL_ROW } from './board'

describe('createGame', () => {
  it('puts the pawns in the middle of opposite edges', () => {
    const game = createGame()
    expect(game.pawns).toEqual([{ row: 8, col: 4 }, { row: 0, col: 4 }])
    expect(GOAL_ROW).toEqual([0, 8])
  })

  it('gives both players 10 walls and lets player 0 start', () => {
    const game = createGame()
    expect(game.wallsLeft).toEqual([10, 10])
    expect(game.walls).toEqual([])
    expect(game.turn).toBe(0)
    expect(game.winner).toBeNull()
  })
})

describe('createBlockedLookup', () => {
  const at = (row: number, col: number) => ({ row, col })

  it('blocks both cells under a horizontal wall, in both directions', () => {
    const blocked = createBlockedLookup([{ row: 2, col: 3, orientation: 'h' }])
    for (const col of [3, 4]) {
      expect(blocked(at(2, col), at(3, col))).toBe(true)
      expect(blocked(at(3, col), at(2, col))).toBe(true)
    }
    expect(blocked(at(2, 5), at(3, 5))).toBe(false)
    expect(blocked(at(2, 3), at(2, 4))).toBe(false)
  })

  it('blocks both cells beside a vertical wall', () => {
    const blocked = createBlockedLookup([{ row: 2, col: 3, orientation: 'v' }])
    for (const row of [2, 3]) {
      expect(blocked(at(row, 3), at(row, 4))).toBe(true)
      expect(blocked(at(row, 4), at(row, 3))).toBe(true)
    }
    expect(blocked(at(4, 3), at(4, 4))).toBe(false)
    expect(blocked(at(2, 3), at(3, 3))).toBe(false)
  })
})
