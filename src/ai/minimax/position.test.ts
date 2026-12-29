import { describe, expect, it } from 'vitest'
import { createGame, GOAL_ROW } from '../../engine/board'
import { applyMove, isLegal, legalMoves } from '../../engine/game'
import { distanceToGoal } from '../../engine/path'
import type { GameState, Move } from '../../engine/types'
import { decodeMove, encodeMove, isWall, MOVE_CODES, Position } from './position'

/** Positions from random games, together with the moves that led there. */
function randomGames(games: number): { state: GameState; played: Move[] }[] {
  let seed = 1
  const random = (n: number) => {
    seed = (seed * 48271) % 2147483647
    return seed % n
  }
  const samples: { state: GameState; played: Move[] }[] = []
  for (let game = 0; game < games; game++) {
    let state = createGame()
    const played: Move[] = []
    while (state.winner === null && played.length < 40) {
      samples.push({ state, played: [...played] })
      const all = legalMoves(state)
      const walls = all.filter((m) => m.type === 'wall')
      const pool = walls.length > 0 && random(2) === 0 ? walls : all.filter((m) => m.type === 'pawn')
      const move = pool[random(pool.length)]
      state = applyMove(state, move)
      played.push(move)
    }
  }
  return samples
}

const samples = randomGames(8)

function candidates(position: Position): number[] {
  const out = new Int16Array(MOVE_CODES)
  return [...out.subarray(0, position.wallMoves(out, position.pawnMoves(out)))]
}
const board = (p: Position) => [p.turn, p.hashA, p.hashB, p.distance(0), p.distance(1), candidates(p)]
// The evaluation also depends on where the pawns were when the Position was built.
const snapshot = (p: Position) => [...board(p), p.evaluate()]

describe('Position', () => {
  it('encodes every move reversibly', () => {
    for (let code = 0; code < MOVE_CODES; code++) expect(encodeMove(decodeMove(code))).toBe(code)
  })

  it('agrees with the engine on pawn moves and distances', () => {
    for (const { state } of samples) {
      const position = new Position(state)
      const expected = legalMoves(state).filter((m) => m.type === 'pawn').map(encodeMove)
      const actual = candidates(position).filter((code) => !isWall(code))
      expect(actual.sort()).toEqual(expected.sort())
      for (const player of [0, 1] as const) {
        expect(position.distance(player)).toBe(distanceToGoal(state.walls, state.pawns[player], GOAL_ROW[player]))
      }
    }
  })

  it('agrees with the engine on which candidate walls are legal', () => {
    for (const { state } of samples) {
      const position = new Position(state)
      for (const code of candidates(position)) {
        const made = position.make(code)
        if (made) position.undo(code)
        expect(made).toBe(isLegal(state, decodeMove(code)))
      }
    }
  })

  it('considers every wall that delays the opponent', () => {
    for (const { state } of samples) {
      const position = new Position(state)
      const considered = new Set(candidates(position))
      const them = state.turn === 0 ? 1 : 0
      const before = position.distance(them)
      for (const move of legalMoves(state)) {
        if (move.type !== 'wall') continue
        const after = distanceToGoal([...state.walls, move.wall], state.pawns[them], GOAL_ROW[them])
        if (after > before) expect(considered).toContain(encodeMove(move))
      }
    }
  })

  it('reaches the same position by making moves as by loading the state', () => {
    for (const { state, played } of samples) {
      const position = new Position(createGame())
      for (const move of played) position.make(encodeMove(move))
      expect(board(position)).toEqual(board(new Position(state)))
    }
  })

  it('values a wall more the further the opponent is from their goal', () => {
    const spareWallWorth = (opponentRow: number) => {
      const state: GameState = { ...createGame(), pawns: [{ row: 4, col: 4 }, { row: opponentRow, col: 0 }] }
      const oneFewer = new Position({ ...state, wallsLeft: [9, 10] }).evaluate()
      return new Position(state).evaluate() - oneFewer
    }
    expect(spareWallWorth(1)).toBeGreaterThan(spareWallWorth(6))
  })

  it('undoes moves exactly', () => {
    for (const { played } of samples) {
      const position = new Position(createGame())
      const before = snapshot(position)
      const codes = played.map(encodeMove)
      for (const code of codes) position.make(code)
      for (const code of codes.reverse()) position.undo(code)
      expect(snapshot(position)).toEqual(before)
    }
  })
})
