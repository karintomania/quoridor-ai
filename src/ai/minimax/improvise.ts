import type { GameState } from '../../engine/types'
import { search, WIN_THRESHOLD, type SearchLimits, type SearchResult } from './search'

/**
 * How often to look for something other than the best move. Set above the 20%
 * aimed for, as about one time in six the other move is too poor to play.
 */
export const IMPROVISE_CHANCE = 0.4
/** How much worse than the best the other move may be: 150 is a step and a half. */
export const MARGIN = 180

/**
 * Picks the best move, or about 20% of the time the second best, so that games
 * differ. It still takes a forced win, and keeps the best move when every other
 * one is much worse, such as when only one wall stops the opponent.
 */
export function improvise(state: GameState, limits: SearchLimits = {}, random = Math.random): SearchResult {
  if (random() >= IMPROVISE_CHANCE) return search(state, limits)

  // Two searches share the time, so that an improvised move takes no longer.
  const half = { ...limits, timeMs: limits.timeMs && limits.timeMs / 2 }
  const best = search(state, half)
  if (best.score > WIN_THRESHOLD) return best
  const other = search(state, { ...half, exclude: best.move })
  // Depth 0 means there was no other move to search.
  return other.depth > 0 && other.score >= best.score - MARGIN ? other : best
}
