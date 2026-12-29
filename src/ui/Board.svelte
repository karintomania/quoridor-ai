<script lang="ts">
  import { inBounds, sameCell, SIZE } from '../engine/board'
  import { pawnMoves } from '../engine/pawn'
  import type { Cell, GameState, Move, Player, Wall } from '../engine/types'
  import { wallMoves } from '../engine/walls'

  interface Props {
    state: GameState
    names: readonly [string, string]
    /** Draw player 1's side at the bottom. */
    flipped: boolean
    interactive: boolean
    /** Each player's route to their goal row, drawn under the pawns. */
    paths?: readonly (readonly Cell[])[]
    onmove: (move: Move) => void
  }

  let { state: game, names, flipped, interactive, paths = [], onmove }: Props = $props()

  // Geometry in SVG units. The gaps between cells hold the walls.
  const CELL = 9.5
  const GAP = 2.5
  const PITCH = CELL + GAP
  const EXTENT = SIZE * CELL + (SIZE - 1) * GAP
  const WALL = 2 * CELL + GAP

  // Wall hit areas: an arm either side of an intersection. The two arm shapes
  // meet at the centre without overlapping, and reach into the cells a little so
  // that they are wide enough to tap.
  const ARM = PITCH / 2
  const HALF = 2.5
  const HORIZONTAL_HIT: [number, number][] = [
    [-ARM, -HALF], [-HALF, -HALF], [0, 0], [HALF, -HALF], [ARM, -HALF],
    [ARM, HALF], [HALF, HALF], [0, 0], [-HALF, HALF], [-ARM, HALF],
  ]

  const FILES = 'abcdefghi'
  const cellName = ({ row, col }: Cell) => `${FILES[col]}${SIZE - row}`
  /** Named after the cell whose top right corner the wall is centred on. */
  const wallName = ({ row, col, orientation }: Wall) =>
    `${orientation === 'h' ? 'Horizontal' : 'Vertical'} wall ${FILES[col]}${SIZE - 1 - row}`
  const wallKey = ({ row, col, orientation }: Wall) => `${orientation}${row}${col}`

  const cells: Cell[] = Array.from({ length: SIZE * SIZE }, (_, i) => ({
    row: Math.floor(i / SIZE),
    col: i % SIZE,
  }))
  const slots: Wall[] = cells
    .filter(({ row, col }) => inBounds({ row: row + 1, col: col + 1 }))
    .flatMap(({ row, col }) => [
      { row, col, orientation: 'h' as const },
      { row, col, orientation: 'v' as const },
    ])

  const targets = $derived(interactive && game.winner === null ? pawnMoves(game) : [])
  const legalWalls = $derived(new Set(interactive && game.winner === null ? wallMoves(game).map(wallKey) : []))

  /** The wall under the mouse or keyboard focus. */
  let hover = $state.raw<Wall | null>(null)
  /** The wall a touch player has tapped once and may confirm. */
  let armed = $state.raw<Wall | null>(null)
  let pointer = 'mouse'
  const preview = $derived(interactive ? (armed ?? hover) : null)

  $effect(() => {
    void game
    hover = null
    armed = null
  })

  const view = (index: number, last: number) => (flipped ? last - index : index)
  const x = (col: number) => view(col, SIZE - 1) * PITCH
  const y = (row: number) => view(row, SIZE - 1) * PITCH
  /** Centre of the intersection a wall sits on. */
  const centre = (index: number) => view(index, SIZE - 2) * PITCH + CELL + GAP / 2

  /** Each player's line runs a little off centre, so that shared stretches show both. */
  const route = (path: readonly Cell[], player: number) => {
    const offset = CELL / 2 + (player === 0 ? -1 : 1)
    return path.map(({ row, col }) => `${x(col) + offset},${y(row) + offset}`).join(' ')
  }

  function wallRect({ row, col, orientation }: Wall) {
    const long = { x: centre(col) - WALL / 2, y: centre(row) - GAP / 2, width: WALL, height: GAP }
    const tall = { x: centre(col) - GAP / 2, y: centre(row) - WALL / 2, width: GAP, height: WALL }
    return orientation === 'h' ? long : tall
  }

  function hitArea({ row, col, orientation }: Wall): string {
    return HORIZONTAL_HIT.map(([along, across]) => {
      const [dx, dy] = orientation === 'h' ? [along, across] : [across, along]
      return `${centre(col) + dx},${centre(row) + dy}`
    }).join(' ')
  }

  function place(wall: Wall) {
    if (legalWalls.has(wallKey(wall))) onmove({ type: 'wall', wall })
  }

  function clickWall(wall: Wall) {
    if (!interactive) return
    if (pointer === 'touch' && (!armed || wallKey(armed) !== wallKey(wall))) armed = wall
    else place(wall)
  }

  const activates = (event: KeyboardEvent) => event.key === 'Enter' || event.key === ' '

  function keydown(event: KeyboardEvent, action: () => void) {
    if (!activates(event)) return
    event.preventDefault()
    action()
  }
