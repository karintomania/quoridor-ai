// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.svelte'
import { Session } from './ui/session.svelte'

afterEach(() => vi.useRealTimers())

const click = (name: string | RegExp, role = 'button') => fireEvent.click(screen.getByRole(role, { name }))
const move = (cell: string) => click(`Cell ${cell}, move here`)

describe('App', () => {
  it('plays a two player game to the winner screen and back', async () => {
    render(App)
    await click('2 players', 'radio')
    await click('Start')
    expect(screen.getByRole('status').textContent).toContain('Player 1 to move')

    await click('Horizontal wall a1')
    expect(screen.getByLabelText('Player 1: 9 walls left')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Player 2 to move')

    // Player 2 heads down the d file, player 1 up the e file.
    for (const cell of ['d9', 'e2', 'd8', 'e3', 'd7', 'e4', 'd6', 'e5', 'd5', 'e6', 'd4', 'e7', 'd3', 'e8', 'd2', 'e9']) {
      await move(cell)
    }
    expect(screen.getByRole('dialog').textContent).toContain('Player 1 wins')

    await click('Play again')
    expect(screen.getByRole('status').textContent).toContain('Player 1 to move')

    await click('New game')
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  })

  it('plays against the computer moving second', async () => {
    vi.useFakeTimers()
    render(App, { session: new Session(100) })
    await click('Against the computer', 'radio')
    await click('Move second', 'radio')
    await click('Start')
    expect(screen.getByRole('status').textContent).toContain('Computer is thinking')

    await vi.advanceTimersByTimeAsync(100)
    expect(screen.getByRole('status').textContent).toContain('Your turn')
    expect(screen.getByLabelText('Cell e2, Computer')).toBeTruthy()
  })
})
