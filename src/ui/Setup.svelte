<script lang="ts">
  import { agents } from '../ai/registry'
  import { MIN_WALLS, WALLS_PER_PLAYER } from '../engine/board'
  import type { Player } from '../engine/types'
  import type { Settings } from './session.svelte'

  let { initial, onstart }: { initial: Settings; onstart: (settings: Settings) => void } = $props()

  // Start from the last game's choices; later changes to `initial` don't matter.
  // svelte-ignore state_referenced_locally
  const last = initial
  let mode = $state(last.mode)
  let side = $state<Player>(last.mode === 'ai' ? last.humanSide : 0)
  let agentId = $state(last.mode === 'ai' ? last.agent.id : agents[0].id)
  let aiWalls = $state((last.mode === 'ai' && last.aiWalls) || WALLS_PER_PLAYER)
  const wallChoices = Array.from({ length: WALLS_PER_PLAYER - MIN_WALLS + 1 }, (_, i) => MIN_WALLS + i)

  function submit(event: SubmitEvent) {
    event.preventDefault()
    const agent = agents.find((a) => a.id === agentId)!
    onstart(mode === '2p' ? { mode } : { mode, humanSide: side, agent, aiWalls })
  }
</script>

<form onsubmit={submit}>
  <fieldset>
    <legend>Game</legend>
    <label><input type="radio" bind:group={mode} value="2p" /> 2 players</label>
    <label><input type="radio" bind:group={mode} value="ai" /> Against the computer</label>
  </fieldset>

  {#if mode === 'ai'}
    <fieldset>
      <legend>Your side</legend>
      <label><input type="radio" bind:group={side} value={0} /> Move first</label>
      <label><input type="radio" bind:group={side} value={1} /> Move second</label>
    </fieldset>

    {#if agents.length > 1}
      <fieldset>
        <legend>Opponent</legend>
        {#each agents as agent (agent.id)}
          <label>
            <input type="radio" bind:group={agentId} value={agent.id} />
            {agent.name}
            <span class="strength">{agent.strength}</span>
          </label>
        {/each}
      </fieldset>
    {/if}

    <fieldset>
      <legend>Handicap</legend>
      <label>
        Computer's walls
        <select bind:value={aiWalls}>
          {#each wallChoices as count (count)}
            <option value={count}>{count}</option>
          {/each}
        </select>
      </label>
    </fieldset>
  {/if}

  <button type="submit">Start</button>

  <p>
    Reach the far side first. Each turn, move your pawn one square or place a wall. Walls may slow a
    player down but never shut them out.
  </p>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  fieldset {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 0.25rem 1rem 0.5rem;
  }

  legend {
    padding: 0 0.25rem;
    font-weight: 600;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.5rem;
    cursor: pointer;
  }

  select {
    font: inherit;
    padding: 0.25rem 0.5rem;
  }

  .strength {
    color: var(--muted);
    font-size: 0.875rem;
  }

  p {
    color: var(--muted);
    font-size: 0.875rem;
  }
</style>
