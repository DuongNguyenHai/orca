import { createHash } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { writeManagedScript } from '../../agent-hooks/installation/scripts/managed-hook-script-write'
import { getSharedManagedScriptPath } from '../../agent-hooks/installation/scripts/managed-hook-script-path'
import type { HooksConfig } from '../../agent-hooks/installation/configuration/hook-config-schema'
import { getManagedStatusLineCommand, getManagedStatusLineScript } from './statusline-script'
import {
  applyManagedStatusLine,
  getStatusLineInstallMarkerPath,
  getStatusLineScriptBaseName,
  getStatusLineScriptFileName,
  getStatusLineScriptPath,
  getStatusLineSlotState,
  removeManagedStatusLine,
  type ClaudeCompatibleHookSettings
} from './hook-settings'

const WRAP_ENV = 'ORCA_STATUSLINE_WRAP'
const WRAP_ID = /(?:ORCA_STATUSLINE_WRAP=|\.cmd )([0-9a-f]{12})\b/

function statusLineCommand(config: HooksConfig): string | null {
  const current = config.statusLine as { command?: unknown } | undefined
  return typeof current?.command === 'string' ? current.command : null
}

function innerCommandPath(settings: ClaudeCompatibleHookSettings, id: string): string {
  return getSharedManagedScriptPath(`${getStatusLineScriptBaseName(settings)}-inner-${id}.txt`)
}

/** Direct `.cmd` paths take the id as an argument; shell wrappers export it instead. */
function wrappedCommand(managedCommand: string, id: string): string {
  return managedCommand.endsWith('.cmd')
    ? `${managedCommand} ${id}`
    : `${WRAP_ENV}=${id}; export ${WRAP_ENV}; ${managedCommand}`
}

function readInnerCommand(settings: ClaudeCompatibleHookSettings, id: string): string | null {
  try {
    return readFileSync(innerCommandPath(settings, id), 'utf8').trim() || null
  } catch {
    return null
  }
}

function withStatusLineCommand(config: HooksConfig, command: string): HooksConfig {
  return { ...config, statusLine: { ...(config.statusLine as object), command } }
}

// The marker distinguishes a user-deleted statusline from a first install.
export function installClaudeManagedStatusLine(
  config: HooksConfig,
  settings: ClaudeCompatibleHookSettings
): HooksConfig {
  const scriptFileName = getStatusLineScriptFileName(settings)
  const markerPath = getStatusLineInstallMarkerPath(settings)
  const slot = getStatusLineSlotState(config, scriptFileName)
  if (slot === 'empty' && existsSync(markerPath)) {
    return config
  }
  const scriptPath = getStatusLineScriptPath(settings)
  const managedCommand = getManagedStatusLineCommand(scriptPath)
  const current = statusLineCommand(config)
  const wrappedId = current ? WRAP_ID.exec(current)?.[1] : undefined
  let next: HooksConfig
  if (slot === 'user' && current) {
    // A user statusline keeps its line on screen; Orca reads the same payload on the way through.
    const id = createHash('sha256').update(current).digest('hex').slice(0, 12)
    writeFileSync(innerCommandPath(settings, id), current)
    next = withStatusLineCommand(config, wrappedCommand(managedCommand, id))
  } else if (wrappedId && readInnerCommand(settings, wrappedId)) {
    next = withStatusLineCommand(config, wrappedCommand(managedCommand, wrappedId))
  } else {
    next = applyManagedStatusLine(config, managedCommand, scriptFileName)
  }
  writeManagedScript(scriptPath, getManagedStatusLineScript('local'))
  try {
    writeFileSync(markerPath, '')
  } catch {
    // Marker failure may cause a later user deletion to be reinstalled.
  }
  return next
}

/** Removes Orca's statusline, handing a wrapped one back to the user's own command. */
export function removeClaudeManagedStatusLine(
  config: HooksConfig,
  settings: ClaudeCompatibleHookSettings
): { config: HooksConfig; changed: boolean } {
  const current = statusLineCommand(config)
  const wrappedId = current ? WRAP_ID.exec(current)?.[1] : undefined
  const inner = wrappedId ? readInnerCommand(settings, wrappedId) : null
  if (
    inner &&
    getStatusLineSlotState(config, getStatusLineScriptFileName(settings)) === 'managed'
  ) {
    return { config: withStatusLineCommand(config, inner), changed: true }
  }
  return removeManagedStatusLine(config, getStatusLineScriptFileName(settings))
}

// Older CLIs reject statusLine; clear the marker so an upgrade can reinstall it.
export function retireClaudeManagedStatusLine(
  config: HooksConfig,
  settings: ClaudeCompatibleHookSettings
): HooksConfig {
  const { config: next, changed } = removeClaudeManagedStatusLine(config, settings)
  if (changed) {
    try {
      rmSync(getStatusLineInstallMarkerPath(settings), { force: true })
    } catch {
      // A stale marker can suppress reinstall after an upgrade.
    }
  }
  return next
}
