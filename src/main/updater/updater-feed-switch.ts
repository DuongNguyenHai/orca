import { app } from 'electron'

// Fork builds must never pull stablyai/orca releases over local changes. Vitest has no define, so tests keep the updater.
const UPDATER_ENABLED = typeof ORCA_UPDATER_ENABLED === 'undefined' || ORCA_UPDATER_ENABLED

export function isUpdaterActive(): boolean {
  return UPDATER_ENABLED && app.isPackaged
}
