import { GOAL_ROW, SIZE, WALLS_PER_PLAYER } from '../../engine/board'
import type { GameState, Move } from '../../engine/types'

/**
 * A mutable position built for search: moves are plain numbers that are made
 * and undone in place, where the engine's states are copied and validated.
 *
 * Moves 0-80 put the pawn on that cell (row * 9 + col). From 81 on they are
 * walls: 81 + slot * 2, plus 1 if vertical, with slot = row * 8 + col.
 */
export type MoveCode = number

const CELLS = SIZE * SIZE
const SLOTS = SIZE - 1
export const MOVE_CODES = CELLS + SLOTS * SLOTS * 2

const UNREACHABLE = 255

// Directions are numbered so that `direction ^ 1` is the opposite one.
const NORTH = 0
const SOUTH = 1
const WEST = 2
const EAST = 3
const STEP = [-SIZE, SIZE, -1, 1]

const STEP_VALUE = 100
// A wall in hand is worth more the further the opponent still has to travel.
const WALL_BASE = 30
const WALL_PER_ROW = 15
const TEMPO_VALUE = 50

// Two independent 32-bit Zobrist keys per feature. Seeded, so play is repeatable.
const PAWN_KEYS = CELLS * 2
const WALL_KEYS = PAWN_KEYS + SLOTS * SLOTS * 2
const COUNT_KEYS = WALL_KEYS + (WALLS_PER_PLAYER + 1) * 2
const [KEYS_A, KEYS_B] = randomKeys(COUNT_KEYS + 1)
const TURN_KEY = COUNT_KEYS

function randomKeys(count: number): [Int32Array, Int32Array] {
  let seed = 0x9e3779b9
  const next = () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return t ^ (t >>> 14)
  }
  return [Int32Array.from({ length: count }, next), Int32Array.from({ length: count }, next)]
}

export function encodeMove(move: Move): MoveCode {
  if (move.type === 'pawn') return move.to.row * SIZE + move.to.col
  const { row, col, orientation } = move.wall
  return CELLS + (row * SLOTS + col) * 2 + (orientation === 'v' ? 1 : 0)
}

export function decodeMove(code: MoveCode): Move {
  if (code < CELLS) return { type: 'pawn', to: { row: Math.floor(code / SIZE), col: code % SIZE } }
  const slot = (code - CELLS) >> 1
  return {
    type: 'wall',
    wall: { row: slot >> 3, col: slot & 7, orientation: (code - CELLS) & 1 ? 'v' : 'h' },
  }
}

export function isWall(code: MoveCode): boolean {
  return code >= CELLS
}

export class Position {
  turn: number
  /** Zobrist hash of the position, as two 32-bit halves. */
  hashA = 0
  hashB = 0

  readonly #pawns: [number, number]
  readonly #wallsLeft: [number, number]
  /** Per cell, a bit for each direction closed off by a wall or the edge. */
  readonly #closed = new Uint8Array(CELLS)
  /** Per slot: 0 empty, 1 horizontal, 2 vertical. */
  readonly #slots = new Uint8Array(SLOTS * SLOTS)
  /**
   * Per player, every cell's distance to that player's goal row. Pawns do not
   * affect it, so it is only recomputed when a wall lengthens some route.
   */
  readonly #distances: [Uint8Array, Uint8Array]
  readonly #queue = new Uint8Array(CELLS)
  /**
   * Per player, what each wall they hold is worth. Set from where the pawns
   * start and left alone as the search moves them: otherwise a step forward
   * would also cheapen the opponent's walls, and a detour could look like a loss.
   */
  readonly #wallPrice: readonly [number, number]

  // What `undo` needs to restore.
  readonly #undoFrom: number[] = []
  readonly #undoDistances: Uint8Array[] = []
  /** Retired distance tables, reused to avoid allocating during search. */
  readonly #spare: Uint8Array[] = []

