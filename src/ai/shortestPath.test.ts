import { describe, expect, it } from 'vitest'
import { createGame } from '../engine/board'
import { applyMove } from '../engine/game'
import { position } from '../engine/testing'
import type { GameState } from '../engine/types'
import { agents } from './registry'
import { shortestPath } from './shortestPath'

describe('shortestPath agent', () => {
  it('steps towards its goal', async () => {
    expect(await shortestPath.chooseMove(createGame())).toEqual({ type: 'pawn', to: { row: 7, col: 4 } })
  })

  it('takes the way around a wall', async () => {
    const state = position({
      pawns: [{ row: 8, col: 4 }, { row: 0, col: 4 }],
      walls: [{ row: 7, col: 4, orientation: 'h' }],
    })
    // Going left reaches the end of the wall one step sooner than going right.
    expect(await shortestPath.chooseMove(state)).toEqual({ type: 'pawn', to: { row: 8, col: 3 } })
  })

  it('takes a winning jump', async () => {
    const state = position({ pawns: [{ row: 2, col: 4 }, { row: 1, col: 4 }] })
    expect(await shortestPath.chooseMove(state)).toEqual({ type: 'pawn', to: { row: 0, col: 4 } })
  })

  it('places a wall only when the pawn cannot move', async () => {
    const state = position({
      pawns: [{ row: 0, col: 0 }, { row: 5, col: 4 }],
      walls: [
        { row: 0, col: 0, orientation: 'h' },
        { row: 0, col: 0, orientation: 'v' },
      ],
    })
    expect((await shortestPath.chooseMove(state)).type).toBe('wall')
  })

  it('plays a full game against itself to a win', async () => {
    let state: GameState = createGame()
    let moves = 0
    while (state.winner === null && moves < 200) {
      state = applyMove(state, await shortestPath.chooseMove(state))
      moves++
    }
    expect(state.winner).not.toBeNull()
    expect(state.walls).toEqual([])
  })

  it('is in the registry under a unique id', () => {
    expect(agents).toContain(shortestPath)
    expect(new Set(agents.map((a) => a.id)).size).toBe(agents.length)
  })
})