</script>

<svg viewBox="-1 -1 {EXTENT + 2} {EXTENT + 2}" role="group" aria-label="Board">
  {#each cells as cell (cellName(cell))}
    {const owner = $derived(game.pawns.findIndex((pawn) => sameCell(pawn, cell)))}
    {const target = $derived(targets.some((to) => sameCell(to, cell)))}
    {const move = $derived(() => target && onmove({ type: 'pawn', to: cell }))}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <rect
      class={['cell', `goal-${cell.row === 0 ? 0 : cell.row === SIZE - 1 ? 1 : 'none'}`, { target }]}
      x={x(cell.col)}
      y={y(cell.row)}
      width={CELL}
      height={CELL}
      rx="1"
      role={target ? 'button' : 'img'}
      tabindex={target ? 0 : undefined}
      aria-label="Cell {cellName(cell)}{owner >= 0 ? `, ${names[owner as Player]}` : target ? ', move here' : ''}"
      onclick={move}
      onkeydown={(event) => keydown(event, move)}
    />
    {#if target}
      <circle class="hint turn-{game.turn}" cx={x(cell.col) + CELL / 2} cy={y(cell.row) + CELL / 2} r="1.6" />
    {/if}
  {/each}

  {#each paths as path, player (player)}
    <polyline class="route player-{player}" data-testid="path-{player}" points={route(path, player)} />
  {/each}

  {#each game.pawns as pawn, player (player)}
    <circle
      class="pawn player-{player}"
      style:transform="translate({x(pawn.col) + CELL / 2}px, {y(pawn.row) + CELL / 2}px)"
      r="3.4"
    />
  {/each}

  {#each game.walls as wall (wallKey(wall))}
    <rect class="wall" {...wallRect(wall)} rx="1" />
  {/each}

  {#if preview}
    <rect
      class={['preview', { invalid: !legalWalls.has(wallKey(preview)) }]}
      data-testid="preview"
      {...wallRect(preview)}
      rx="1"
    />
  {/if}

  {#each slots as wall (wallKey(wall))}
    {const legal = $derived(legalWalls.has(wallKey(wall)))}
    <polygon
      class={['slot', { legal }]}
      points={hitArea(wall)}
      role="button"
      tabindex={legal ? 0 : -1}
      aria-disabled={!legal}
      aria-label={wallName(wall)}
      onpointerenter={(event) => {
        if (event.pointerType !== 'touch') hover = wall
      }}
      onpointerleave={() => (hover = null)}
      onpointerdown={(event) => (pointer = event.pointerType)}
      onfocus={() => (hover = wall)}
      onblur={() => (hover = null)}
      onclick={() => clickWall(wall)}
      onkeydown={(event) => keydown(event, () => place(wall))}
    />
  {/each}
</svg>

<p class="confirm" aria-live="polite">
  {armed && legalWalls.has(wallKey(armed)) ? 'Tap the wall again to place it' : ''}
</p>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
    background: var(--board);
    border-radius: 0.75rem;
    touch-action: manipulation;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }

  .cell {
    fill: var(--cell);
  }

  .cell.goal-0 {
    fill: color-mix(in srgb, var(--player-0) 18%, var(--cell));
  }

  .cell.goal-1 {
    fill: color-mix(in srgb, var(--player-1) 18%, var(--cell));
  }

  .cell.target {
    cursor: pointer;
  }

  .cell.target:hover,
  .cell.target:focus-visible {
    fill: var(--cell-hover);
    outline: none;
  }

  .hint {
    pointer-events: none;
    opacity: 0.55;
  }

  .hint.turn-0 {
    fill: var(--player-0);
  }

  .hint.turn-1 {
    fill: var(--player-1);
  }

  .pawn {
    pointer-events: none;
    stroke: var(--pawn-edge);
    stroke-width: 0.6;
    transition: transform 0.2s ease;
  }

  .player-0 {
    fill: var(--player-0);
  }

  .player-1 {
    fill: var(--player-1);
  }

  /* After the player colours, which would otherwise fill the line's corners. */
  .route {
    stroke-width: 1.2;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.7;
    pointer-events: none;
  }

  .route.player-0 {
    stroke: var(--player-0);
    fill: none;
  }

  .route.player-1 {
    stroke: var(--player-1);
    fill: none;
  }

  .wall {
    fill: var(--wall);
    pointer-events: none;
  }

  .preview {
    fill: var(--wall);
    opacity: 0.5;
    pointer-events: none;
  }

  .preview.invalid {
    fill: var(--invalid);
    opacity: 0.65;
  }

  .slot {
    fill: transparent;
    outline: none;
  }

  .slot.legal {
    cursor: pointer;
  }

  .confirm {
    min-height: 1.25rem;
    margin: 0.25rem 0 0;
    text-align: center;
    font-size: 0.875rem;
    color: var(--muted);
  }

  @media (prefers-reduced-motion: reduce) {
    .pawn {
      transition: none;
    }
  }
</style>
