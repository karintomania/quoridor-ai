import { GOAL_ROW, SIZE } from './board'
import { distanceToGoal } from './path'
import type { GameState, Orientation, Wall } from './types'

const SLOTS = SIZE - 1
const ORIENTATIONS: readonly Orientation[] = ['h', 'v']

/** True if the wall would share space with, or cross, one already placed. */
export function overlaps(walls: readonly Wall[], wall: Wall): boolean {
  return walls.some((placed) => {
    const rows = Math.abs(placed.row - wall.row)
    const cols = Math.abs(placed.col - wall.col)
    if (placed.orientation !== wall.orientation) return rows === 0 && cols === 0
    return wall.orientation === 'h' ? rows === 0 && cols <= 1 : cols === 0 && rows <= 1
  })
}

export function isWallLegal(state: GameState, wall: Wall): boolean {
  if (state.wallsLeft[state.turn] === 0) return false
  if (wall.row < 0 || wall.row >= SLOTS || wall.col < 0 || wall.col >= SLOTS) return false
  if (overlaps(state.walls, wall)) return false

  // Neither player may be shut out of their goal row.
  const walls = [...state.walls, wall]
  return state.pawns.every((pawn, player) => distanceToGoal(walls, pawn, GOAL_ROW[player]) < Infinity)
}

/** Every wall the player to move may place. */
export function wallMoves(state: GameState): Wall[] {
  const moves: Wall[] = []
  for (let row = 0; row < SLOTS; row++) {
    for (let col = 0; col < SLOTS; col++) {
      for (const orientation of ORIENTATIONS) {
        const wall = { row, col, orientation }
        if (isWallLegal(state, wall)) moves.push(wall)
      }
    }
  }
  return moves
}
