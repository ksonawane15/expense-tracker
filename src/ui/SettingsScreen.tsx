import { useEffect, useRef } from 'react'
import type { ExpenseTracker } from '../domain/expenseTracker.ts'
import { CategoryManager } from './CategoryManager.tsx'
import { downloadExport } from './download.ts'
import { useShortcuts } from './useShortcuts.ts'

interface SettingsScreenProps {
  tracker: ExpenseTracker
  refresh: () => void
  onClose: () => void
  onImport: () => void
}

/**
 * Settings, opened from the gear in the header or with `,`: categories, and
 * the user's data (Export backup, Import). Later slices add payment methods,
 * budgets and Export CSV sections. Escape goes back to the month view.
 */
export function SettingsScreen({ tracker, refresh, onClose, onImport }: SettingsScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  // Moves focus into the screen, so keyboard and screen-reader users start at its top.
  useEffect(() => heading.current?.focus(), [])
  useShortcuts({ Escape: onClose })

  return (
    <main className="app settings">
      <header className="settings-header">
        <button type="button" className="secondary back-button" onClick={onClose} title="Back (Esc)">
          ‹ Back
        </button>
        <h1 ref={heading} tabIndex={-1}>
          Settings
        </h1>
      </header>

      <CategoryManager tracker={tracker} onChanged={refresh} />

      <section className="data-controls" aria-labelledby="data-heading">
        <h2 id="data-heading">Your data</h2>
        <p>Your data is saved only on this device. Export a backup to a file to keep it safe, or import one.</p>
        <div className="data-actions">
          <button type="button" onClick={() => void downloadExport(tracker).then(refresh)}>
            Export backup
          </button>
          <button type="button" onClick={onImport}>
            Import
          </button>
        </div>
      </section>
    </main>
  )
}
