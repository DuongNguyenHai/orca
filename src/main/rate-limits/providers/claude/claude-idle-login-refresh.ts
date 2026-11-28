import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { lock } from 'proper-lockfile'
import { writeFileAtomicallyIfUnchanged } from '../../../filesystem/atomic-file-publication'
import { getMainHttpClient } from '../../../network/http-client'
import { abortSignalWithTimeout } from '../../../lib/abort-signal-with-timeout'

const TOKEN_URL = 'https://platform.claude.com/v1/oauth/token'
const CLAUDE_CODE_CLIENT_ID = '9d1c250a-e61b-44d9-88ed-5944d1962f5e'
const REFRESH_TIMEOUT_MS = 10_000
// Claude Code's own refresh-lock settings; a younger lock belongs to a live Claude refresh.
const CLAUDE_LOCK_OPTIONS = {
  realpath: false,
  stale: 60_000,
  update: 5_000,
  retries: { retries: 30, minTimeout: 250, maxTimeout: 500 },
  onCompromised: () => {}
}

/**
 * Renews an idle account folder's expired login exactly as a second Claude process sharing that
 * folder would: under Claude's refresh locks (primary, then legacy), re-reading before rotating,
 * and publishing only over the bytes it read. A running Claude re-reads the file on its next 401.
 */
export async function refreshIdleClaudeLogin(
  configDir: string,
  staleAccessToken: string,
  signal?: AbortSignal
): Promise<boolean> {
  const releases: (() => Promise<void>)[] = []
  try {
    for (const lockfilePath of [path.join(configDir, '.oauth_refresh.lock'), `${configDir}.lock`]) {
      // proper-lockfile keys held locks by the first argument, so each lock needs its own key.
      releases.push(await lock(lockfilePath, { ...CLAUDE_LOCK_OPTIONS, lockfilePath }))
    }
    const credentialsPath = path.join(configDir, '.credentials.json')
    const raw = await readFile(credentialsPath, 'utf8')
    const stored = JSON.parse(raw) as { claudeAiOauth?: Record<string, unknown> }
    const oauth = stored.claudeAiOauth
    if (typeof oauth?.refreshToken !== 'string') {
      return false
    }
    if (oauth.accessToken !== staleAccessToken) {
      return true
    }
    const response = await getMainHttpClient().fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: oauth.refreshToken,
        client_id: CLAUDE_CODE_CLIENT_ID
      }),
      signal: abortSignalWithTimeout(signal, REFRESH_TIMEOUT_MS)
    })
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
    if (
      !response.ok ||
      typeof body?.access_token !== 'string' ||
      typeof body.expires_in !== 'number'
    ) {
      return false
    }
    const renewed = {
      ...oauth,
      accessToken: body.access_token,
      expiresAt: Date.now() + body.expires_in * 1000,
      ...(typeof body.refresh_token === 'string' ? { refreshToken: body.refresh_token } : {}),
      ...(typeof body.scope === 'string' ? { scopes: body.scope.split(' ') } : {})
    }
    return writeFileAtomicallyIfUnchanged(
      credentialsPath,
      raw,
      JSON.stringify({ ...stored, claudeAiOauth: renewed }),
      { mode: 0o600 }
    )
  } catch {
    return false
  } finally {
    for (const release of releases.toReversed()) {
      await release().catch(() => {})
    }
  }
}
