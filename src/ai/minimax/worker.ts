import type { GameState } from '../../engine/types'
import { improvise } from './improvise'
import { search } from './search'

const THINKING_MS = 1000

export interface SearchRequest {
  state: GameState
  history?: readonly GameState[]
  /** Play like the Improviser, not always the best move. */
  improvising?: boolean
}

self.onmessage = ({ data }: MessageEvent<SearchRequest>) => {
  const choose = data.improvising ? improvise : search
  self.postMessage(choose(data.state, { history: data.history, timeMs: THINKING_MS }))
}
