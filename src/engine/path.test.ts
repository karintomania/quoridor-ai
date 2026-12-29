import { describe, expect, it } from 'vitest'
import { distanceToGoal } from './path'
import type { Wall } from './types'

describe('distanceToGoal', () => {
  it('is 8 from a starting cell on an empty board', () => {
    expect(distanceToGoal([], { row: 8, col: 4 }, 0)).toBe(8)
    expect(distanceToGoal([], { row: 0, col: 4 }, 8)).toBe(8)
  })

  it('is 0 on the goal row', () => {
    expect(distanceToGoal([], { row: 0, col: 2 }, 0)).toBe(0)
  })

  it('goes around walls', () => {
    const walls: Wall[] = [{ row: 7, col: 3, orientation: 'h' }]
    expect(distanceToGoal(walls, { row: 8, col: 4 }, 0)).toBe(9)
  })

  it('is Infinity when the goal cannot be reached', () => {
    // Boxes in the two left cells of the bottom row.
    const walls: Wall[] = [
      { row: 7, col: 0, orientation: 'h' },
      { row: 7, col: 1, orientation: 'v' },
    ]
    expect(distanceToGoal(walls, { row: 8, col: 0 }, 0)).toBe(Infinity)
  })
})
