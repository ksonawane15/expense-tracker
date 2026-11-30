import { createContext, useContext } from 'react'
import type { Result, ValidationError } from '../domain/expenseTracker.ts'

/** Tells the screen that a change was refused by storage: its save failed, or a newer version owns the data. */
export const ChangeRefusedContext = createContext<(field: ValidationError['field']) => void>(() => {})

/** Passes a change's result through, telling the screen when storage refused it. */
export function useSaveCheck() {
  const changeRefused = useContext(ChangeRefusedContext)
  return <T>(result: Result<T>): Result<T> => {
    if (!result.ok && (result.error.field === 'save' || result.error.field === 'newerVersion')) {
      changeRefused(result.error.field)
    }
    return result
  }
}
