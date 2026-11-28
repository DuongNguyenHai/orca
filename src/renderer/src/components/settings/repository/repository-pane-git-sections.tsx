import type { Repo } from '../../../../../shared/repository/repo-types'
import type { SourceControlAiSettingsPatch } from '../../../../../shared/source-control/ai/settings/source-control-ai-settings-types'
import { matchesSettingsSearch, type SettingsSearchEntry } from '../search/settings-search'
import { RepositoryMcpSection } from './mcp/RepositoryMcpSection'
import { WorktreeSymlinksSection } from './worktrees/WorktreeSymlinksSection'
import { SparsePresetSettingsSection } from './worktrees/SparsePresetSettingsSection'
import { RepositorySourceControlAiSection } from './source-control/RepositorySourceControlAiSection'
import type { RepositoryPaneRepoUpdate } from './repository-pane-repo-update'
import {
  getRepositorySettingsNavAnchorId,
  type RepositorySettingsNavKey
} from './repository-settings-nav'

// Project settings sidebar links scroll to these anchors.
export function anchorSection(
  key: RepositorySettingsNavKey,
  section: React.ReactNode
): React.ReactNode {
  return section ? (
    <div key={key} id={getRepositorySettingsNavAnchorId(key)} className="scroll-mt-4">
      {section}
    </div>
  ) : null
}

type SearchEntries = readonly SettingsSearchEntry[]

export function renderRepositoryGitSections({
  repo,
  searchQuery,
  forceVisible,
  selectedHostId,
  entries,
  updateRepo,
  writeSourceControlAiSettings
}: {
  repo: Repo
  searchQuery: string
  forceVisible: boolean
  selectedHostId: string
  entries: {
    sourceControlAi: SearchEntries
    sharedPaths: SearchEntries
    sparsePresets: SearchEntries
    mcp: SearchEntries
  }
  updateRepo: (repoId: string, updates: RepositoryPaneRepoUpdate) => void | Promise<boolean>
  writeSourceControlAiSettings?: (patch: SourceControlAiSettingsPatch) => Promise<void>
}): React.ReactNode[] {
  const shows = (list: SearchEntries): boolean =>
    forceVisible || matchesSettingsSearch(searchQuery, [...list])
  return [
    anchorSection(
      'source-control-ai',
      shows(entries.sourceControlAi) ? (
        <RepositorySourceControlAiSection
          repo={repo}
          updateRepo={updateRepo}
          writeSourceControlAiSettings={writeSourceControlAiSettings}
        />
      ) : null
    ),
    anchorSection(
      'shared-paths',
      !repo.connectionId && shows(entries.sharedPaths) ? (
        <WorktreeSymlinksSection repo={repo} updateRepo={updateRepo} />
      ) : null
    ),
    anchorSection(
      'sparse-presets',
      shows(entries.sparsePresets) ? (
        <SparsePresetSettingsSection key={repo.id} repoId={repo.id} />
      ) : null
    ),
    anchorSection(
      'mcp-configs',
      shows(entries.mcp) ? (
        <RepositoryMcpSection key={`${selectedHostId}:${repo.id}`} repo={repo} />
      ) : null
    )
  ]
}
