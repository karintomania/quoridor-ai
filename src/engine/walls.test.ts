import { describe, expect, it } from 'vitest'
import { createGame } from './board'
import { position } from './testing'
import { isWallLegal, overlaps, wallMoves } from './walls'
import type { Wall } from './types'

const wall = (row: number, col: number, orientation: 'h' | 'v'): Wall => ({ row, col, orientation })

describe('overlaps', () => {
  const placed = [wall(3, 3, 'h'), wall(5, 5, 'v')]

  it.each([
    ['the same slot', wall(3, 3, 'h')],
    ['half of a horizontal wall, to the left', wall(3, 2, 'h')],
    ['half of a horizontal wall, to the right', wall(3, 4, 'h')],
    ['crossing a horizontal wall', wall(3, 3, 'v')],
    ['half of a vertical wall, above', wall(4, 5, 'v')],
    ['half of a vertical wall, below', wall(6, 5, 'v')],
    ['crossing a vertical wall', wall(5, 5, 'h')],
  ])('rejects %s', (_, candidate) => {
    expect(overlaps(placed, candidate)).toBe(true)
  })

  it.each([
    ['end to end horizontally', wall(3, 5, 'h')],
    ['end to end vertically', wall(7, 5, 'v')],
    ['parallel on the next row', wall(4, 3, 'h')],
    ['touching as a T', wall(3, 4, 'v')],
  ])('allows %s', (_, candidate) => {
    expect(overlaps(placed, candidate)).toBe(false)
  })
})

describe('isWallLegal', () => {
  it('accepts a wall in open space', () => {
    expect(isWallLegal(createGame(), wall(4, 4, 'h'))).toBe(true)
  })

  it('rejects a wall outside the 8x8 slots', () => {
    for (const candidate of [wall(-1, 0, 'h'), wall(0, 8, 'h'), wall(8, 0, 'v'), wall(0, -1, 'v')]) {
      expect(isWallLegal(createGame(), candidate)).toBe(false)
    }
  })

  it('rejects any wall once the player has none left', () => {
    expect(isWallLegal(position({ wallsLeft: [0, 10] }), wall(4, 4, 'h'))).toBe(false)
  })

  it('rejects a wall that would cut the mover off from the goal', () => {
    const state = position({
      pawns: [{ row: 8, col: 0 }, { row: 0, col: 4 }],
      walls: [wall(7, 0, 'h')],
    })
    expect(isWallLegal(state, wall(7, 1, 'v'))).toBe(false)
  })

  it('rejects a wall that would cut the opponent off from the goal', () => {
    const state = position({
      pawns: [{ row: 8, col: 4 }, { row: 0, col: 0 }],
      walls: [wall(0, 0, 'h')],
    })
    expect(isWallLegal(state, wall(0, 1, 'v'))).toBe(false)
  })
})

describe('wallMoves', () => {
  it('offers all 128 slots on an empty board', () => {
    expect(wallMoves(createGame())).toHaveLength(128)
  })

  it('drops the slots a placed wall takes up', () => {
    // Itself, the two overlapping neighbours and the crossing wall.
    expect(wallMoves(position({ walls: [wall(3, 3, 'h')] }))).toHaveLength(124)
  })
})