  constructor(state: GameState) {
    this.turn = state.turn
    this.#pawns = [encodeMove({ type: 'pawn', to: state.pawns[0] }), encodeMove({ type: 'pawn', to: state.pawns[1] })]
    this.#wallsLeft = [...state.wallsLeft]
    const price = (opponent: 0 | 1) =>
      WALL_BASE + WALL_PER_ROW * Math.abs(GOAL_ROW[opponent] - state.pawns[opponent].row)
    this.#wallPrice = [price(1), price(0)]

    for (let i = 0; i < SIZE; i++) {
      this.#closed[i] |= 1 << NORTH
      this.#closed[CELLS - SIZE + i] |= 1 << SOUTH
      this.#closed[i * SIZE] |= 1 << WEST
      this.#closed[i * SIZE + SIZE - 1] |= 1 << EAST
    }
    for (const wall of state.walls) this.#toggleWall(encodeMove({ type: 'wall', wall }))
    this.#distances = [this.#measure(0), this.#measure(1)]

    for (const player of [0, 1]) {
      this.#toggleKey(player * CELLS + this.#pawns[player])
      this.#toggleKey(this.#countKey(player))
    }
    if (this.turn === 1) this.#toggleKey(TURN_KEY)
  }

  distance(player: number): number {
    return this.#distances[player][this.#pawns[player]]
  }

  /** True once the player who just moved stands on their goal row. */
  get lost(): boolean {
    return this.distance(this.turn ^ 1) === 0
  }

  /** How good the position is for the player to move. */
  evaluate(): number {
    const me = this.turn
    const them = me ^ 1
    return (
      (this.distance(them) - this.distance(me)) * STEP_VALUE +
      this.#wallsLeft[me] * this.#wallPrice[me] -
      this.#wallsLeft[them] * this.#wallPrice[them] +
      TEMPO_VALUE
    )
  }

  /** How many steps nearer the goal a pawn move brings the player to move. */
  progress(code: MoveCode): number {
    return this.distance(this.turn) - this.#distances[this.turn][code]
  }

