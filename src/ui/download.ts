import type { ExpenseTracker } from '../domain/expenseTracker.ts'

/** Saves the tracker's export as a JSON file, which the tracker names, and notes the export for the reminder. */
export function downloadExport(tracker: ExpenseTracker): Promise<void> {
  downloadFile(tracker.exportToJson(), tracker.exportFileName(), 'application/json')
  return tracker.recordExport()
}

/** Has the browser save `text` as a file called `fileName`. */
export function downloadFile(text: string, fileName: string, type: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
