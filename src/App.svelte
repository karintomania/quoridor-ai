<script lang="ts">
  import { analyse as searchInWorker } from './ai/minimax'
  import { GOAL_ROW } from './engine/board'
  import { shortestPathToGoal } from './engine/path'
  import type { Player } from './engine/types'
  import Analysis, { type Analyse } from './ui/Analysis.svelte'
  import Board from './ui/Board.svelte'
  import { Session } from './ui/session.svelte'
  import Setup from './ui/Setup.svelte'
  import Status from './ui/Status.svelte'

  let { session = new Session(), analyse = searchInWorker }: { session?: Session; analyse?: Analyse } = $props()

  let analysing = $state(true)

  const game = $derived(session.game)
  const names = $derived.by((): [string, string] => {
    const { settings } = session
    if (settings.mode === '2p') return ['Player 1', 'Player 2']
    return settings.humanSide === 0 ? ['You', 'Computer'] : ['Computer', 'You']
  })
  const headline = $derived.by(() => {
    if (!game) return ''
    const { settings } = session
    if (game.winner !== null) return 'Game over'
    if (settings.mode === '2p') return `${names[game.turn]} to move`
    return game.turn === settings.humanSide ? 'Your turn' : 'Computer is thinking…'
  })
  /** Whose side the evaluation is told from. */
  const viewer = $derived<Player>(session.settings.mode === 'ai' ? session.settings.humanSide : 0)
  const paths = $derived(
    game?.pawns.map((pawn, player) => shortestPathToGoal(game.walls, pawn, GOAL_ROW[player])!) ?? [],
  )
  const result = $derived.by(() => {
    if (!game || game.winner === null) return null
    return names[game.winner] === 'You' ? 'You win!' : `${names[game.winner]} wins!`
  })
</script>

<main class={{ wide: game && analysing }}>
  <div class="play">
    <h1>Quoridor</h1>

    {#if !game}
      <Setup initial={session.settings} onstart={(settings) => session.start(settings)} />
    {:else}
      <Status
        state={game}
        {names}
        {headline}
        onnewgame={() => session.reset()}
        onundo={session.settings.mode === 'ai' ? () => session.undo() : undefined}
        canUndo={session.undosLeft > 0}
      />
      {#if session.error}
        <p role="alert">{session.error}</p>
      {/if}
      <div class="table">
        <Board
          state={game}
          {names}
          flipped={session.flipped}
          interactive={session.inputEnabled}
          paths={analysing ? paths : []}
          onmove={(move) => session.play(move)}
        />
        {#if result}
          <div class="winner">
            <div role="dialog" aria-labelledby="result">
              <h2 id="result">{result}</h2>
              <button type="button" onclick={() => session.start(session.settings)}>Play again</button>
            </div>
          </div>
        {/if}
      </div>
      <label class="toggle">
        <input type="checkbox" bind:checked={analysing} />
        Show analysis
      </label>
    {/if}
  </div>

  {#if game && analysing}
    <Analysis state={game} {names} {viewer} {paths} {analyse} />
  {/if}
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem;
  }

  .play,
  main > :global(aside) {
    /* Never wider than the window is tall, so the whole board stays in view. */
    width: min(100%, 36rem, max(20rem, 100dvh - 13rem));
  }

  /* With room to spare the pane sits beside the board, otherwise below it. */
  @media (min-width: 56rem) {
    main.wide {
      flex-direction: row;
      align-items: flex-start;
      justify-content: center;
    }

    .play {
      min-width: 0;
    }

    main > :global(aside) {
      flex: none;
      width: 17rem;
      margin-top: 2.5rem;
    }
  }

  .toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: max-content;
    min-height: 2.5rem;
    margin: 0.25rem auto 0;
    cursor: pointer;
  }

  h1 {
    margin: 0 0 0.75rem;
    font-size: 1.5rem;
  }

  .table {
    position: relative;
  }

  .winner {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--bg) 60%, transparent);
    border-radius: 0.75rem;
  }

  [role='dialog'] {
    background: var(--bg);
    border: 2px solid var(--text);
    border-radius: 0.75rem;
    padding: 1rem 2rem 1.25rem;
    text-align: center;
  }

  h2 {
    margin: 0 0 0.75rem;
  }

  [role='alert'] {
    color: var(--invalid);
  }
</style>
