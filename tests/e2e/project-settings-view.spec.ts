import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect } from '@stablyai/playwright-test'
import { test } from './desktop/electron-fixtures/orca-app'
import { waitForActiveWorktree } from './desktop/renderer-probes/store'

test('project settings open as their own view, folders included', async ({
  orcaPage: page,
  registerPostElectronShutdownCleanup
}, testInfo) => {
  await page.evaluate(async () => {
    await window.api.settings.set({
      claudeManagedAccounts: [
        {
          id: 'work',
          email: 'work@example.test',
          managedAuthPath: '',
          managedAuthRuntime: 'host',
          wslDistro: null,
          authMethod: 'subscription-oauth',
          createdAt: 1,
          updatedAt: 1,
          lastAuthenticatedAt: 1
        }
      ]
    })
  })
  const repoId = (await waitForActiveWorktree(page)).split('::')[0]

  await page.evaluate((repoId) => {
    const store = window.__store!.getState()
    store.openSettingsPage()
    store.openSettingsTarget({ pane: 'repo', repoId })
  }, repoId)
  const switcher = page.getByRole('combobox', { name: 'Switch project' })
  await expect(switcher).toBeVisible({ timeout: 20_000 })
  // The project view lists no global panes.
  await expect(page.getByRole('button', { name: 'Appearance', exact: true })).toHaveCount(0)
  await expect(page.getByText('Claude account', { exact: true }).first()).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('project-settings.png') })

  await page.getByRole('button', { name: 'Global settings' }).click()
  await expect(switcher).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Project settings…' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('global-settings.png') })

  const folderPath = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'orca-e2e-folder-')))
  registerPostElectronShutdownCleanup(async () =>
    rmSync(folderPath, { recursive: true, force: true })
  )
  const folderRepoId = await page.evaluate(async (folderPath) => {
    const added = await window.api.repos.add({ path: folderPath, kind: 'folder' })
    if ('error' in added) {
      throw new Error(added.error)
    }
    await window.__store!.getState().fetchRepos({ runtimeEnvironmentId: null, throwOnError: true })
    return added.repo.id
  }, folderPath)
  await page.evaluate((repoId) => {
    window.__store!.getState().openSettingsTarget({ pane: 'repo', repoId })
  }, folderRepoId)
  await expect(page.getByText('Folder', { exact: true }).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Claude account', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hooks & scripts' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('folder-project-settings.png') })

  // The switcher moves to another project without leaving the project view.
  await switcher.click()
  // Hidden test windows can place the popup off-viewport; pick with the keyboard.
  await page.getByRole('option').filter({ hasNotText: 'orca-e2e-folder' }).first().focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Hooks & scripts' })).toBeVisible()
  await page.getByRole('button', { name: 'Accounts', exact: true }).click()
  await expect(page.getByText('Claude account', { exact: true }).first()).toBeInViewport()
  await page.screenshot({ path: testInfo.outputPath('project-settings-after-switch.png') })
})
