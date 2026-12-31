import { describe, expect, it } from 'vitest'
import { createGame } from '../../engine/board'
import { applyMove, isLegal } from '../../engine/game'
import { position } from '../../engine/testing'
import { improvise } from './improvise'
import { search } from './search'

const limits = { maxDepth: 3 }
const always = () => 0
const never = () => 0.99

describe('improvise', () => {
  it('usually plays the best move', () => {
    const state = createGame()
    expect(improvise(state, limits, never).move).toEqual(search(state, limits).move)
  })

  it('sometimes plays the second best move', () => {
    const state = createGame()
    const best = search(state, limits)
    const other = improvise(state, limits, always)
    expect(other.move).not.toEqual(best.move)
    expect(other.move).toEqual(search(state, { ...limits, exclude: best.move }).move)
    expect(isLegal(state, other.move)).toBe(true)
  })

  it('never passes up a win', () => {
    const state = position({ pawns: [{ row: 1, col: 0 }, { row: 7, col: 8 }] })
    expect(improvise(state, limits, always).move).toEqual({ type: 'pawn', to: { row: 0, col: 0 } })
  })

  it('keeps the best move when the others are much worse', () => {
    // Only a wall that takes away the winning step stops the opponent.
    const state = position({ pawns: [{ row: 5, col: 0 }, { row: 7, col: 4 }] })
    const next = applyMove(state, improvise(state, limits, always).move)
    expect(isLegal(next, { type: 'pawn', to: { row: 8, col: 4 } })).toBe(false)
  })
})
