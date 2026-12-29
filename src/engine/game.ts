import { GOAL_ROW, other, sameCell } from './board'
import { pawnMoves } from './pawn'
import type { GameState, Move, Player } from './types'
import { isWallLegal, wallMoves } from './walls'

/** Every move open to the player to move: pawn moves first, then walls. */
export function legalMoves(state: GameState): Move[] {
  if (state.winner !== null) return []
  return [
    ...pawnMoves(state).map((to): Move => ({ type: 'pawn', to })),
    ...wallMoves(state).map((wall): Move => ({ type: 'wall', wall })),
  ]
}

export function isLegal(state: GameState, move: Move): boolean {
  if (state.winner !== null) return false
  return move.type === 'wall'
    ? isWallLegal(state, move.wall)
    : pawnMoves(state).some((to) => sameCell(to, move.to))
}

/** Returns the position after `move`; `state` itself is not changed. */
export function applyMove(state: GameState, move: Move): GameState {
  if (!isLegal(state, move)) throw new Error(`Illegal move: ${JSON.stringify(move)}`)

  const mover = state.turn
  const pawns: [GameState['pawns'][0], GameState['pawns'][1]] = [...state.pawns]
  const wallsLeft: [number, number] = [...state.wallsLeft]
  let walls = state.walls

  if (move.type === 'pawn') {
    pawns[mover] = { ...move.to }
  } else {
    walls = [...walls, { ...move.wall }]
    wallsLeft[mover]--
  }

  const winner: Player | null = pawns[mover].row === GOAL_ROW[mover] ? mover : null
  const next: GameState = { pawns, walls, wallsLeft, turn: other(mover), winner }

  // An opponent with no legal move misses their turn.
  if (winner === null && !canMove(next)) return { ...next, turn: mover }
  return next
}

function canMove(state: GameState): boolean {
  return pawnMoves(state).length > 0 || wallMoves(state).length > 0
}
