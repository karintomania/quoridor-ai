import type { Agent } from '../ai/agent'
import { agents } from '../ai/registry'
import { createGame, other, WALLS_PER_PLAYER } from '../engine/board'
import { applyMove, isLegal } from '../engine/game'
import type { GameState, Move, Player } from '../engine/types'

export type Settings =
  | { mode: '2p' }
  /** `aiWalls` is the computer's handicap: it gets the full set if left out. */
  | { mode: 'ai'; humanSide: Player; agent: Agent; aiWalls?: number }

/** How many of the human's turns can be taken back in a row. */
export const UNDO_LIMIT = 3

/** One screen's worth of play: which game is on, and who moves next. */
export class Session {
  // Game states are immutable, so they are only ever replaced.
  game = $state.raw<GameState | null>(null)
  settings = $state.raw<Settings>({ mode: 'ai', humanSide: 0, agent: agents[0] })
  error = $state<string | null>(null)
  /** How many times `undo` can be used right now. Always 0 in a two player game. */
  undosLeft = $state(0)

  /** Bumped whenever the game changes hands, to discard late AI answers. */
  #generation = 0
  /** The positions before the current one, oldest first. */
  #history: GameState[] = []
  #timer: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly aiDelayMs = 500) {}

  get inputEnabled(): boolean {
    const { game, settings } = this
    if (!game || game.winner !== null) return false
    return settings.mode === '2p' || game.turn === settings.humanSide
  }

  /** The human's pawn belongs at the bottom; player 0 starts there. */
  get flipped(): boolean {
    return this.settings.mode === 'ai' && this.settings.humanSide === 1
  }

  start(settings: Settings): void {
    this.reset()
    this.settings = settings
    const walls: [number, number] = [WALLS_PER_PLAYER, WALLS_PER_PLAYER]
    if (settings.mode === 'ai') walls[other(settings.humanSide)] = settings.aiWalls ?? WALLS_PER_PLAYER
    this.game = createGame(walls)
    this.#scheduleAi()
  }

  /** Back to the setup screen. */
  reset(): void {
    this.#generation++
    clearTimeout(this.#timer)
    this.game = null
    this.#history = []
    this.undosLeft = 0
    this.error = null
  }

  /** A move made by a human. Ignored if it is illegal or not their turn. */
  play(move: Move): void {
    if (!this.inputEnabled || !isLegal(this.game!, move)) return
    if (this.settings.mode === 'ai') this.undosLeft = Math.min(this.undosLeft + 1, UNDO_LIMIT)
    this.#advance(this.game!, move)
  }

  /**
   * Against the computer: back to before the human's last move, taking the
   * computer's reply with it. Also works while the computer is still thinking.
   */
  undo(): void {
    const { settings } = this
    if (settings.mode !== 'ai' || this.undosLeft === 0) return
    this.#generation++
    clearTimeout(this.#timer)
    this.error = null
    this.undosLeft--

    let previous = this.#history.pop()!
    while (previous.turn !== settings.humanSide) previous = this.#history.pop()!
    this.game = previous
  }

  #advance(from: GameState, move: Move): void {
    this.#history.push(from)
    this.game = applyMove(from, move)
    this.#scheduleAi()
  }

  #scheduleAi(): void {
    const { settings, game } = this
    if (settings.mode !== 'ai' || !game || game.winner !== null || this.inputEnabled) return

    const generation = this.#generation
    this.#timer = setTimeout(async () => {
      try {
        const move = await settings.agent.chooseMove(game, this.#history)
        if (generation !== this.#generation) return
        this.#advance(game, move)
      } catch (cause) {
        if (generation !== this.#generation) return
        this.error = `${settings.agent.name} could not move: ${cause instanceof Error ? cause.message : cause}`
      }
    }, this.aiDelayMs)
  }
}
