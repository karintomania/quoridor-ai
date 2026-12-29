import { GOAL_ROW } from '../engine/board'
import { distanceToGoal } from '../engine/path'
import { pawnMoves } from '../engine/pawn'
import { wallMoves } from '../engine/walls'
import type { Agent } from './agent'

/** Walks its shortest path and never blocks: the simplest opponent. */
export const shortestPath: Agent = {
  id: 'shortest-path',
  name: 'Runner',
  strength: 'Weak',

  async chooseMove(state) {
    const distance = (cell: (typeof state.pawns)[number]) =>
      distanceToGoal(state.walls, cell, GOAL_ROW[state.turn])

    // Ties keep the first move in pawnMoves order, so play is deterministic.
    const [best] = pawnMoves(state)
      .map((to) => ({ to, distance: distance(to) }))
      .sort((a, b) => a.distance - b.distance)
    if (best) return { type: 'pawn', to: best.to }

    return { type: 'wall', wall: wallMoves(state)[0] }
  },
}
