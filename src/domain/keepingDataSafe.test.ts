import { describe, expect, it } from 'vitest'
import { openExpenseTracker } from './expenseTracker.ts'
import { createMemoryRepository, type MemoryRepository } from './memoryRepository.ts'

const DAY = 24 * 60 * 60 * 1000

/** A clock the test moves forward by whole days. */
function movableClock(start = new Date(2026, 10, 1, 10, 0)) {
  let now = start.getTime()
  return {
    clock: () => new Date(now),
    advanceDays(days: number) {
      now += days * DAY
    },
  }
}

/** A fake `navigator.storage` whose answer to `persist()` the test chooses, counting the requests. */
function fakeStorageManager(grants: boolean) {
  const manager = {
    grants,
    requests: 0,
    persist: async () => {
      manager.requests++
      return manager.grants
    },
  }
  return manager
}

const expense = { amount: '100', description: 'Groceries', expenseDate: '2026-11-01', categoryId: 'food' }

async function setup({
  repository = createMemoryRepository(),
  time = movableClock(),
  storageManager,
}: { repository?: MemoryRepository; time?: ReturnType<typeof movableClock>; storageManager?: ReturnType<typeof fakeStorageManager> } = {}) {
  const tracker = await openExpenseTracker({ repository, clock: time.clock, storageManager })
  return { tracker, repository, time }
}

describe('persistent storage', () => {
  it('asks the browser to keep the data on every start until it agrees, then stops asking', async () => {
    const repository = createMemoryRepository()
    const storageManager = fakeStorageManager(false)

    await (await setup({ repository, storageManager })).tracker.requestPersistentStorage()
    await (await setup({ repository, storageManager })).tracker.requestPersistentStorage()
    expect(storageManager.requests).toBe(2)

    storageManager.grants = true
    await (await setup({ repository, storageManager })).tracker.requestPersistentStorage()
    await (await setup({ repository, storageManager })).tracker.requestPersistentStorage()
    expect(storageManager.requests).toBe(3)
  })

  it('does nothing where the browser can’t be asked', async () => {
    const { tracker } = await setup()

    await expect(tracker.requestPersistentStorage()).resolves.toBeUndefined()
  })

  it('treats a request that fails as refused', async () => {
    const storageManager = { persist: () => Promise.reject(new Error('Not allowed')) }
    const repository = createMemoryRepository()
    const tracker = await openExpenseTracker({ repository, clock: movableClock().clock, storageManager })

    await tracker.requestPersistentStorage()

    // Refused means the shorter, 7-day reminder.
    expect(repository.storedSettings()).toMatchObject({ persistence: 'denied' })
  })
})

