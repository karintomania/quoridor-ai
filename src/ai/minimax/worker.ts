import type { GameState } from '../../engine/types'
import { search } from './search'

const THINKING_MS = 1000

self.onmessage = ({ data }: MessageEvent<{ state: GameState; history?: GameState[] }>) => {
  self.postMessage(search(data.state, { history: data.history, timeMs: THINKING_MS }).move)
}
