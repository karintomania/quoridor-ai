<script lang="ts">
  import { useRegisterSW } from 'virtual:pwa-register/svelte'

  // Never reloads by itself, so an update cannot interrupt a game.
  const { needRefresh, updateServiceWorker } = useRegisterSW()
</script>

{#if $needRefresh}
  <div role="alert">
    <span>A new version is ready.</span>
    <button type="button" onclick={() => updateServiceWorker()}>Reload</button>
    <button type="button" onclick={() => needRefresh.set(false)}>Later</button>
  </div>
{/if}

<style>
  div {
    position: fixed;
    left: 50%;
    bottom: 1rem;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: max-content;
    max-width: calc(100% - 2rem);
    padding: 0.5rem 0.75rem;
    background: var(--bg);
    border: 2px solid var(--text);
    border-radius: 0.75rem;
  }
</style>
