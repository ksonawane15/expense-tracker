import { useState, type FormEvent } from 'react'
import type { ExpenseTracker, ValidationError } from '../domain/expenseTracker.ts'
import { OTHER_CATEGORY_ID, type Category } from '../domain/types.ts'
import { useSaveCheck } from './saveCheck.ts'

interface CategoryManagerProps {
  tracker: ExpenseTracker
  onChanged: () => void
}

/** Adds, renames and deletes categories; a delete moves its expenses to Other after confirmation. */
export function CategoryManager({ tracker, onChanged }: CategoryManagerProps) {
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState<ValidationError | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameText, setRenameText] = useState('')
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null)
  const checkSave = useSaveCheck()

  async function add(event: FormEvent) {
    event.preventDefault()
    const result = checkSave(await tracker.addCategory(newName))
    if (!result.ok) {
      setAddError(result.error)
      return
    }
    setAddError(null)
    setNewName('')
    onChanged()
  }

  function startRename(category: Category) {
    setRenamingId(category.id)
    setRenameText(category.name)
    setRowError(null)
  }

  async function saveRename(event: FormEvent, id: string) {
    event.preventDefault()
    const result = checkSave(await tracker.renameCategory(id, renameText))
    if (!result.ok) {
      setRowError({ id, message: result.error.message })
      return
    }
    setRenamingId(null)
    setRowError(null)
    onChanged()
  }

  async function remove(category: Category) {
    const moved = tracker.expensesMovedOnDelete(category.id)
    const other = tracker.otherCategoryName()
    const consequence =
      moved === 0
        ? 'No expenses will move.'
        : `${moved} ${moved === 1 ? 'expense' : 'expenses'} will move to ${other}.`
    if (!window.confirm(`Delete the category "${category.name}"? ${consequence}`)) return
    const result = checkSave(await tracker.deleteCategory(category.id))
    setRowError(result.ok ? null : { id: category.id, message: result.error.message })
    if (renamingId === category.id) setRenamingId(null)
    onChanged()
  }

  return (
    <section aria-labelledby="categories-heading" className="category-manager">
      <h2 id="categories-heading">Categories</h2>
      <ul className="category-list">
        {tracker.categories().map((c) => (
          <li key={c.id}>
            {c.id === renamingId ? (
              <form className="category-rename" onSubmit={(e) => saveRename(e, c.id)} noValidate>
                <input
                  aria-label={`New name for ${c.name}`}
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  aria-invalid={rowError?.id === c.id || undefined}
                  autoFocus
                />
                <button type="submit">Save</button>
                <button type="button" className="secondary" onClick={() => setRenamingId(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span className="category-name">{c.name}</span>
                <span className="expense-actions">
                  <button type="button" onClick={() => startRename(c)} aria-label={`Rename ${c.name}`}>
                    Rename
                  </button>
                  {c.id !== OTHER_CATEGORY_ID && (
                    <button type="button" className="danger" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}>
                      Delete
                    </button>
                  )}
                </span>
              </>
            )}
            {rowError?.id === c.id && (
              <p className="error" role="alert">
                {rowError.message}
              </p>
            )}
          </li>
        ))}
      </ul>
      <form className="category-add" onSubmit={add} noValidate>
        <input
          aria-label="New category name"
          placeholder="New category"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          aria-invalid={addError !== null || undefined}
        />
        <button type="submit">Add category</button>
        {addError && (
          <p className="error" role="alert">
            {addError.message}
          </p>
        )}
      </form>
    </section>
  )
}
