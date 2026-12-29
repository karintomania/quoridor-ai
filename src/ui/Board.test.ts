// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import { createGame } from '../engine/board'
import { position } from '../engine/testing'
import Board from './Board.svelte'

const setup = (props: Record<string, unknown> = {}) => {
  const onmove = vi.fn()
  const view = render(Board, {
    state: createGame(),
    names: ['Player 1', 'Player 2'],
    flipped: false,
    interactive: true,
    onmove,
    ...props,
  })
  return { onmove, ...view }
}

const slot = (name: string) => screen.getByLabelText(name)
const preview = () => screen.queryByTestId('preview')

const tap = async (element: Element) => {
  await fireEvent.pointerDown(element, { pointerType: 'touch' })
  await fireEvent.click(element)
}

describe('Board', () => {
  it('labels all 81 cells and 128 wall slots', () => {
    setup()
    expect(screen.getAllByLabelText(/^Cell /)).toHaveLength(81)
    expect(screen.getAllByLabelText(/^(Horizontal|Vertical) wall /)).toHaveLength(128)
    expect(screen.getByLabelText('Cell e1, Player 1')).toBeTruthy()
    expect(screen.getByLabelText('Cell e9, Player 2')).toBeTruthy()
  })

  it('offers only the legal pawn moves, and reports the one clicked', async () => {
    const { onmove } = setup()
    expect(screen.getAllByRole('button', { name: /^Cell / })).toHaveLength(3)
    await fireEvent.click(screen.getByRole('button', { name: 'Cell e2, move here' }))
    expect(onmove).toHaveBeenCalledWith({ type: 'pawn', to: { row: 7, col: 4 } })
  })

  it('moves with the keyboard', async () => {
    const { onmove } = setup()
    await fireEvent.keyDown(screen.getByLabelText('Cell e2, move here'), { key: 'Enter' })
    expect(onmove).toHaveBeenCalledOnce()
  })

  it('previews a wall on hover and places it on click', async () => {
    const { onmove } = setup()
    expect(preview()).toBeNull()
    await fireEvent.pointerEnter(slot('Horizontal wall a1'), { pointerType: 'mouse' })
    expect(preview()!.classList.contains('invalid')).toBe(false)
    await fireEvent.click(slot('Horizontal wall a1'))
    expect(onmove).toHaveBeenCalledWith({ type: 'wall', wall: { row: 7, col: 0, orientation: 'h' } })
    await fireEvent.pointerLeave(slot('Horizontal wall a1'))
    expect(preview()).toBeNull()
  })

  it('marks an illegal wall and does not place it', async () => {
    const { onmove } = setup({ state: position({ walls: [{ row: 7, col: 0, orientation: 'h' }] }) })
    await fireEvent.pointerEnter(slot('Vertical wall a1'), { pointerType: 'mouse' })
    expect(preview()!.classList.contains('invalid')).toBe(true)
    await fireEvent.click(slot('Vertical wall a1'))
    expect(onmove).not.toHaveBeenCalled()
  })

  it('needs a second tap to place a wall on a touch screen', async () => {
    const { onmove } = setup()
    await tap(slot('Vertical wall d4'))
    expect(onmove).not.toHaveBeenCalled()
    expect(preview()).not.toBeNull()

    await tap(slot('Vertical wall e5')) // a different slot only moves the preview
    expect(onmove).not.toHaveBeenCalled()

    await tap(slot('Vertical wall e5'))
    expect(onmove).toHaveBeenCalledWith({ type: 'wall', wall: { row: 3, col: 4, orientation: 'v' } })
  })

  it('takes no input while it is not interactive', async () => {
    const { onmove } = setup({ interactive: false })
    expect(screen.queryAllByRole('button', { name: /^Cell / })).toHaveLength(0)
    await fireEvent.pointerEnter(slot('Horizontal wall a1'), { pointerType: 'mouse' })
    await fireEvent.click(slot('Horizontal wall a1'))
    expect(preview()).toBeNull()
    expect(onmove).not.toHaveBeenCalled()
  })

  it('draws a line along each path it is given', () => {
    setup({ paths: [[{ row: 8, col: 4 }, { row: 7, col: 4 }], [{ row: 0, col: 4 }, { row: 1, col: 4 }]] })
    const points = (player: number) => screen.getByTestId(`path-${player}`).getAttribute('points')!.split(' ')
    expect(points(0)).toHaveLength(2)
    expect(points(0)[0]).not.toBe(points(1)[0])
  })

  it('turns the board around when flipped', () => {
    const y = (name: string) => Number(screen.getByLabelText(name).getAttribute('y'))
    setup({ flipped: true })
    expect(y('Cell e9, Player 2')).toBeGreaterThan(y('Cell e1, Player 1'))
  })
})
