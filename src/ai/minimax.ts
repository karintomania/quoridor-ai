import type { Move } from '../engine/types'
import type { Agent } from './agent'

/** Looks several moves ahead: minimax with alpha-beta pruning, in a Web Worker. */
export const minimax: Agent = {
  id: 'minimax',
  name: 'Strategist',
  strength: 'Strong',

  chooseMove(state, history) {
    // One worker per move: nothing carries over, and an abandoned game's search
    // cannot hold up the next one's.
    const worker = new Worker(new URL('./minimax/worker.ts', import.meta.url), { type: 'module' })
    return new Promise<Move>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<Move>) => resolve(data)
      worker.onerror = (event) => reject(new Error(event.message || 'the search failed to start'))
      worker.postMessage({ state, history })
    }).finally(() => worker.terminate())
  },
}