describe('the export reminder', () => {
  it('doesn’t remind about data that was never changed: just the default categories', async () => {
    const { tracker, time } = await setup()
    time.advanceDays(60)

    expect(tracker.exportReminderDue()).toBe(false)
  })

  it('reminds once changes have gone more than 14 days without an export', async () => {
    const { tracker, time } = await setup()
    await tracker.addExpense(expense)

    time.advanceDays(14)
    expect(tracker.exportReminderDue()).toBe(false)
    time.advanceDays(1)
    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('reminds after 7 days when the browser refused to keep the data', async () => {
    const { tracker, time } = await setup({ storageManager: fakeStorageManager(false) })
    await tracker.requestPersistentStorage()
    await tracker.addExpense(expense)

    time.advanceDays(7)
    expect(tracker.exportReminderDue()).toBe(false)
    time.advanceDays(1)
    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('counts from the last export, not from the change', async () => {
    const { tracker, time } = await setup()
    await tracker.addExpense(expense)
    await tracker.recordExport()
    time.advanceDays(10)
    await tracker.addExpense(expense)

    time.advanceDays(4)
    expect(tracker.exportReminderDue()).toBe(false)
    time.advanceDays(1)
    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('doesn’t remind when nothing has changed since the last export, however long ago', async () => {
    const { tracker, time } = await setup()
    await tracker.addExpense(expense)
    await tracker.recordExport()

    time.advanceDays(100)

    expect(tracker.exportReminderDue()).toBe(false)
  })

  it('is hidden by exporting', async () => {
    const { tracker, time } = await setup()
    await tracker.addExpense(expense)
    time.advanceDays(20)
    expect(tracker.exportReminderDue()).toBe(true)

    await tracker.recordExport()

    expect(tracker.exportReminderDue()).toBe(false)
  })

  it('counts deletes and category changes as changes', async () => {
    const { tracker, time } = await setup()
    await tracker.renameCategory('food', 'Groceries')
    time.advanceDays(15)
    expect(tracker.exportReminderDue()).toBe(true)

    await tracker.recordExport()
    await tracker.deleteCategory('rent')
    time.advanceDays(15)
    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('is hidden by dismissing, and comes back once another reminder period has passed', async () => {
    const { tracker, time } = await setup()
    await tracker.addExpense(expense)
    time.advanceDays(20)

    await tracker.dismissExportReminder()
    expect(tracker.exportReminderDue()).toBe(false)
    time.advanceDays(14)
    expect(tracker.exportReminderDue()).toBe(false)
    time.advanceDays(1)
    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('remembers the last export and a dismissal across reloads', async () => {
    const repository = createMemoryRepository()
    const time = movableClock()
    const first = await setup({ repository, time })
    await first.tracker.addExpense(expense)
    await first.tracker.recordExport()
    time.advanceDays(30)

    expect((await setup({ repository, time })).tracker.exportReminderDue()).toBe(false)

    await first.tracker.addExpense(expense)
    time.advanceDays(1)
    const reloaded = await setup({ repository, time })
    expect(reloaded.tracker.exportReminderDue()).toBe(true)
    await reloaded.tracker.dismissExportReminder()
    expect((await setup({ repository, time })).tracker.exportReminderDue()).toBe(false)
  })

  it('treats a change made right after an export as unexported, even if the clock moves back', async () => {
    const repository = createMemoryRepository()
    let now = new Date(2026, 10, 1, 10, 0)
    const tracker = await openExpenseTracker({ repository, clock: () => now })
    await tracker.addExpense(expense)
    await tracker.recordExport()
    now = new Date(2026, 9, 1, 10, 0)
    expect((await tracker.addExpense({ ...expense, expenseDate: '2026-10-01' })).ok).toBe(true)

    now = new Date(2026, 10, 20, 10, 0)

    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('keeps the last export out of export files, and importing doesn’t change it', async () => {
    const { tracker, time } = await setup()
    await tracker.addExpense(expense)
    const file = tracker.exportToJson()
    time.advanceDays(1)
    await tracker.recordExport()
    expect(tracker.exportToJson()).toBe(file)
    expect(Object.keys(JSON.parse(file))).toEqual(['schemaVersion', 'categories', 'expenses'])

    // Importing the same file brings back nothing new, so there is still nothing unexported.
    await tracker.importFromJson(file)
    time.advanceDays(30)
    expect(tracker.exportReminderDue()).toBe(false)
  })

  it('doesn’t count imported data as unexported: it came from an export file', async () => {
    const source = await setup()
    await source.tracker.addExpense(expense)
    const time = movableClock()
    time.advanceDays(30)
    const { tracker } = await setup({ time })

    await tracker.importFromJson(source.tracker.exportToJson())

    time.advanceDays(14)
    expect(tracker.exportReminderDue()).toBe(false)
    await tracker.addExpense(expense)
    time.advanceDays(15)
    expect(tracker.exportReminderDue()).toBe(true)
  })

  it('keeps the last export when an import replaces the data', async () => {
    const repository = createMemoryRepository()
    const { tracker, time } = await setup({ repository })
    await tracker.recordExport()
    const { lastExportedAt } = repository.storedSettings() as { lastExportedAt: string }
    time.advanceDays(1)

    await tracker.importFromJson(tracker.exportToJson())

    expect(repository.storedSettings()).toMatchObject({ lastExportedAt })
  })

  it('still records an export when the device setting can’t be saved', async () => {
    const repository = createMemoryRepository()
    const { tracker, time } = await setup({ repository })
    await tracker.addExpense(expense)
    time.advanceDays(20)
    repository.failWrites = true

    await tracker.recordExport()

    expect(tracker.exportReminderDue()).toBe(false)
  })
})

describe('iPhone prompts', () => {
  const safari = { iPhone: true, installed: false }
  const installedApp = { iPhone: true, installed: true }

  it('asks a Safari tab with data to install the app and move the data across', async () => {
    const { tracker } = await setup()
    expect(tracker.iPhonePrompt(safari)).toBeNull()

    await tracker.addExpense(expense)

    expect(tracker.iPhonePrompt(safari)).toBe('install')
  })

  it('offers an import in an installed app that is still empty', async () => {
    const { tracker } = await setup()

    expect(tracker.iPhonePrompt(installedApp)).toBe('import')
  })

  it('shows neither prompt away from an iPhone', async () => {
    const { tracker } = await setup()
    expect(tracker.iPhonePrompt({ iPhone: false, installed: true })).toBeNull()
    await tracker.addExpense(expense)
    expect(tracker.iPhonePrompt({ iPhone: false, installed: false })).toBeNull()
  })

  it('drops the import prompt for good once the app has data, even if it is all deleted again', async () => {
    const { tracker, repository } = await setup()
    const added = await tracker.addExpense(expense)
    expect(tracker.iPhonePrompt(installedApp)).toBeNull()

    if (added.ok) await tracker.deleteExpense(added.value.id)

    expect(tracker.iPhonePrompt(installedApp)).toBeNull()
    expect((await setup({ repository })).tracker.iPhonePrompt(installedApp)).toBeNull()
  })

  it('drops the import prompt once an import brings in data', async () => {
    const source = await setup()
    await source.tracker.addExpense(expense)
    const { tracker } = await setup()

    await tracker.importFromJson(source.tracker.exportToJson())

    expect(tracker.iPhonePrompt(installedApp)).toBeNull()
  })

  it('lets each prompt be dismissed for good', async () => {
    const repository = createMemoryRepository()
    const { tracker } = await setup({ repository })
    await tracker.dismissIPhonePrompt('import')
    expect(tracker.iPhonePrompt(installedApp)).toBeNull()

    await tracker.addExpense(expense)
    await tracker.dismissIPhonePrompt('install')
    expect(tracker.iPhonePrompt(safari)).toBeNull()
    expect((await setup({ repository })).tracker.iPhonePrompt(safari)).toBeNull()
  })
})
