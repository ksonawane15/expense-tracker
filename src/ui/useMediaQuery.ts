import { useCallback, useSyncExternalStore } from 'react'

/** Whether the CSS media `query` matches now, re-rendering when that changes. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

/** The width from which the month view shows three columns; it must match the breakpoint in App.css. */
export const WIDE_SCREEN = '(min-width: 1024px)'
