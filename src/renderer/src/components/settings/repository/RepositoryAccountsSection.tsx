import type { ComponentProps } from 'react'
import { RepositoryGitHubAccountSection } from './source-control/RepositoryGitHubAccountSection'
import { RepositoryClaudeAccountSection } from './RepositoryClaudeAccountSection'

export function RepositoryAccountsSection(
  props: ComponentProps<typeof RepositoryGitHubAccountSection>
): React.JSX.Element {
  return (
    <>
      <RepositoryGitHubAccountSection {...props} />
      <RepositoryClaudeAccountSection repo={props.repo} forceVisible={props.forceVisible} />
    </>
  )
}
