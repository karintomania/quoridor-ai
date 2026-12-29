<script lang="ts" module>
  import type { SearchResult } from '../ai/minimax/search'
  import type { GameState } from '../engine/types'

  export type Analyse = (state: GameState, options: { signal: AbortSignal }) => Promise<SearchResult>
</script>

<script lang="ts">
  import { WIN } from '../ai/minimax/search'
  import type { Cell, Player } from '../engine/types'

  interface Props {
    state: GameState
    names: readonly [string, string]
    /** A positive evaluation favours this player. */
    viewer: Player
    paths: readonly (readonly Cell[])[]
    analyse: Analyse
  }

  let { state: game, names, viewer, paths, analyse }: Props = $props()

  /** The last finished search, kept on screen while the next one runs. */
  let analysis = $state.raw<{ game: GameState; result: SearchResult } | null>(null)
  let error = $state<string | null>(null)

  $effect(() => {
    const searched = game
    error = null
    if (searched.winner !== null) return
    const controller = new AbortController()
    analyse(searched, { signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted) analysis = { game: searched, result }
      },
      (cause) => {
        if (!controller.signal.aborted) error = cause instanceof Error ? cause.message : String(cause)
      },
    )
    return () => controller.abort()
  })

  const other = $derived<Player>(viewer === 0 ? 1 : 0)
  const busy = $derived(game.winner === null && !error && analysis?.game !== game)

  const is = (player: Player) => `${names[player]} ${names[player] === 'You' ? 'are' : 'is'}`

  /** The evaluation from the viewer's side, in words and as their share of the bar. */
  const verdict = $derived.by(() => {
    if (game.winner !== null) {
      const won = game.winner === viewer
      return { value: null, text: `${names[game.winner]} won`, share: won ? 1 : 0 }
    }
    if (!analysis) return null
    const { result, game: searched } = analysis
    const score = searched.turn === viewer ? result.score : -result.score
    const ahead = score > 0 ? viewer : other

    // Scores this close to WIN mean the search found the end of the game.
    const movesLeft = WIN - Math.abs(score)
    if (movesLeft < 1000) {
      const turns = Math.ceil(movesLeft / 2)
      return {
        value: null,
        text: `${is(ahead)} winning, in ${turns} ${turns === 1 ? 'move' : 'moves'}`,
        share: score > 0 ? 1 : 0,
      }
    }

    const steps = score / 100
    return {
      value: `${steps > 0 ? '+' : ''}${steps.toFixed(1)}`,
      text: Math.abs(steps) < 0.3 ? 'The game is even' : `${is(ahead)} ahead`,
      share: 0.5 + 0.5 * Math.tanh(steps / 4),
    }
  })

  const cellName = ({ row, col }: Cell) => `${'abcdefghi'[col]}${9 - row}`
</script>

<aside aria-label="Analysis">
  <section aria-busy={busy}>
    <h2>Evaluation</h2>
    {#if error}
      <p class="error">Could not evaluate: {error}</p>
    {:else if !verdict}
      <p class="note">Thinking…</p>
    {:else}
      <p class="verdict" data-testid="evaluation">
        {#if verdict.value}<span class="value">{verdict.value}</span>{/if}
        <span>{verdict.text}</span>
      </p>
      <div class="bar" style:background="var(--player-{other})" aria-hidden="true">
        <div style:background="var(--player-{viewer})" style:width="{verdict.share * 100}%"></div>
      </div>
      <p class="note">
        {#if busy}
          Updating…
        {:else if game.winner === null && analysis}
          In pawn steps, from {viewer === 0 && names[0] !== 'You' ? names[0] + '’s' : 'your'} side. Looked
          {analysis.result.depth} moves ahead.
        {/if}
      </p>
    {/if}
  </section>

  <section>
    <h2>Shortest path</h2>
    <ul>
      {#each paths as path, player (player)}
        <li data-testid="route-{player}">
          <p>
            <span class="dot" style:background="var(--player-{player})"></span>
            <strong>{names[player]}</strong>
            <span class="steps">{path.length - 1} {path.length === 2 ? 'step' : 'steps'}</span>
          </p>
          <p class="note">{path.map(cellName).join(' → ')}</p>
        </li>
      {/each}
    </ul>
    <p class="note">Jumps over a pawn are not counted.</p>
  </section>
</aside>

<style>
  section {
    border: 2px solid var(--border);
    border-radius: 0.75rem;
    padding: 0.6rem 0.75rem;
  }

  section + section {
    margin-top: 0.75rem;
  }

  h2 {
    margin: 0 0 0.5rem;
    font-size: 1rem;
  }

  p {
    margin: 0;
  }

  .verdict {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .value {
    font-size: 1.5rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .bar {
    height: 0.6rem;
    margin: 0.4rem 0;
    border-radius: 0.3rem;
    overflow: hidden;
  }

  .bar div {
    height: 100%;
    transition: width 0.2s ease;
  }

  .note {
    min-height: 1.2rem;
    font-size: 0.8125rem;
    color: var(--muted);
  }

  .error {
    color: var(--invalid);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    margin-bottom: 0.5rem;
  }

  li p:first-child {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .steps {
    margin-left: auto;
    white-space: nowrap;
  }

  .dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
  }
</style>
