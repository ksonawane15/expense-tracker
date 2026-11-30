import { useEffect, useRef } from 'react'

/** Input types that take typed text; keys pressed in them are typing, not shortcuts. */
const BUTTON_LIKE_INPUTS = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image'])

/** True when a key pressed on `target` is typing into a field, so it must not run a shortcut. */
export function isTypingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  return target instanceof HTMLInputElement && !BUTTON_LIKE_INPUTS.has(target.type)
}

/**
 * Runs `shortcuts[key]` when that key is pressed anywhere on the page, except
 * while typing in a field or with Ctrl, Alt or ⌘ held, which belong to the
 * browser. The page's default for the key is prevented, so `n` doesn't also
 * type an "n" into the field it focuses.
 */
export function useShortcuts(shortcuts: Record<string, () => void>) {
  const latest = useRef(shortcuts)
  useEffect(() => {
    latest.current = shortcuts
  })
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || isTypingIn(event.target)) return
      const run = latest.current[event.key]
      if (!run) return
      event.preventDefault()
      run()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
