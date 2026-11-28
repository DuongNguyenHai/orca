import { useEffect, useId, useState } from 'react'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { ClaudeRateLimitAccountsState } from '../../../../../shared/agent-accounts/managed-account-types'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { Button } from '../../ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { searchKeywords } from '../search/settings-search-keywords'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store/index'
import { getClaudeAccountLabel } from '@/lib/provider-accounts/claude-account-label'
import { handleRunningClaudeSessionsAfterRepoRebind } from '@/lib/provider-accounts/claude-account-switch-sessions'

// Radix forbids empty item values; this sentinel means "follow the global account".
const FOLLOW_GLOBAL_VALUE = '__follow_global_claude_account__'

export function RepositoryClaudeAccountSection({
  repo,
  forceVisible
}: {
  repo: Repo
  forceVisible?: boolean
}): React.JSX.Element | null {
  const [state, setState] = useState<ClaudeRateLimitAccountsState | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectLabelId = useId()
  // A global switch elsewhere changes the "Follow global" label and the rebind's outgoing account.
  const globalSelection = useAppStore(
    (store) => store.settings?.activeClaudeManagedAccountIdsByRuntime?.host ?? null
  )
  const openSettingsTarget = useAppStore((store) => store.openSettingsTarget)

  useEffect(() => {
    let cancelled = false
    void window.api.claudeAccounts
      .list()
      .then((next) => {
        if (!cancelled) {
          setState(next)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [repo.claudeAccountId, globalSelection])

  const selectableAccounts = (state?.accounts ?? []).filter(
    (account) => (account.managedAuthRuntime ?? 'host') === 'host'
  )
  if (!state) {
    return null
  }
  const title = translate(
    'auto.components.settings.RepositoryClaudeAccountSection.title',
    'Claude account'
  )
  const description = translate(
    'auto.components.settings.RepositoryClaudeAccountSection.description',
    "Choose which Claude account this repo's terminals use."
  )
  const keywords = searchKeywords([repo.displayName, 'claude', 'claude account', 'account'])
  if (selectableAccounts.length === 0 && !repo.claudeAccountId) {
    return (
      <SearchableSetting
        title={title}
        description={description}
        keywords={keywords}
        className="space-y-2"
        forceVisible={forceVisible}
      >
        <div className="text-sm font-semibold">{title}</div>
        <p className="text-xs text-muted-foreground">
          {translate(
            'repositoryClaudeAccount.noAccounts',
            'Add a Claude account in Settings first, then choose it here.'
          )}
        </p>
        <Button
          variant="outline"
          size="xs"
          onClick={() =>
            openSettingsTarget({ pane: 'accounts', repoId: null, sectionId: 'accounts-claude' })
          }
        >
          {translate('repositoryClaudeAccount.manageAccounts', 'Manage Claude accounts')}
        </Button>
      </SearchableSetting>
    )
  }
  const isLocal = getRepoExecutionHostId(repo) === 'local'
  const globalAccountId = state.activeAccountIdsByRuntime?.host ?? state.activeAccountId ?? null

  const applyAccount = async (accountId: string | null): Promise<void> => {
    setSaving(true)
    setError(null)
    try {
      const change = await window.api.claudeAccounts.setRepoAccount({ repoId: repo.id, accountId })
      // Why fresh: the rebind compares accounts as main sees them now, not when this pane loaded.
      const accounts = await window.api.claudeAccounts.list().catch(() => state)
      setState(accounts)
      void handleRunningClaudeSessionsAfterRepoRebind({ change, accounts }).catch(
        (rebindError: unknown) => {
          console.warn(
            '[claude-accounts] Could not handle running sessions after rebind:',
            rebindError
          )
        }
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <SearchableSetting
      title={title}
      description={description}
      keywords={keywords}
      className="space-y-3"
      forceVisible={forceVisible}
    >
      <div className="text-sm font-semibold">{title}</div>
      <div className="space-y-1.5">
        <span id={selectLabelId} className="text-xs text-muted-foreground">
          {translate(
            'auto.components.settings.RepositoryClaudeAccountSection.selectLabel',
            'Account'
          )}
        </span>
        <Select
          value={repo.claudeAccountId ?? FOLLOW_GLOBAL_VALUE}
          disabled={!isLocal || saving}
          onValueChange={(value) => {
            const next = value === FOLLOW_GLOBAL_VALUE ? null : value
            if (next !== (repo.claudeAccountId ?? null)) {
              void applyAccount(next)
            }
          }}
        >
          <SelectTrigger size="sm" className="w-full" aria-labelledby={selectLabelId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={FOLLOW_GLOBAL_VALUE}>
              {translate(
                'auto.components.settings.RepositoryClaudeAccountSection.followGlobal',
                'Follow global account ({{name}})',
                { name: getClaudeAccountLabel(state, globalAccountId) }
              )}
            </SelectItem>
            {repo.claudeAccountId &&
            !selectableAccounts.some((account) => account.id === repo.claudeAccountId) ? (
              <SelectItem value={repo.claudeAccountId} disabled>
                {translate(
                  'auto.components.settings.RepositoryClaudeAccountSection.unavailableAccount',
                  'Unavailable account'
                )}
              </SelectItem>
            ) : null}
            {selectableAccounts.map((account) => (
              <SelectItem
                key={account.id}
                value={account.id}
                disabled={account.needsSignIn === true}
              >
                {getClaudeAccountLabel(state, account.id)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-xs text-muted-foreground">
        {isLocal
          ? translate(
              'auto.components.settings.RepositoryClaudeAccountSection.footnoteWsl',
              "Applies to new Claude launches in this repo's terminals. Repos running in WSL use the WSL Claude account."
            )
          : translate(
              'auto.components.settings.RepositoryClaudeAccountSection.localOnly',
              'Available only for repos on this computer.'
            )}
      </p>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </SearchableSetting>
  )
}
