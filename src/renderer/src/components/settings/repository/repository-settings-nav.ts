import type { Repo } from '../../../../../shared/repository/repo-types'
import { isFolderRepo } from '../../../../../shared/repository/repo-kind'
import { translate } from '@/i18n/i18n'

export type RepositorySettingsNavKey =
  | 'identity'
  | 'accounts'
  | 'hosts'
  | 'worktrees'
  | 'hooks'
  | 'source-control-ai'
  | 'shared-paths'
  | 'sparse-presets'
  | 'mcp-configs'

export function getRepositorySettingsNavAnchorId(key: RepositorySettingsNavKey): string {
  return `repo-settings-${key}`
}

export function getRepositorySettingsNavItems(
  repo: Pick<Repo, 'kind' | 'connectionId'>
): { key: RepositorySettingsNavKey; title: string }[] {
  const items: { key: RepositorySettingsNavKey; title: string }[] = [
    {
      key: 'identity',
      title: translate('auto.components.settings.RepositoryPane.499a437335', 'Identity')
    },
    { key: 'accounts', title: translate('repositorySettingsNav.accounts', 'Accounts') }
  ]
  if (isFolderRepo(repo)) {
    return items
  }
  items.push(
    { key: 'hosts', title: translate('repositorySettingsNav.hosts', 'Hosts & runtime') },
    { key: 'worktrees', title: translate('repositorySettingsNav.worktrees', 'Worktree defaults') },
    { key: 'hooks', title: translate('repositorySettingsNav.hooks', 'Hooks & scripts') },
    {
      key: 'source-control-ai',
      title: translate('repositorySettingsNav.sourceControlAi', 'Source control AI')
    }
  )
  if (!repo.connectionId) {
    items.push({
      key: 'shared-paths',
      title: translate('repositorySettingsNav.sharedPaths', 'Shared paths')
    })
  }
  items.push(
    {
      key: 'sparse-presets',
      title: translate('repositorySettingsNav.sparsePresets', 'Sparse presets')
    },
    { key: 'mcp-configs', title: translate('repositorySettingsNav.mcpConfigs', 'MCP configs') }
  )
  return items
}
