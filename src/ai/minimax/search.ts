import { legalMoves } from '../../engine/game'
import type { GameState, Move } from '../../engine/types'
import { decodeMove, encodeMove, isWall, MOVE_CODES, Position, type MoveCode } from './position'

export interface SearchLimits {
  /** Moves to look ahead, counting both players'. */
  maxDepth?: number
  timeMs?: number
  /** The game's earlier positions, to keep the pawn from pacing back and forth. */
  history?: readonly GameState[]
  /** A move not to consider, to find the best of the others. */
  exclude?: Move
}

export interface SearchResult {
  move: Move
  /** Value for the player to move, in hundredths of a pawn step. */
  score: number
  /** The deepest search that was completed. */
  depth: number
  nodes: number
}

const MAX_DEPTH = 60
/** A win now. One that takes n more moves scores n less, so sooner is better. */
export const WIN = 30_000
export const WIN_THRESHOLD = WIN - 1000
const NO_MOVE = -1
/** Cost of each earlier visit to a square the pawn would step back to. */
const REVISIT_PENALTY = 100

const TABLE_SIZE = 1 << 20
const EXACT = 1
const AT_LEAST = 2
const AT_MOST = 3

class OutOfTime extends Error {}

/**
 * Picks a move by minimax with alpha-beta pruning, written as negamax: every
 * score is from the side of the player to move, so one player's score is the
 * other's negated.
 *
 * It searches one move deep, then two, and so on until a limit is hit. The
 * shallow searches cost little and tell the next one which moves to try first,
 * which is what makes alpha-beta prune well.
 */
export function search(state: GameState, limits: SearchLimits = {}): SearchResult {
  return new Search(new Position(state), limits, revisitPenalties(state, limits.history)).run() ?? {
    // Only contrived positions have no candidate at all.
    move: legalMoves(state)[0],
    score: 0,
    depth: 0,
    nodes: 0,
  }
}

/**
 * The search sees only the board ahead of it, so two equally short routes can
 * have it step between them for ever. A square it has moved from is therefore
 * made to cost more each time. A new wall changes the routes, so only the
 * positions since the last one count.
 */
function revisitPenalties(state: GameState, history: readonly GameState[] = []): Map<MoveCode, number> {
  const penalties = new Map<MoveCode, number>()
  for (const past of history) {
    if (past.turn !== state.turn || past.walls.length !== state.walls.length) continue
    const code = encodeMove({ type: 'pawn', to: past.pawns[past.turn] })
    penalties.set(code, (penalties.get(code) ?? 0) + REVISIT_PENALTY)
  }
  return penalties
}

class Search {
  readonly #maxDepth: number
  readonly #deadline: number
  readonly #excluded: MoveCode
  #nodes = 0
  #best: MoveCode = NO_MOVE
  #bestScore = 0

  // One set of buffers per ply, as a node's moves outlive its children's.
  readonly #moves: Int16Array[] = []
  readonly #order: Int32Array[] = []

  /** How often each move has caused a cutoff, weighted by depth, per player. */
  readonly #history = [new Int32Array(MOVE_CODES), new Int32Array(MOVE_CODES)]

  // Transposition table: results by position, however it was reached.
  readonly #keyA = new Int32Array(TABLE_SIZE)
  readonly #keyB = new Int32Array(TABLE_SIZE)
  readonly #scores = new Int16Array(TABLE_SIZE)
  readonly #replies = new Int16Array(TABLE_SIZE)
  readonly #depths = new Uint8Array(TABLE_SIZE)
  readonly #bounds = new Uint8Array(TABLE_SIZE)

  constructor(
    private readonly position: Position,
    { maxDepth = MAX_DEPTH, timeMs = Infinity, exclude }: SearchLimits,
    /** Taken off the score of a move made now, by move. */
    private readonly penalties: ReadonlyMap<MoveCode, number>,
  ) {
    this.#excluded = exclude ? encodeMove(exclude) : NO_MOVE
    this.#maxDepth = Math.max(1, Math.min(maxDepth, MAX_DEPTH))
    this.#deadline = performance.now() + timeMs
    for (let ply = 0; ply < this.#maxDepth; ply++) {
      this.#moves.push(new Int16Array(MOVE_CODES))
      this.#order.push(new Int32Array(MOVE_CODES))
    }
  }

