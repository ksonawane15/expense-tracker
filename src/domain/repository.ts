import type { DeviceSettings, RecordKind, RecordsByKind, TrackerData } from './types.ts'

/**
 * Stored records exactly as found, unchecked: they may be corrupt, or from an
 * older schema. The expense tracker module checks and upgrades them.
 */
export type StoredRecords = { schemaVersion: unknown } & { [K in RecordKind]: unknown[] }

/**
 * Why a write was refused: a newer version of the app, open in another
 * window, has upgraded the stored data (or the database) past what this
 * window understands. This window must not write again until it reloads.
 */
export class NewerVersionError extends Error {
  constructor() {
    super('A newer version of the app has updated your stored data.')
    this.name = 'NewerVersionError'
  }
}

/**
 * The only way the app reaches stored data (ADR-0001, ADR-0003). It only
 * stores and returns records: checking, migrating and choosing defaults are
 * the expense tracker module's job. Every write is all or nothing: if it
 * fails, the promise rejects and nothing it was given has been stored. A
 * write rejects with NewerVersionError, storing nothing, when the stored
 * schema version is newer than SCHEMA_VERSION.
 */
export interface Repository {
  /** Everything stored, or `null` when nothing has been stored yet. Rejects if storage can't be opened. */
  load(): Promise<StoredRecords | null>
  /**
   * Stores `data` only if nothing is stored yet, resolving `true`; otherwise
   * changes nothing and resolves `false` (another window got there first).
   */
  create(data: TrackerData): Promise<boolean>
  /** Adds or replaces the given records by `id`, leaving every other record as it is. */
  put(records: Partial<RecordsByKind>): Promise<void>
  /** Replaces all stored data with `data`. Device settings are not data, so they are kept. */
  replaceAll(data: TrackerData): Promise<void>
  /** This device's settings exactly as stored, unchecked; `undefined` when none have been stored. */
  loadSettings(): Promise<unknown>
  /** Replaces this device's settings. They are kept apart from the data: no other write touches them. */
  saveSettings(settings: DeviceSettings): Promise<void>
}
