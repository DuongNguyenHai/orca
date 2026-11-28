import type { ComponentProps } from 'react'
import { isFolderRepo } from '../../../../../shared/repository/repo-kind'
import { RepositoryGitHubAccountSection } from './source-control/RepositoryGitHubAccountSection'
import { RepositoryClaudeAccountSection } from './RepositoryClaudeAccountSection'
import { getRepositorySettingsNavAnchorId } from './repository-settings-nav'

export function RepositoryAccountsSection(
  props: ComponentProps<typeof RepositoryGitHubAccountSection>
): React.JSX.Element {
  return (
    <div id={getRepositorySettingsNavAnchorId('accounts')} className="scroll-mt-4">
      {/* Folders have no git remote, so only the Claude account applies. */}
      {isFolderRepo(props.repo) ? null : <RepositoryGitHubAccountSection {...props} />}
      <RepositoryClaudeAccountSection repo={props.repo} forceVisible={props.forceVisible} />
    </div>
  )
}