  run(): SearchResult | null {
    let completed = 0
    try {
      for (let depth = 1; depth <= this.#maxDepth; depth++) {
        this.#negamax(depth, 0, -WIN, WIN)
        completed = depth
        // Once the game is decided, looking further changes nothing.
        if (Math.abs(this.#bestScore) > WIN_THRESHOLD) break
      }
    } catch (error) {
      // The unfinished search still counts: it tried the previous best move
      // first, so #best only changed if something better turned up.
      if (!(error instanceof OutOfTime)) throw error
    }
    if (this.#best === NO_MOVE) return null
    return { move: decodeMove(this.#best), score: this.#bestScore, depth: completed, nodes: this.#nodes }
  }

  /**
   * The position's value for the player to move. `alpha` is what they are
   * already sure of elsewhere and `beta` what the opponent is: as soon as a
   * move reaches beta the opponent will avoid this position, so the remaining
   * moves need no search.
   */
  #negamax(depth: number, ply: number, alpha: number, beta: number): number {
    // Depth one takes well under a millisecond and guarantees there is a move.
    if ((++this.#nodes & 1023) === 0 && this.#best !== NO_MOVE && performance.now() > this.#deadline) {
      throw new OutOfTime()
    }
    const { position } = this
    if (position.lost) return ply - WIN
    if (depth === 0) return position.evaluate()

    const entry = position.hashA & (TABLE_SIZE - 1)
    const known =
      this.#bounds[entry] !== 0 && this.#keyA[entry] === position.hashA && this.#keyB[entry] === position.hashB
    if (known && ply > 0 && this.#depths[entry] >= depth) {
      const score = fromTable(this.#scores[entry], ply)
      const bound = this.#bounds[entry]
      if (bound === EXACT || (bound === AT_LEAST && score >= beta) || (bound === AT_MOST && score <= alpha)) {
        return score
      }
    }

    const moves = this.#moves[ply]
    const order = this.#order[ply]
    const count = this.#sortableMoves(moves, order, known ? this.#replies[entry] : NO_MOVE)

    const startAlpha = alpha
    let best = -Infinity
    let bestMove = NO_MOVE
    for (let i = 0; i < count; i++) {
      const move = takeNext(moves, order, i, count)
      if (ply === 0 && move === this.#excluded) continue
      if (!position.make(move)) continue
      // The window moves with the penalty, so that pruning stays exact.
      const penalty = ply === 0 ? (this.penalties.get(move) ?? 0) : 0
      let score = -this.#negamax(depth - 1, ply + 1, -beta - penalty, -alpha - penalty)
      position.undo(move)
      // A decided game is not worth dodging a square over.
      if (Math.abs(score) <= WIN_THRESHOLD) score -= penalty

      if (score <= best) continue
      best = score
      bestMove = move
      if (ply === 0) {
        this.#best = move
        this.#bestScore = score
      }
      if (score > alpha) alpha = score
      if (alpha >= beta) {
        this.#history[position.turn][move] += depth * depth
        break
      }
    }
    if (bestMove === NO_MOVE) return position.evaluate()

    this.#keyA[entry] = position.hashA
    this.#keyB[entry] = position.hashB
    this.#scores[entry] = toTable(best, ply)
    this.#replies[entry] = bestMove
    // The penalties and the excluded move hold only now, not if this position
    // comes up again later on.
    const onlyNow = ply === 0 && (this.penalties.size > 0 || this.#excluded !== NO_MOVE)
    this.#depths[entry] = onlyNow ? 0 : depth
    this.#bounds[entry] = best >= beta ? AT_LEAST : best > startAlpha ? EXACT : AT_MOST
    return best
  }

  /** Lists the moves to search, with a guess at how good each one is. */
  #sortableMoves(moves: Int16Array, order: Int32Array, reply: MoveCode): number {
    const { position } = this
    const history = this.#history[position.turn]
    const count = position.wallMoves(moves, position.pawnMoves(moves))
    for (let i = 0; i < count; i++) {
      const move = moves[i]
      order[i] =
        move === reply ? 0x7fffffff : history[move] + (isWall(move) ? 0 : position.progress(move) * 100)
    }
    return count
  }
}

/** Swaps the most promising move from `i` on into place, and returns it. */
function takeNext(moves: Int16Array, order: Int32Array, i: number, count: number): MoveCode {
  let top = i
  for (let j = i + 1; j < count; j++) if (order[j] > order[top]) top = j
  const move = moves[top]
  moves[top] = moves[i]
  order[top] = order[i]
  moves[i] = move
  return move
}

// Wins are scored by their distance from the root, but a stored position can be
// reached at any ply. The table holds the distance from the position itself.
function toTable(score: number, ply: number): number {
  return score > WIN_THRESHOLD ? score + ply : score < -WIN_THRESHOLD ? score - ply : score
}

function fromTable(score: number, ply: number): number {
  return score > WIN_THRESHOLD ? score - ply : score < -WIN_THRESHOLD ? score + ply : score
}
