import { useState } from 'react'
import { formatExpenseDate, formatMonth } from '../domain/calendarDate.ts'
import type { ExpenseTracker } from '../domain/expenseTracker.ts'
import { formatAmount } from '../domain/money.ts'
import type { Expense } from '../domain/types.ts'
import { ExpenseForm } from './ExpenseForm.tsx'
import { useSaveCheck } from './saveCheck.ts'

interface ExpenseListProps {
  tracker: ExpenseTracker
  month: string
  onChanged: () => void
}

/** The month's expenses, newest first, each editable in place or deletable after confirmation. */
export function ExpenseList({ tracker, month, onChanged }: ExpenseListProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const checkSave = useSaveCheck()
  const expenses = tracker.expensesInMonth(month)
  const categoryNames = new Map(tracker.categories().map((c) => [c.id, c.name]))

  async function deleteExpense(expense: Expense) {
    const summary = `${expense.description} (${formatAmount(expense.amount)})`
    if (!window.confirm(`Delete the expense "${summary}"? This can't be undone.`)) return
    // If it was already gone there is nothing to undo; refreshing shows the list as it is.
    const result = checkSave(await tracker.deleteExpense(expense.id))
    if (result.ok && editingId === expense.id) setEditingId(null)
    onChanged()
  }

  if (expenses.length === 0) return <p className="empty">Nothing recorded for {formatMonth(month)}.</p>

  return (
    <ul className="expense-list" aria-label={`Expenses in ${formatMonth(month)}`}>
      {expenses.map((e) =>
        e.id === editingId ? (
          <li key={e.id} className="editing">
            <ExpenseForm
              tracker={tracker}
              expense={e}
              onSaved={() => {
                setEditingId(null)
                onChanged()
              }}
              onCancel={() => setEditingId(null)}
            />
          </li>
        ) : (
          <li key={e.id}>
            <span className="expense-date">{formatExpenseDate(e.expenseDate)}</span>
            <span className="expense-description">
              {e.description}
              <span className="expense-category">{categoryNames.get(e.categoryId)}</span>
            </span>
            <span className="expense-amount">{formatAmount(e.amount)}</span>
            <span className="expense-actions">
              <button type="button" onClick={() => setEditingId(e.id)} aria-label={`Edit ${e.description}`}>
                Edit
              </button>
              <button type="button" className="danger" onClick={() => deleteExpense(e)} aria-label={`Delete ${e.description}`}>
                Delete
              </button>
            </span>
          </li>
        ),
      )}
    </ul>
  )
}
