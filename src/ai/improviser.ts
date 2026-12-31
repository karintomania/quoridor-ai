import type { Agent } from './agent'
import { analyse } from './minimax'

/** The Strategist's search, but now and then it plays its second choice. */
export const improviser: Agent = {
  id: 'improviser',
  name: 'Improviser',
  strength: 'Medium',

  async chooseMove(state, history) {
    return (await analyse(state, { history, improvising: true })).move
  },
}
