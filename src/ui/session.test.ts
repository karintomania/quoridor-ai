import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Agent } from '../ai/agent'
import { shortestPath } from '../ai/shortestPath'
import type { Move } from '../engine/types'
import { Session } from './session.svelte'

const pawn = (row: number, col: number): Move => ({ type: 'pawn', to: { row, col } })

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const DELAY = 500
const session = () => new Session(DELAY)
const vsAi = (humanSide: 0 | 1, agent: Agent = shortestPath) => {
  const s = session()
  s.start({ mode: 'ai', humanSide, agent })
  return s
}

describe('Session', () => {
  it('has no game before one is started', () => {
    expect(session().game).toBeNull()
  })

  it('lets two players alternate', () => {
    const s = session()
    s.start({ mode: '2p' })
    s.play(pawn(7, 4))
    expect(s.inputEnabled).toBe(true)
    s.play(pawn(1, 4))
    expect(s.game!.pawns).toEqual([{ row: 7, col: 4 }, { row: 1, col: 4 }])
    expect(s.flipped).toBe(false)
  })

  it('ignores an illegal move', () => {
    const s = session()
    s.start({ mode: '2p' })
    s.play(pawn(4, 4))
    expect(s.game!.turn).toBe(0)
  })

  it('has the AI reply after a short delay, with input disabled meanwhile', async () => {
    const s = vsAi(0)
    s.play(pawn(7, 4))
    expect(s.inputEnabled).toBe(false)
    s.play(pawn(1, 4)) // not the human's turn
    await vi.advanceTimersByTimeAsync(DELAY - 1)
    expect(s.game!.pawns[1]).toEqual({ row: 0, col: 4 })

    await vi.advanceTimersByTimeAsync(1)
    expect(s.game!.pawns[1]).toEqual({ row: 1, col: 4 })
    expect(s.inputEnabled).toBe(true)
  })

  it('lets the AI open when the human moves second, with the board flipped', async () => {
    const s = vsAi(1)
    expect(s.flipped).toBe(true)
    expect(s.inputEnabled).toBe(false)
    await vi.advanceTimersByTimeAsync(DELAY)
    expect(s.game!.pawns[0]).toEqual({ row: 7, col: 4 })
    expect(s.inputEnabled).toBe(true)
  })

  it.each([0, 1] as const)('gives only the AI fewer walls when the human is player %i', (humanSide) => {
    const s = session()
    s.start({ mode: 'ai', humanSide, agent: shortestPath, aiWalls: 3 })
    expect(s.game!.wallsLeft[humanSide]).toBe(10)
    expect(s.game!.wallsLeft[1 - humanSide]).toBe(3)
  })

  it('drops a pending AI move when a new game starts', async () => {
    const s = vsAi(1)
    s.start({ mode: '2p' })
    await vi.advanceTimersByTimeAsync(DELAY * 2)
    expect(s.game!.pawns[0]).toEqual({ row: 8, col: 4 })
    expect(s.game!.turn).toBe(0)
  })

  it('drops an AI answer that arrives after returning to setup', async () => {
    let answer!: (move: Move) => void
    const slow: Agent = { id: 'slow', name: 'Slow', strength: 'Weak', chooseMove: () => new Promise((r) => (answer = r)) }
    const s = vsAi(1, slow)
    await vi.advanceTimersByTimeAsync(DELAY)
    s.reset()
    answer(pawn(7, 4))
    await vi.advanceTimersByTimeAsync(0)
    expect(s.game).toBeNull()
  })

  it('reports an AI that fails', async () => {
    const broken: Agent = { id: 'x', name: 'X', strength: 'Weak', chooseMove: () => Promise.reject(new Error('boom')) }
    const s = vsAi(1, broken)
    await vi.advanceTimersByTimeAsync(DELAY)
    expect(s.error).toMatch('boom')
    s.start({ mode: '2p' })
    expect(s.error).toBeNull()
  })

  it('stops once somebody has won', async () => {
    const s = vsAi(0)
    // Step aside first so the two pawns never meet head on.
    for (const move of [pawn(8, 3), ...[7, 6, 5, 4, 3, 2, 1, 0].map((row) => pawn(row, 3))]) {
      s.play(move)
      await vi.advanceTimersByTimeAsync(DELAY)
    }
    expect(s.game!.winner).not.toBeNull()
    expect(s.inputEnabled).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  describe('undo', () => {
    const turn = async (s: Session, move: Move) => {
      s.play(move)
      await vi.advanceTimersByTimeAsync(DELAY)
    }

    it("takes back the human's move and the reply", async () => {
      const s = vsAi(0)
      const start = s.game
      expect(s.undosLeft).toBe(0)
      await turn(s, pawn(7, 4))
      s.undo()
      expect(s.game).toBe(start)
      expect(s.inputEnabled).toBe(true)
      expect(s.undosLeft).toBe(0)
    })

    it('goes back at most 3 turns', async () => {
      const s = vsAi(0)
      const positions = []
      for (const move of [pawn(8, 3), pawn(7, 3), pawn(6, 3), pawn(5, 3)]) {
        positions.push(s.game)
        await turn(s, move)
      }
      for (let i = 0; i < 4; i++) s.undo()
      expect(s.game).toBe(positions[1])
    })

    it('cancels a reply the computer is still thinking about', async () => {
      const s = vsAi(0)
      const start = s.game
      s.play(pawn(7, 4))
      s.undo()
      await vi.advanceTimersByTimeAsync(DELAY * 2)
      expect(s.game).toBe(start)
    })

    it("keeps the computer's opening move when the human moves second", async () => {
      const s = vsAi(1)
      await vi.advanceTimersByTimeAsync(DELAY)
      const opened = s.game
      s.undo()
      expect(s.game).toBe(opened)
      await turn(s, pawn(0, 3))
      s.undo()
      expect(s.game).toBe(opened)
    })

    it('is not offered in a two player game', () => {
      const s = session()
      s.start({ mode: '2p' })
      s.play(pawn(7, 4))
      expect(s.undosLeft).toBe(0)
      s.undo()
      expect(s.game!.pawns[0]).toEqual({ row: 7, col: 4 })
    })
  })
})
