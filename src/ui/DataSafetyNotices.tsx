import { useState } from 'react'
import type { ExpenseTracker } from '../domain/expenseTracker.ts'
import type { IPhonePrompt } from '../domain/types.ts'
import { detectPlatform } from '../platform.ts'
import { downloadExport } from './download.ts'

interface DataSafetyNoticesProps {
  tracker: ExpenseTracker
  refresh: () => void
  onImport: () => void
}

/**
 * Nudges that help the user keep their data, since this device's storage is
 * the only copy: the export reminder, and on iPhone, moving data between
 * Safari and the installed app, whose storage is separate.
 */
export function DataSafetyNotices({ tracker, refresh, onImport }: DataSafetyNoticesProps) {
  const [platform] = useState(detectPlatform)
  const iPhonePrompt = tracker.iPhonePrompt(platform)
  const dismissIPhonePrompt = (prompt: IPhonePrompt) => void tracker.dismissIPhonePrompt(prompt).then(refresh)

  return (
    <>
      {tracker.exportReminderDue() && (
        <div className="notice" role="status">
          <p>
            You have changes that haven’t been exported for a while. Your data is saved only on this device, so export
            it to keep a backup.
          </p>
          <div className="data-actions">
            <button type="button" onClick={() => void downloadExport(tracker).then(refresh)}>
              Export
            </button>
            <button type="button" className="secondary" onClick={() => void tracker.dismissExportReminder().then(refresh)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {iPhonePrompt === 'install' && (
        <div className="notice" role="status">
          <p>
            Install the app to keep your data safer: tap Share, then Add to Home Screen. The installed app keeps its
            own data, separate from Safari, so export here, then import the file there.
          </p>
          <div className="data-actions">
            <button type="button" onClick={() => void downloadExport(tracker).then(refresh)}>
              Export
            </button>
            <button type="button" className="secondary" onClick={() => dismissIPhonePrompt('install')}>
              Dismiss
            </button>
          </div>
        </div>
      )}
      {iPhonePrompt === 'import' && (
        <div className="notice" role="status">
          <p>Coming from the browser? Import your export file to bring your data across.</p>
          <div className="data-actions">
            <button type="button" onClick={onImport}>
              Import
            </button>
            <button type="button" className="secondary" onClick={() => dismissIPhonePrompt('import')}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  )
}
