import { describe, expect, it } from 'vitest'
import { createGame } from './board'
import { applyMove, isLegal, legalMoves } from './game'
import { position } from './testing'
import type { Move } from './types'

const pawn = (row: number, col: number): Move => ({ type: 'pawn', to: { row, col } })
const wall = (row: number, col: number, orientation: 'h' | 'v'): Move => ({
  type: 'wall',
  wall: { row, col, orientation },
})

describe('legalMoves', () => {
  it('lists pawn moves and then walls', () => {
    const moves = legalMoves(createGame())
    expect(moves.filter((m) => m.type === 'pawn')).toHaveLength(3)
    expect(moves.filter((m) => m.type === 'wall')).toHaveLength(128)
    expect(moves[0].type).toBe('pawn')
  })

  it('is empty once the game is won', () => {
    expect(legalMoves(position({ winner: 0 }))).toEqual([])
  })
})

describe('applyMove', () => {
  it('moves the pawn and passes the turn', () => {
    const next = applyMove(createGame(), pawn(7, 4))
    expect(next.pawns[0]).toEqual({ row: 7, col: 4 })
    expect(next.turn).toBe(1)
  })

  it('places a wall and uses up one of the mover’s walls', () => {
    const next = applyMove(createGame(), wall(4, 4, 'h'))
    expect(next.walls).toEqual([{ row: 4, col: 4, orientation: 'h' }])
    expect(next.wallsLeft).toEqual([9, 10])
    expect(next.turn).toBe(1)
  })

  it('leaves the previous state untouched', () => {
    const state = createGame()
    applyMove(state, pawn(7, 4))
    applyMove(state, wall(4, 4, 'h'))
    expect(state).toEqual(createGame())
  })

  it('rejects illegal moves', () => {
    expect(() => applyMove(createGame(), pawn(6, 4))).toThrow('Illegal move')
    const state = applyMove(createGame(), wall(4, 4, 'h'))
    expect(() => applyMove(state, wall(4, 4, 'v'))).toThrow('Illegal move')
    expect(isLegal(state, wall(4, 4, 'v'))).toBe(false)
  })

  it('declares a winner on reaching the far row', () => {
    const state = position({ pawns: [{ row: 1, col: 0 }, { row: 5, col: 4 }] })
    const next = applyMove(state, pawn(0, 0))
    expect(next.winner).toBe(0)
    expect(() => applyMove(next, pawn(6, 4))).toThrow('Illegal move')
  })

  it('declares player 1 the winner on row 8', () => {
    const state = position({ pawns: [{ row: 4, col: 0 }, { row: 7, col: 4 }], turn: 1 })
    expect(applyMove(state, pawn(8, 4)).winner).toBe(1)
  })

  it('passes over a player who has no legal move at all', () => {
    // Real play cannot reach this: a player with a path to their goal always
    // has a pawn move. So the position seals player 1 into a single cell.
    const state = position({
      pawns: [{ row: 5, col: 4 }, { row: 0, col: 0 }],
      walls: [
        { row: 0, col: 0, orientation: 'h' },
        { row: 0, col: 0, orientation: 'v' },
      ],
      wallsLeft: [10, 0],
    })
    expect(applyMove(state, pawn(4, 4)).turn).toBe(0)
  })
})
