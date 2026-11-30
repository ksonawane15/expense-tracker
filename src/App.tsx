import { use, useRef, useState } from 'react'
import './App.css'
import type { ExpenseTracker, StoredDataProblem, ValidationError } from './domain/expenseTracker.ts'
import { reloadToNewestVersion } from './reloadToNewestVersion.ts'
import { downloadExport, downloadFile } from './ui/download.ts'
import { MonthView, type ListTab } from './ui/MonthView.tsx'
import { ChangeRefusedContext } from './ui/saveCheck.ts'
import { SettingsScreen } from './ui/SettingsScreen.tsx'
import { useShortcuts } from './ui/useShortcuts.ts'
import { UpdatePrompt } from './UpdatePrompt.tsx'

export default function App({ tracker: opening }: { tracker: Promise<ExpenseTracker> }) {
  return (
    <>
      <UpdatePrompt />
      <Screen tracker={use(opening)} />
    </>
  )
}

function Screen({ tracker }: { tracker: ExpenseTracker }) {
  // The tracker owns the data; bumping this re-renders after each change.
  const [, setRevision] = useState(0)
  const refresh = () => setRevision((r) => r + 1)
  // A newer version owns the stored data: this window must not save over it, only reload.
  if (tracker.newerVersionFound()) return <NewerVersionScreen />
  const problem = tracker.storedDataProblem()
  // Nothing that could save is shown until the user has dealt with unreadable stored data.
  if (problem) return <StoredDataProblemScreen tracker={tracker} problem={problem} onStartedFresh={refresh} />
  return <ExpenseTrackerScreen tracker={tracker} refresh={refresh} />
}

function NewerVersionScreen() {
  return (
    <main className="app">
      <section className="data-controls" aria-labelledby="newer-version-heading">
        <h1 id="newer-version-heading">A newer version of the app is in use</h1>
        <p role="alert">
          Another window has updated your data with a newer version of the app, so this window can’t save anything. Your
          data is safe. Reload to use the new version.
        </p>
        <div className="data-actions">
          <button type="button" onClick={() => void reloadToNewestVersion()}>
            Reload
          </button>
        </div>
      </section>
    </main>
  )
}

interface StoredDataProblemScreenProps {
  tracker: ExpenseTracker
  problem: StoredDataProblem
  onStartedFresh: () => void
}

/** Reports stored data that couldn't be read, offers a download of it, and starts fresh only once confirmed. */
function StoredDataProblemScreen({ tracker, problem, onStartedFresh }: StoredDataProblemScreenProps) {
  const [error, setError] = useState<string | null>(null)

  async function startFresh() {
    const confirmed = window.confirm(
      'Start fresh with the default categories and no expenses? Your saved data will be replaced and can’t be ' +
        'recovered here afterwards. Download it first if you want to keep a copy.',
    )
    if (!confirmed) return
    const result = await tracker.startFresh()
    if (!result.ok) {
      setError(result.error.message)
      // A newer version owns the data now: re-rendering switches to its reload screen.
      if (result.error.field === 'newerVersion') onStartedFresh()
      return
    }
    onStartedFresh()
  }

  return (
    <main className="app">
      <section className="data-controls" aria-labelledby="stored-data-heading">
        <h1 id="stored-data-heading">Your saved data couldn’t be read</h1>
        <p role="alert">{problem.message}</p>
        {problem.storedText === null ? (
          <p>Nothing has been changed or deleted. Reload to try again, or start fresh with the default categories.</p>
        ) : (
          <p>
            Nothing has been changed or deleted. Download the saved data to keep a copy you can fix and import later,
            then start fresh with the default categories.
          </p>
        )}
        <div className="data-actions">
          {problem.storedText !== null && (
            <button type="button" onClick={() => downloadFile(problem.storedText!, problem.fileName, 'text/plain')}>
              Download saved data
            </button>
          )}
          <button type="button" className="danger" onClick={startFresh}>
            Start fresh
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}

interface ExpenseTrackerScreenProps {
  tracker: ExpenseTracker
  refresh: () => void
}

/**
 * The working app: the month view or Settings, under the banners that can
 * appear on either (a failed save, an import's outcome). Import lives here
 * because both Settings and the iPhone import prompt start one.
 */
function ExpenseTrackerScreen({ tracker, refresh }: ExpenseTrackerScreenProps) {
  const [saveFailed, setSaveFailed] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [month, setMonth] = useState(() => tracker.currentMonth())
  const [tab, setTab] = useState<ListTab>('expenses')
  const [importStatus, setImportStatus] = useState<{ ok: boolean; message: string } | null>(null)
  const importInput = useRef<HTMLInputElement>(null)

  const changeRefused = (field: ValidationError['field']) => {
    if (field === 'save') setSaveFailed(true)
    // A refusal because of a newer version switches the whole app to its reload screen.
    refresh()
  }

  useShortcuts({ ',': () => setSettingsOpen(true) })

  async function importFile(file: File) {
    const confirmed = window.confirm(
      `Import "${file.name}"? This replaces all your current data, and can't be undone. ` +
        'Export first if you want to keep a copy.',
    )
    if (!confirmed) return
    const result = await tracker.importFromJson(await file.text())
    if (!result.ok) {
      if (result.error.field === 'save' || result.error.field === 'newerVersion') changeRefused(result.error.field)
      setImportStatus({ ok: false, message: `Nothing was imported. ${result.error.message}` })
      return
    }
    const { categories, expenses } = result.value
    setImportStatus({ ok: true, message: `Imported ${categories} categories and ${expenses} expenses.` })
    refresh()
  }

  return (
    <ChangeRefusedContext value={changeRefused}>
      {saveFailed && (
        <div className="save-failed" role="alert">
          <p>A change couldn’t be saved, so it has been undone. Export your data now to keep a copy of everything saved so far.</p>
          <div className="data-actions">
            <button type="button" onClick={() => void downloadExport(tracker).then(refresh)}>
              Export now
            </button>
            <button type="button" className="secondary" onClick={() => setSaveFailed(false)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {importStatus && (
        <div className={importStatus.ok ? 'notice import-status' : 'notice import-status failed'} role={importStatus.ok ? 'status' : 'alert'}>
          <p>{importStatus.message}</p>
          <div className="data-actions">
            <button type="button" className="secondary" onClick={() => setImportStatus(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {settingsOpen ? (
        <SettingsScreen
          tracker={tracker}
          refresh={refresh}
          onClose={() => setSettingsOpen(false)}
          onImport={() => importInput.current?.click()}
        />
      ) : (
        <MonthView
          tracker={tracker}
          refresh={refresh}
          month={month}
          onMonthChange={setMonth}
          tab={tab}
          onTabChange={setTab}
          onOpenSettings={() => setSettingsOpen(true)}
          onImport={() => importInput.current?.click()}
        />
      )}
      <input
        ref={importInput}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Import file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Cleared so choosing the same file again still triggers an import.
          e.target.value = ''
          if (file) void importFile(file)
        }}
      />
    </ChangeRefusedContext>
  )
}
