import { useEffect, useRef, useState } from 'react'
import { formatMonth } from '../domain/calendarDate.ts'
import type { ExpenseTracker } from '../domain/expenseTracker.ts'
import { formatAmount } from '../domain/money.ts'
import { AddExpenseRow } from './AddExpenseRow.tsx'
import { DataSafetyNotices } from './DataSafetyNotices.tsx'
import { ExpenseList } from './ExpenseList.tsx'
import { useMediaQuery, WIDE_SCREEN } from './useMediaQuery.ts'
import { useShortcuts } from './useShortcuts.ts'

export type ListTab = 'expenses' | 'income' | 'recurring'

const TABS: { tab: ListTab; label: string; key: string }[] = [
  { tab: 'expenses', label: 'Expenses', key: 'e' },
  { tab: 'income', label: 'Income', key: 'i' },
  { tab: 'recurring', label: 'Recurring', key: 'r' },
]

interface MonthViewProps {
  tracker: ExpenseTracker
  refresh: () => void
  month: string
  onMonthChange: (month: string) => void
  tab: ListTab
  onTabChange: (tab: ListTab) => void
  onOpenSettings: () => void
  onImport: () => void
}

/**
 * The month view. On a wide screen: the header with the month switcher and
 * summary, then three columns: category totals (budgets later), the tabbed
 * lists, and charts. On a phone the same content is stacked in one column,
 * and the add row opens from a button.
 */
export function MonthView({ tracker, refresh, month, onMonthChange, tab, onTabChange, onOpenSettings, onImport }: MonthViewProps) {
  const wide = useMediaQuery(WIDE_SCREEN)
  const [addOpen, setAddOpen] = useState(false)
  const showAddRow = wide || addOpen
  const amountRef = useRef<HTMLInputElement>(null)
  /** Bumped to move focus to the amount once the add row is on screen. */
  const [focusRequest, setFocusRequest] = useState(0)
  useEffect(() => {
    if (focusRequest > 0) amountRef.current?.focus()
  }, [focusRequest])

  function startNewExpense() {
    onTabChange('expenses')
    setAddOpen(true)
    setFocusRequest((n) => n + 1)
  }

  useShortcuts({
    n: startNewExpense,
    '[': () => onMonthChange(tracker.previousMonth(month)),
    ']': () => onMonthChange(tracker.nextMonth(month)),
    ...Object.fromEntries(TABS.map(({ tab, key }) => [key, () => onTabChange(tab)])),
  })

  const categoryTotals = tracker.categoryTotals(month)
  const monthName = formatMonth(month)

  return (
    <main className="month-view">
      <div className="month-notices">
        <DataSafetyNotices tracker={tracker} refresh={refresh} onImport={onImport} />
      </div>

      <header className="month-header">
        <h1>Expenses</h1>
        <nav className="month-switcher" aria-label="Month">
          <button
            type="button"
            className="secondary"
            onClick={() => onMonthChange(tracker.previousMonth(month))}
            aria-label="Previous month"
            title="Previous month ( [ )"
          >
            ‹
          </button>
          <p className="month" aria-live="polite">
            {monthName}
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => onMonthChange(tracker.nextMonth(month))}
            aria-label="Next month"
            title="Next month ( ] )"
          >
            ›
          </button>
        </nav>
        <dl className="month-summary">
          <div>
            <dt>Monthly total</dt>
            <dd className="monthly-total">{formatAmount(tracker.monthlyTotal(month))}</dd>
          </div>
        </dl>
        <button type="button" className="settings-button" onClick={onOpenSettings} aria-label="Settings" title="Settings ( , )">
          <GearIcon />
        </button>
      </header>

      <section className="month-left" aria-labelledby="category-totals-heading">
        <h2 id="category-totals-heading">By category</h2>
        {categoryTotals.length === 0 ? (
          <p className="empty">No expenses in {monthName}.</p>
        ) : (
          <ul className="category-totals">
            {categoryTotals.map((c) => (
              <li key={c.categoryId}>
                <span className="category-name">{c.name}</span>
                <span className="category-total">{formatAmount(c.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="month-center" aria-label="Lists">
        <div className="tabs" role="tablist" aria-label="Lists">
          {TABS.map((t) => (
            <button
              key={t.tab}
              type="button"
              role="tab"
              id={`tab-${t.tab}`}
              aria-selected={tab === t.tab}
              aria-controls={`panel-${t.tab}`}
              aria-keyshortcuts={t.key}
              onClick={() => onTabChange(t.tab)}
            >
              {t.label} <kbd>{t.key}</kbd>
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'expenses' && (
            <>
              {showAddRow ? (
                <>
                  <AddExpenseRow tracker={tracker} amountRef={amountRef} onSaved={refresh} />
                  {!wide && (
                    <button type="button" className="secondary add-close" onClick={() => setAddOpen(false)}>
                      Done adding
                    </button>
                  )}
                </>
              ) : (
                <button type="button" className="add-open" onClick={startNewExpense}>
                  Add expense
                </button>
              )}
              <ExpenseList tracker={tracker} month={month} onChanged={refresh} />
            </>
          )}
          {tab === 'income' && <p className="empty">Recording income is coming soon.</p>}
          {tab === 'recurring' && <p className="empty">Recurring expenses and income are coming soon.</p>}
        </div>
      </section>

      <section className="month-right" aria-labelledby="charts-heading">
        <h2 id="charts-heading">Charts</h2>
        <p className="empty">Charts are coming soon.</p>
      </section>

      <footer className="key-hints" aria-label="Keyboard shortcuts">
        <kbd>n</kbd> new expense · <kbd>[</kbd> <kbd>]</kbd> month · <kbd>e</kbd> <kbd>i</kbd> <kbd>r</kbd> tabs ·{' '}
        <kbd>,</kbd> settings
      </footer>
    </main>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}
