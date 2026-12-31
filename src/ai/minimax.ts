import type { GameState } from '../engine/types'
import type { Agent } from './agent'
import type { SearchResult } from './minimax/search'
import type { SearchRequest } from './minimax/worker'

/**
 * Searches a position in a Web Worker. One worker per search: nothing carries
 * over, and an abandoned search cannot hold up the next one.
 */
export function analyse(
  state: GameState,
  { history, improvising, signal }: Omit<SearchRequest, 'state'> & { signal?: AbortSignal } = {},
): Promise<SearchResult> {
  const worker = new Worker(new URL('./minimax/worker.ts', import.meta.url), { type: 'module' })
  return new Promise<SearchResult>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<SearchResult>) => resolve(data)
    worker.onerror = (event) => reject(new Error(event.message || 'the search failed to start'))
    signal?.addEventListener('abort', () => reject(signal.reason))
    worker.postMessage({ state, history, improvising } satisfies SearchRequest)
  }).finally(() => worker.terminate())
}

/** Looks several moves ahead: minimax with alpha-beta pruning. */
export const minimax: Agent = {
  id: 'minimax',
  name: 'Strategist',
  strength: 'Strong',

  async chooseMove(state, history) {
    return (await analyse(state, { history })).move
  },
}
