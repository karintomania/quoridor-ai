import { describe, expect, it } from 'vitest'
import { createGame } from './board'
import { pawnMoves } from './pawn'
import { cells, position } from './testing'

describe('pawn steps', () => {
  it('moves one orthogonal step from the start, staying on the board', () => {
    expect(cells(pawnMoves(createGame()))).toEqual(cells([
      { row: 7, col: 4 },
      { row: 8, col: 3 },
      { row: 8, col: 5 },
    ]))
  })

  it('has four steps in the open', () => {
    const state = position({ pawns: [{ row: 4, col: 4 }, { row: 0, col: 0 }] })
    expect(cells(pawnMoves(state))).toEqual(['3,4', '4,3', '4,5', '5,4'])
  })

  it('cannot step through walls', () => {
    const state = position({
      pawns: [{ row: 4, col: 4 }, { row: 0, col: 0 }],
      walls: [
        { row: 3, col: 4, orientation: 'h' },
        { row: 4, col: 3, orientation: 'v' },
      ],
    })
    expect(cells(pawnMoves(state))).toEqual(['4,5', '5,4'])
  })

  it('moves the pawn of the player whose turn it is', () => {
    const state = position({ turn: 1 })
    expect(cells(pawnMoves(state))).toEqual(['0,3', '0,5', '1,4'])
  })
})

describe('facing the opponent', () => {
  const me = { row: 4, col: 4 }
  const them = { row: 3, col: 4 }

  it('jumps straight over, and cannot land on the opponent', () => {
    const state = position({ pawns: [me, them] })
    expect(cells(pawnMoves(state))).toEqual(['2,4', '4,3', '4,5', '5,4'])
  })

  it('cannot jump when a wall separates the two pawns', () => {
    const state = position({ pawns: [me, them], walls: [{ row: 3, col: 4, orientation: 'h' }] })
    expect(cells(pawnMoves(state))).toEqual(['4,3', '4,5', '5,4'])
  })

  it('steps diagonally when a wall is behind the opponent', () => {
    const state = position({ pawns: [me, them], walls: [{ row: 2, col: 4, orientation: 'h' }] })
    expect(cells(pawnMoves(state))).toEqual(['3,3', '3,5', '4,3', '4,5', '5,4'])
  })

  it('steps diagonally when the board edge is behind the opponent', () => {
    const state = position({ pawns: [{ row: 1, col: 4 }, { row: 0, col: 4 }] })
    expect(cells(pawnMoves(state))).toEqual(['0,3', '0,5', '1,3', '1,5', '2,4'])
  })

  it('omits a diagonal that a wall cuts off from the opponent', () => {
    const state = position({
      pawns: [me, them],
      walls: [
        { row: 2, col: 4, orientation: 'h' },
        { row: 2, col: 3, orientation: 'v' },
      ],
    })
    expect(cells(pawnMoves(state))).toEqual(['3,5', '4,3', '4,5', '5,4'])
  })

  it('jumps sideways too', () => {
    const state = position({ pawns: [me, { row: 4, col: 5 }] })
    expect(cells(pawnMoves(state))).toEqual(['3,4', '4,3', '4,6', '5,4'])
  })
})
