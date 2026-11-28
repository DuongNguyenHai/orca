import { useMemo } from 'react'
import { ArrowLeft, ChevronRight, Server, Settings as SettingsIcon } from 'lucide-react'
import type { RepoIcon } from '../../../../../shared/repository/appearance/repo-icon'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import type { GitHubRepositoryIdentity } from '../../../../../shared/github/repositories/repository-identity'
import { getRepoKindLabel } from '../../../../../shared/repository/repo-kind'
import { RepoIconGlyph } from '../../repo/repo-icon'
import { RepoForkIndicator } from '../../repo/repo-fork-indicator'
import { Button } from '../../ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger } from '../../ui/select'
import { translate } from '@/i18n/i18n'
import { resolveLeftSidebarStyleVariables } from '@/app-shell/appearance/left-sidebar-appearance'
import { settingsNavItemClassName } from './SettingsSidebar'
import {
  getRepositorySettingsNavAnchorId,
  getRepositorySettingsNavItems
} from '../repository/repository-settings-nav'

export type RepoNavSection = {
  id: string
  title: string
  badgeColor?: string
  isRemote?: boolean
  repoIcon?: RepoIcon | null
  upstream?: GitHubRepositoryIdentity | null
}

function ProjectGlyph({ section }: { section: RepoNavSection }): React.JSX.Element {
  return (
    <RepoIconGlyph
      repoIcon={section.repoIcon}
      color={section.badgeColor}
      className="size-4 shrink-0 text-muted-foreground"
      iconClassName="size-3.5"
    />
  )
}

export function ProjectSettingsSidebar({
  settings,
  projectSectionId,
  repo,
  repoSections,
  onBack,
  onSelectProject,
  onSelectSubsection,
  onOpenGlobalSettings
}: {
  settings: GlobalSettings | null
  projectSectionId: string
  repo: Repo | undefined
  repoSections: RepoNavSection[]
  onBack: () => void
  onSelectProject: (sectionId: string) => void
  onSelectSubsection: (anchorId: string) => void
  onOpenGlobalSettings: () => void
}): React.JSX.Element {
  const leftSidebarStyle = useMemo(() => resolveLeftSidebarStyleVariables(settings), [settings])
  const current = repoSections.find((section) => section.id === projectSectionId)
  const navItems = repo ? getRepositorySettingsNavItems(repo) : []

  return (
    <aside
      className="flex w-[280px] shrink-0 flex-col border-r border-worktree-sidebar-border bg-worktree-sidebar"
      style={leftSidebarStyle}
    >
      {/* Same 48px height as SettingsHeader so both bottom borders meet in one line. */}
      <div className="box-border flex h-12 shrink-0 items-center border-b border-worktree-sidebar-divider px-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="w-full justify-start gap-2 text-[13px] text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          {translate('auto.components.settings.SettingsSidebar.60f8a673a7', 'Back to app')}
        </Button>
      </div>

      <div className="space-y-2 px-3 pt-3">
        <p className="px-3 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          {translate('projectSettingsSidebar.title', 'Project settings')}
        </p>
        <Select value={projectSectionId} onValueChange={onSelectProject}>
          <SelectTrigger
            className="h-auto w-full gap-2 bg-worktree-sidebar-accent px-3 py-2 text-left"
            aria-label={translate('projectSettingsSidebar.switchProject', 'Switch project')}
          >
            {current ? <ProjectGlyph section={current} /> : null}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">{current?.title}</span>
              {repo ? (
                <span className="truncate text-[11px] text-muted-foreground">
                  {getRepoKindLabel(repo)}
                </span>
              ) : null}
            </span>
          </SelectTrigger>
          <SelectContent>
            {repoSections.map((section) => (
              <SelectItem key={section.id} value={section.id}>
                <ProjectGlyph section={section} />
                <span className="truncate">{section.title}</span>
                <RepoForkIndicator upstream={section.upstream} />
                {section.isRemote ? <Server className="size-3 text-muted-foreground" /> : null}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto scrollbar-sleek px-3 py-4">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelectSubsection(getRepositorySettingsNavAnchorId(item.key))}
            className={settingsNavItemClassName(false)}
          >
            <span className="truncate">{item.title}</span>
          </button>
        ))}
      </nav>

      <div className="border-t border-worktree-sidebar-divider px-3 py-3">
        <button
          type="button"
          onClick={onOpenGlobalSettings}
          className={settingsNavItemClassName(false)}
        >
          <SettingsIcon className="size-4 shrink-0" />
          <span className="flex-1 truncate">
            {translate('projectSettingsSidebar.globalSettings', 'Global settings')}
          </span>
          <ChevronRight className="size-3.5 shrink-0" />
        </button>
      </div>
    </aside>
  )
}
