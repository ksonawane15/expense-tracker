import { categoryNameKey, isLive, type Category } from './types.ts'

/**
 * The category picked by typing the start of its name, as in the add row:
 * the first live category, in the order given, whose name starts with `typed`,
 * ignoring case and surrounding whitespace. `fo` → Food. Nothing typed, or no
 * match, gives `undefined`; deleted categories never match.
 */
export function matchCategoryByPrefix(categories: readonly Category[], typed: string): Category | undefined {
  const prefix = categoryNameKey(typed)
  if (prefix === '') return undefined
  return categories.find((c) => isLive(c) && categoryNameKey(c.name).startsWith(prefix))
}