  /** Writes the legal pawn moves to `out` and returns how many there are. */
  pawnMoves(out: Int16Array): number {
    const from = this.#pawns[this.turn]
    const opponent = this.#pawns[this.turn ^ 1]
    let count = 0
    for (let direction = 0; direction < 4; direction++) {
      if (!this.#open(from, direction)) continue
      const next = from + STEP[direction]
      if (next !== opponent) {
        out[count++] = next
      } else if (this.#open(next, direction)) {
        out[count++] = next + STEP[direction]
      } else {
        // The straight jump is closed: go around, to either side.
        const side = direction < 2 ? WEST : NORTH
        if (this.#open(next, side)) out[count++] = next + STEP[side]
        if (this.#open(next, side + 1)) out[count++] = next + STEP[side + 1]
      }
    }
    return count
  }

  /**
   * Appends the walls worth searching to `out` and returns the new count. All
   * 128 would make the search too shallow, so these are only the walls that
   * - cut the opponent's shortest path (any wall that delays them is one),
   * - stand right by either pawn, or
   * - extend or cross the end of a wall already placed.
   *
   * A wall may still turn out to shut a player in; `make` reports that.
   */
  wallMoves(out: Int16Array, count: number): number {
    if (this.#wallsLeft[this.turn] === 0) return count
    const cutting = this.#wallsAcrossPath(this.turn ^ 1)
    for (let slot = 0; slot < SLOTS * SLOTS; slot++) {
      if (this.#slots[slot] !== 0) continue
      const row = slot >> 3
      const col = slot & 7
      const nearPawn = this.#isBeside(row, col, 0) || this.#isBeside(row, col, 1)
      for (let vertical = 0; vertical < 2; vertical++) {
        if (this.#overlaps(row, col, vertical)) continue
        const code = CELLS + slot * 2 + vertical
        if (nearPawn || cutting.has(code) || this.#continuesWall(row, col, vertical)) out[count++] = code
      }
    }
    return count
  }

  /**
   * Plays a move. Returns false, leaving the position as it was, for a wall
   * that would shut a player out of their goal row.
   */
  make(code: MoveCode): boolean {
    const me = this.turn
    if (code < CELLS) {
      this.#undoFrom.push(this.#pawns[me])
      this.#movePawn(me, code)
    } else {
      this.#toggleWall(code)
      const [before0, before1] = this.#distances
      if (this.#lengthensRoute(code, before0)) this.#distances[0] = this.#measure(0)
      if (this.#lengthensRoute(code, before1)) this.#distances[1] = this.#measure(1)
      if (this.distance(0) === UNREACHABLE || this.distance(1) === UNREACHABLE) {
        this.#restoreDistances(before0, before1)
        this.#toggleWall(code)
        return false
      }
      this.#undoDistances.push(before0, before1)
      this.#changeCount(me, -1)
    }
    this.#passTurn()
    return true
  }

  /** Takes back `code`, which must be the last move made. */
  undo(code: MoveCode): void {
    this.#passTurn()
    if (code < CELLS) {
      this.#movePawn(this.turn, this.#undoFrom.pop()!)
    } else {
      const before1 = this.#undoDistances.pop()!
      const before0 = this.#undoDistances.pop()!
      this.#restoreDistances(before0, before1)
      this.#toggleWall(code)
      this.#changeCount(this.turn, 1)
    }
  }

  #open(cell: number, direction: number): boolean {
    return (this.#closed[cell] & (1 << direction)) === 0
  }

  #passTurn(): void {
    this.turn ^= 1
    this.#toggleKey(TURN_KEY)
  }

  #movePawn(player: number, to: number): void {
    this.#toggleKey(player * CELLS + this.#pawns[player])
    this.#pawns[player] = to
    this.#toggleKey(player * CELLS + to)
  }

  #changeCount(player: number, by: number): void {
    this.#toggleKey(this.#countKey(player))
    this.#wallsLeft[player] += by
    this.#toggleKey(this.#countKey(player))
  }

  #countKey(player: number): number {
    return WALL_KEYS + player * (WALLS_PER_PLAYER + 1) + this.#wallsLeft[player]
  }

  #toggleKey(key: number): void {
    this.hashA ^= KEYS_A[key]
    this.hashB ^= KEYS_B[key]
  }

  /** Adds or removes a wall. Walls never share an edge, so XOR does both. */
  #toggleWall(code: MoveCode): void {
    const slot = (code - CELLS) >> 1
    const vertical = (code - CELLS) & 1
    const corner = (slot >> 3) * SIZE + (slot & 7)
    const across = vertical ? EAST : SOUTH
    const along = vertical ? SIZE : 1
    for (const cell of [corner, corner + along]) {
      this.#closed[cell] ^= 1 << across
      this.#closed[cell + STEP[across]] ^= 1 << (across ^ 1)
    }
    this.#slots[slot] ^= vertical + 1
    this.#toggleKey(PAWN_KEYS + code - CELLS)
  }

  /**
   * Whether a wall just placed makes `distances` out of date. It does not while
   * each of the four cells it touches still has a neighbour one step nearer.
   */
  #lengthensRoute(code: MoveCode, distances: Uint8Array): boolean {
    const slot = (code - CELLS) >> 1
    const corner = (slot >> 3) * SIZE + (slot & 7)
    return (
      this.#isCutOff(corner, distances) ||
      this.#isCutOff(corner + 1, distances) ||
      this.#isCutOff(corner + SIZE, distances) ||
      this.#isCutOff(corner + SIZE + 1, distances)
    )
  }

  #isCutOff(cell: number, distances: Uint8Array): boolean {
    const distance = distances[cell]
    if (distance === 0 || distance === UNREACHABLE) return false
    for (let direction = 0; direction < 4; direction++) {
      if (this.#open(cell, direction) && distances[cell + STEP[direction]] === distance - 1) return false
    }
    return true
  }

  /** Breadth-first search outwards from a player's goal row. */
  #measure(player: number): Uint8Array {
    const distances = this.#spare.pop() ?? new Uint8Array(CELLS)
    distances.fill(UNREACHABLE)
    const queue = this.#queue
    const goal = player === 0 ? 0 : CELLS - SIZE
    let end = 0
    for (let col = 0; col < SIZE; col++) {
      distances[goal + col] = 0
      queue[end++] = goal + col
    }
    for (let i = 0; i < end; i++) {
      const cell = queue[i]
      for (let direction = 0; direction < 4; direction++) {
        if (!this.#open(cell, direction)) continue
        const next = cell + STEP[direction]
        if (distances[next] !== UNREACHABLE) continue
        distances[next] = distances[cell] + 1
        queue[end++] = next
      }
    }
    return distances
  }

  #restoreDistances(before0: Uint8Array, before1: Uint8Array): void {
    if (this.#distances[0] !== before0) this.#spare.push(this.#distances[0])
    if (this.#distances[1] !== before1) this.#spare.push(this.#distances[1])
    this.#distances[0] = before0
    this.#distances[1] = before1
  }

  /** Every wall, legal or not, across one shortest path of `player`. */
  #wallsAcrossPath(player: number): Set<MoveCode> {
    const walls = new Set<MoveCode>()
    const distances = this.#distances[player]
    let cell = this.#pawns[player]
    while (distances[cell] > 0) {
      let direction = 0
      while (!this.#open(cell, direction) || distances[cell + STEP[direction]] !== distances[cell] - 1) direction++
      const next = cell + STEP[direction]
      const vertical = direction >= WEST ? 1 : 0
      const corner = Math.min(cell, next)
      const row = Math.floor(corner / SIZE)
      const col = corner % SIZE
      // Two walls cover the edge between the cells: one from each side.
      if (row < SLOTS && col < SLOTS) walls.add(CELLS + (row * SLOTS + col) * 2 + vertical)
      if (vertical && row > 0) walls.add(CELLS + ((row - 1) * SLOTS + col) * 2 + 1)
      if (!vertical && col > 0) walls.add(CELLS + (row * SLOTS + col - 1) * 2)
      cell = next
    }
    return walls
  }

  /** Whether the slot is one of the four at the corners of a player's pawn. */
  #isBeside(row: number, col: number, player: number): boolean {
    const pawn = this.#pawns[player]
    const down = Math.floor(pawn / SIZE) - row
    const right = (pawn % SIZE) - col
    return (down === 0 || down === 1) && (right === 0 || right === 1)
  }

  #slot(row: number, col: number): number {
    return row >= 0 && row < SLOTS && col >= 0 && col < SLOTS ? this.#slots[row * SLOTS + col] : 0
  }

  /** Whether half of the wall is taken by a neighbour in the same line. */
  #overlaps(row: number, col: number, vertical: number): boolean {
    return vertical
      ? this.#slot(row - 1, col) === 2 || this.#slot(row + 1, col) === 2
      : this.#slot(row, col - 1) === 1 || this.#slot(row, col + 1) === 1
  }

  /** Whether the wall touches one already placed, in line or at a right angle. */
  #continuesWall(row: number, col: number, vertical: number): boolean {
    const down = vertical
    const right = 1 - vertical
    const mine = vertical + 1
    const crossing = 2 - vertical
    for (const sign of [-1, 1]) {
      if (this.#slot(row + 2 * sign * down, col + 2 * sign * right) === mine) return true
      if (this.#slot(row + sign * down, col + sign * right) === crossing) return true
      // A crossing wall whose own end meets the middle of this one.
      if (this.#slot(row + sign * right, col + sign * down) === crossing) return true
    }
    return false
  }
}
