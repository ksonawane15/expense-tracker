import { useId, useState, type FormEvent, type RefObject } from 'react'
import { matchCategoryByPrefix } from '../domain/categoryMatch.ts'
import type { ExpenseTracker, ValidationError } from '../domain/expenseTracker.ts'
import { useSaveCheck } from './saveCheck.ts'

interface AddExpenseRowProps {
  tracker: ExpenseTracker
  /** The amount field, focused by the `n` key and again after each save. */
  amountRef: RefObject<HTMLInputElement | null>
  onSaved: () => void
}

/**
 * The fast add row: amount, description, category picked by typing the start
 * of its name, and expense date (today unless changed). Enter saves, clears
 * the amount and description and returns to the amount, so the next expense
 * can be typed straight away; the category and date stay as they were.
 */
export function AddExpenseRow({ tracker, amountRef, onSaved }: AddExpenseRowProps) {
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [categoryText, setCategoryText] = useState('')
  const [expenseDate, setExpenseDate] = useState(() => tracker.today())
  const [error, setError] = useState<ValidationError | null>(null)
  const checkSave = useSaveCheck()
  const matchId = useId()
  const errorId = useId()
  const category = matchCategoryByPrefix(tracker.categories(), categoryText)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { amount, description, expenseDate, categoryId: category?.id ?? '' }
    const result = checkSave(await tracker.addExpense(input))
    if (!result.ok) {
      setError(result.error.field === 'categoryId' ? { field: 'categoryId', message: noMatchMessage(categoryText) } : result.error)
      return
    }
    setError(null)
    setAmount('')
    setDescription('')
    amountRef.current?.focus()
    onSaved()
  }

  const invalid = (field: ValidationError['field']) => error?.field === field || undefined
  const describedBy = (field: ValidationError['field']) => (error?.field === field ? errorId : undefined)

  return (
    <form
      className="add-row"
      onSubmit={submit}
      noValidate
      aria-label="Add an expense"
      onKeyDown={(e) => e.key === 'Escape' && e.target instanceof HTMLElement && e.target.blur()}
    >
      <label className="add-field add-amount">
        <span>Amount (₹)</span>
        <input
          ref={amountRef}
          inputMode="decimal"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={invalid('amount')}
          aria-describedby={describedBy('amount')}
        />
      </label>
      <label className="add-field add-description">
        <span>Description</span>
        <input
          placeholder="What was it for?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-invalid={invalid('description')}
          aria-describedby={describedBy('description')}
        />
      </label>
      <label className="add-field add-category">
        <span>Category</span>
        <input
          placeholder="Type its start: fo"
          value={categoryText}
          onChange={(e) => setCategoryText(e.target.value)}
          autoComplete="off"
          aria-invalid={invalid('categoryId')}
          aria-describedby={[matchId, describedBy('categoryId')].filter(Boolean).join(' ')}
        />
        <output id={matchId} className={category ? 'category-match' : 'category-match none'} aria-live="polite">
          {category ? `→ ${category.name}` : categoryText.trim() ? 'No match' : ''}
        </output>
      </label>
      {/* The payment method field (slice 4) goes here, between category and date. */}
      <label className="add-field add-date">
        <span>Expense date</span>
        <input
          type="date"
          max={tracker.today()}
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
          aria-invalid={invalid('expenseDate')}
          aria-describedby={describedBy('expenseDate')}
        />
      </label>
      <button type="submit" className="add-submit">
        Add
      </button>
      {error && (
        <p id={errorId} className="error add-error" role="alert">
          {error.message}
        </p>
      )}
    </form>
  )
}

function noMatchMessage(typed: string): string {
  const text = typed.trim()
  return text === ''
    ? 'Type the start of a category name, like “fo” for Food.'
    : `No category starts with “${text}”. Check the spelling, or add the category in Settings.`
}
