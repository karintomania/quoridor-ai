import { describe, expect, it } from 'vitest'
import { createGame } from '../../engine/board'
import { applyMove, isLegal } from '../../engine/game'
import { position } from '../../engine/testing'
import type { GameState } from '../../engine/types'
import { shortestPath } from '../shortestPath'
import { MOVE_CODES, Position } from './position'
import { search, WIN } from './search'

/** Minimax without any pruning, to check the real search against. */
function plainMinimax(p: Position, depth: number, ply = 0): number {
  if (p.lost) return ply - WIN
  if (depth === 0) return p.evaluate()
  const moves = new Int16Array(MOVE_CODES)
  const count = p.wallMoves(moves, p.pawnMoves(moves))
  let best = -Infinity
  for (let i = 0; i < count; i++) {
    if (!p.make(moves[i])) continue
    best = Math.max(best, -plainMinimax(p, depth - 1, ply + 1))
    p.undo(moves[i])
  }
  return best
}

const midgame = position({
  pawns: [{ row: 5, col: 4 }, { row: 4, col: 4 }],
  walls: [
    { row: 3, col: 4, orientation: 'h' },
    { row: 5, col: 3, orientation: 'v' },
    { row: 2, col: 2, orientation: 'h' },
  ],
  wallsLeft: [8, 9],
  turn: 1,
})
const nearlyWon = position({ pawns: [{ row: 2, col: 1 }, { row: 6, col: 6 }], wallsLeft: [1, 1] })

describe('search', () => {
  it.each([
    ['the opening', createGame()],
    ['a midgame', midgame],
    ['an endgame', nearlyWon],
  ])('scores %s the same as minimax without pruning', (_, state) => {
    for (const maxDepth of [1, 2, 3]) {
      expect(search(state, { maxDepth }).score).toBe(plainMinimax(new Position(state), maxDepth))
    }
  })

  it('takes a win in one', () => {
    const state = position({ pawns: [{ row: 1, col: 0 }, { row: 7, col: 8 }] })
    const { move, score } = search(state, { maxDepth: 4 })
    expect(move).toEqual({ type: 'pawn', to: { row: 0, col: 0 } })
    expect(score).toBe(WIN - 1)
  })

  it('walls off an opponent who is about to win', () => {
    const state = position({ pawns: [{ row: 5, col: 0 }, { row: 7, col: 4 }] })
    const { move } = search(state, { maxDepth: 3 })
    expect(move.type).toBe('wall')
    // The opponent must no longer have a winning step.
    const next = applyMove(state, move)
    expect(isLegal(next, { type: 'pawn', to: { row: 8, col: 4 } })).toBe(false)
  })

  it('does not step back to where it has just been', () => {
    const start = createGame()
    const first = search(start, { maxDepth: 1 }).move
    // The same position again, as if it had been to that square twice and come back.
    const been = applyMove(start, first)
    const earlier: GameState = { ...start, pawns: been.pawns }
    const { move } = search(start, { maxDepth: 1, history: [earlier, earlier] })
    expect(move).not.toEqual(first)
  })

  it('finds a legal move even with no time at all', () => {
    const { move } = search(midgame, { timeMs: 0 })
    expect(isLegal(midgame, move)).toBe(true)
  })

  it('stops when its time is up', () => {
    const start = performance.now()
    search(createGame(), { timeMs: 100 })
    // Generous, for slow machines; without a limit it would run for ages.
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it.each([0, 1])('beats the shortest path agent as player %i', async (side) => {
    let state: GameState = createGame()
    for (let i = 0; state.winner === null && i < 200; i++) {
      const move = state.turn === side ? search(state, { maxDepth: 3 }).move : await shortestPath.chooseMove(state)
      state = applyMove(state, move)
    }
    expect(state.winner).toBe(side)
  })
})
