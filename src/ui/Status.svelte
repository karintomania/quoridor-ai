<script lang="ts">
  import type { GameState } from '../engine/types'

  interface Props {
    state: GameState
    names: readonly [string, string]
    headline: string
    onnewgame: () => void
    /** Leave out to hide the undo button. */
    onundo?: () => void
    canUndo?: boolean
  }

  let { state: game, names, headline, onnewgame, onundo, canUndo = false }: Props = $props()
</script>

<header>
  <p role="status">{headline}</p>
  <div class="actions">
    {#if onundo}
      <button type="button" disabled={!canUndo} onclick={onundo}>Undo</button>
    {/if}
    <button type="button" onclick={onnewgame}>New game</button>
  </div>
</header>

<ul>
  {#each names as name, player (player)}
    <li
      class={{ active: game.winner === null && game.turn === player }}
      aria-label="{name}: {game.wallsLeft[player]} walls left"
    >
      <span class="dot" style:background="var(--player-{player})"></span>
      <strong>{name}</strong>
      <span>{game.wallsLeft[player]} walls</span>
    </li>
  {/each}
</ul>

<style>
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
  }

  p {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }

  ul {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin: 0.75rem 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    border: 2px solid var(--border);
    border-radius: 0.75rem;
    padding: 0.4rem 0.6rem;
  }

  li.active {
    border-color: var(--text);
  }

  li span:last-child {
    margin-left: auto;
    color: var(--muted);
    white-space: nowrap;
  }

  .dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
  }
</style>
