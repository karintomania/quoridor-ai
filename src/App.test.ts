// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { search } from './ai/minimax/search'
import App from './App.svelte'
import type { Analyse } from './ui/Analysis.svelte'
import { Session } from './ui/session.svelte'

afterEach(() => vi.useRealTimers())

const click = (name: string | RegExp, role = 'button') => fireEvent.click(screen.getByRole(role, { name }))
const move = (cell: string) => click(`Cell ${cell}, move here`)
const analyse: Analyse = async (state) => search(state, { maxDepth: 1 })

describe('App', () => {
  it('plays a two player game to the winner screen and back', async () => {
    render(App, { props: { analyse } })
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
    render(App, { props: { session: new Session(100), analyse } })
    await click('Against the computer', 'radio')
    await click('Move second', 'radio')
    await click(/^Runner/, 'radio')
    await click('Start')
    expect(screen.getByRole('status').textContent).toContain('Computer is thinking')

    await vi.advanceTimersByTimeAsync(100)
    expect(screen.getByRole('status').textContent).toContain('Your turn')
    expect(screen.getByLabelText('Cell e2, Computer')).toBeTruthy()
  })

  it('undoes a turn against the computer only', async () => {
    vi.useFakeTimers()
    render(App, { props: { session: new Session(100), analyse } })
    await click('Against the computer', 'radio')
    await click(/^Runner/, 'radio')
    await click('Start')
    const undo = () => screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement
    expect(undo().disabled).toBe(true)

    await move('e2')
    await vi.advanceTimersByTimeAsync(100)
    await click('Undo')
    expect(screen.getByLabelText('Cell e1, You')).toBeTruthy()
    expect(screen.getByLabelText('Cell e9, Computer')).toBeTruthy()
    expect(undo().disabled).toBe(true)

    await click('New game')
    await click('2 players', 'radio')
    await click('Start')
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  })

  it('handicaps the computer, and remembers the choice', async () => {
    render(App, { props: { analyse } })
    await click('Against the computer', 'radio')
    await fireEvent.change(screen.getByRole('combobox', { name: "Computer's walls" }), { target: { selectedIndex: 0 } })
    await click('Start')
    expect(screen.getByLabelText('You: 10 walls left')).toBeTruthy()
    expect(screen.getByLabelText('Computer: 3 walls left')).toBeTruthy()

    await click('New game')
    expect((screen.getByRole('combobox', { name: "Computer's walls" }) as HTMLSelectElement).selectedIndex).toBe(0)
  })

  it('shows the evaluation and each shortest path, and can hide them', async () => {
    render(App, { props: { analyse } })
    await click('2 players', 'radio')
    await click('Start')

    expect(screen.getByTestId('route-0').textContent).toContain('8 steps')
    expect((await screen.findByTestId('evaluation')).textContent).toContain('Player 1 is ahead')

    // Player 2 walls off the square in front of player 1, who must go around.
    await move('e2')
    await click('Horizontal wall e2')
    expect(screen.getByTestId('route-0').textContent).toContain('8 steps')

    await click('Show analysis', 'checkbox')
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(screen.queryByTestId('path-0')).toBeNull()

    await click('Show analysis', 'checkbox')
    expect(screen.getByRole('complementary')).toBeTruthy()
    expect(screen.getByTestId('path-0')).toBeTruthy()
  })
})
