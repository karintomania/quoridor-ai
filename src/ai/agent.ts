import type { GameState, Move } from '../engine/types'

/**
 * A computer opponent. `chooseMove` is only called when the player to move has a
 * legal move. It is async so a slow agent can run its search in a Web Worker.
 * `history` holds the game's earlier positions, oldest first.
 */
export interface Agent {
  readonly id: string
  readonly name: string
  chooseMove(state: GameState, history?: readonly GameState[]): Promise<Move>
}
