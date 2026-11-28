import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { setMainHttpClient } from '../../../network/http-client'
import { refreshIdleClaudeLogin } from './claude-idle-login-refresh'

const dirs: string[] = []
afterEach(() => {
  setMainHttpClient(null)
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function accountDir(accessToken: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'orca-idle-login-'))
  dirs.push(dir)
  writeFileSync(
    join(dir, '.credentials.json'),
    JSON.stringify({
      claudeAiOauth: { accessToken, refreshToken: 'old-refresh', subscriptionType: 'max' }
    })
  )
  return dir
}

function tokenEndpoint(): ReturnType<typeof vi.fn> {
  const fetch = vi.fn(
    async () =>
      new Response(
        JSON.stringify({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 60 })
      )
  )
  setMainHttpClient({ fetch, proxySession: () => null })
  return fetch
}

it('rotates an expired login in place, keeps its other fields and releases Claude locks', async () => {
  const dir = accountDir('stale')
  const fetch = tokenEndpoint()

  expect(await refreshIdleClaudeLogin(dir, 'stale')).toBe(true)

  const oauth = JSON.parse(readFileSync(join(dir, '.credentials.json'), 'utf8')).claudeAiOauth
  expect(oauth).toMatchObject({
    accessToken: 'new-access',
    refreshToken: 'new-refresh',
    subscriptionType: 'max'
  })
  expect(JSON.parse(fetch.mock.calls[0][1].body).refresh_token).toBe('old-refresh')
  expect(existsSync(join(dir, '.oauth_refresh.lock'))).toBe(false)
  expect(existsSync(`${dir}.lock`)).toBe(false)
})

it('never spends the refresh token when another Claude already renewed the login', async () => {
  const dir = accountDir('renewed-by-claude')
  const fetch = tokenEndpoint()

  expect(await refreshIdleClaudeLogin(dir, 'stale')).toBe(true)

  expect(fetch).not.toHaveBeenCalled()
})
