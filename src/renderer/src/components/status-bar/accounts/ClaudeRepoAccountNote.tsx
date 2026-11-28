import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { getClaudeAccountLabel } from '@/lib/provider-accounts/claude-account-label'
import { boundClaudeAccountIdForRepo } from '@/lib/provider-accounts/repo-claude-account'
import type { ClaudeRateLimitAccountsState } from '../../../../../shared/agent-accounts/managed-account-types'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'

/** The switcher changes the global account; say when the open repo runs another one. */
export function ClaudeRepoAccountNote({
  accounts
}: {
  accounts: Pick<ClaudeRateLimitAccountsState, 'accounts'>
}): React.JSX.Element | null {
  const accountId = useAppStore((state) =>
    boundClaudeAccountIdForRepo(
      state.repos,
      accounts.accounts,
      state.activeWorktreeId ? getRepoIdFromWorktreeId(state.activeWorktreeId) : null
    )
  )
  if (!accountId) {
    return null
  }
  return (
    <div className="px-2 py-1.5 text-2xs text-muted-foreground">
      {translate(
        'auto.components.status.bar.ClaudeRepoAccountNote.repoUses',
        'This repo uses: {{name}}',
        { name: getClaudeAccountLabel(accounts, accountId) }
      )}
    </div>
  )
}
