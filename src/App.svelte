<script lang="ts">
  import Board from './ui/Board.svelte'
  import { Session } from './ui/session.svelte'
  import Setup from './ui/Setup.svelte'
  import Status from './ui/Status.svelte'

  let { session = new Session() }: { session?: Session } = $props()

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
  const result = $derived.by(() => {
    if (!game || game.winner === null) return null
    return names[game.winner] === 'You' ? 'You win!' : `${names[game.winner]} wins!`
  })
</script>

<main>
  <h1>Quoridor</h1>

  {#if !game}
    <Setup initial={session.settings} onstart={(settings) => session.start(settings)} />
  {:else}
    <Status state={game} {names} {headline} onnewgame={() => session.reset()} />
    {#if session.error}
      <p role="alert">{session.error}</p>
    {/if}
    <div class="table">
      <Board
        state={game}
        {names}
        flipped={session.flipped}
        interactive={session.inputEnabled}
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
  {/if}
</main>

<style>
  main {
    /* Never wider than the window is tall, so the whole board stays in view. */
    width: min(100%, 36rem, max(20rem, 100dvh - 13rem));
    margin: 0 auto;
    padding: 0.75rem;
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
