import { describe, expect, it } from 'vitest'
import { matchCategoryByPrefix } from './categoryMatch.ts'
import type { Category } from './types.ts'

const time = '2026-11-20T10:00:00.000Z'
const category = (id: string, name: string, deleted = false): Category => ({
  id,
  name,
  createdAt: time,
  updatedAt: time,
  ...(deleted ? { deletedAt: time } : {}),
})

const categories = [
  category('food', 'Food'),
  category('fuel', 'Fuel'),
  category('fees', 'Fees', true),
  category('rent', 'Rent'),
  category('road', '  Road trips'),
]

describe('picking a category by the start of its name', () => {
  it('picks the category whose name starts with what was typed', () => {
    expect(matchCategoryByPrefix(categories, 'fo')?.id).toBe('food')
    expect(matchCategoryByPrefix(categories, 'Rent')?.id).toBe('rent')
  })

  it('picks the first match in the order given when several match', () => {
    expect(matchCategoryByPrefix(categories, 'f')?.id).toBe('food')
    expect(matchCategoryByPrefix(categories, 'fu')?.id).toBe('fuel')
  })

  it('ignores case and surrounding whitespace, in both what was typed and the name', () => {
    expect(matchCategoryByPrefix(categories, '  FO ')?.id).toBe('food')
    expect(matchCategoryByPrefix(categories, 'road')?.id).toBe('road')
  })

  it('never picks a deleted category', () => {
    expect(matchCategoryByPrefix(categories, 'fe')).toBeUndefined()
  })

  it('picks nothing when nothing was typed', () => {
    expect(matchCategoryByPrefix(categories, '')).toBeUndefined()
    expect(matchCategoryByPrefix(categories, '   ')).toBeUndefined()
  })

  it('picks nothing when no name starts with what was typed', () => {
    expect(matchCategoryByPrefix(categories, 'xyz')).toBeUndefined()
    // A match in the middle of a name doesn't count.
    expect(matchCategoryByPrefix(categories, 'ood')).toBeUndefined()
  })
})
