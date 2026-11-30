import { useState, type FormEvent } from 'react'
import type { ExpenseTracker, ValidationError } from '../domain/expenseTracker.ts'
import { toAmountText } from '../domain/money.ts'
import { OTHER_CATEGORY_ID, type Expense } from '../domain/types.ts'
import { useSaveCheck } from './saveCheck.ts'

interface ExpenseFormProps {
  tracker: ExpenseTracker
  expense: Expense
  onSaved: () => void
  onCancel: () => void
}

/** Edits every field of `expense` in place, under the tracker's validation rules. */
export function ExpenseForm({ tracker, expense, onSaved, onCancel }: ExpenseFormProps) {
  const today = tracker.today()
  const [amount, setAmount] = useState(toAmountText(expense.amount))
  const [description, setDescription] = useState(expense.description)
  const [expenseDate, setExpenseDate] = useState(expense.expenseDate)
  const [chosenCategoryId, setCategoryId] = useState(expense.categoryId)
  // If the chosen category has since been deleted, its expenses went to Other, so the form follows.
  const categoryId = tracker.categories().some((c) => c.id === chosenCategoryId) ? chosenCategoryId : OTHER_CATEGORY_ID
  const [error, setError] = useState<ValidationError | null>(null)
  const checkSave = useSaveCheck()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const result = checkSave(await tracker.editExpense(expense.id, { amount, description, expenseDate, categoryId }))
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    onSaved()
  }

  const invalid = (field: ValidationError['field']) => error?.field === field || undefined

  return (
    <form className="expense-form" onSubmit={submit} noValidate>
      <h2>Edit expense</h2>
      <label>
        Amount (₹)
        <input
          inputMode="decimal"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={invalid('amount')}
        />
      </label>
      <label>
        Description
        <input
          placeholder="What was it for?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-invalid={invalid('description')}
        />
      </label>
      <label>
        Expense date
        <input
          type="date"
          max={today}
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
          aria-invalid={invalid('expenseDate')}
        />
      </label>
      <label>
        Category
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-invalid={invalid('categoryId')}>
          {tracker.categories().map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="error" role="alert">
          {error.message}
        </p>
      )}
      <div className="form-actions">
        <button type="submit">Save changes</button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
