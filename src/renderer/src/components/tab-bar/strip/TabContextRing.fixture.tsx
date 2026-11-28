import { DndContext } from '@dnd-kit/core'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import type { TerminalTab } from '../../../../../shared/workspace-layout/terminal-tab-types'
import TabBar from '../TabBar'

const WORKSPACE_ID = 'context-ring-fixture'
const LEAF = '00000000-0000-4000-8000-000000000000'
const READINGS = [
  {
    title: 'Refactor auth flow',
    percent: 34,
    windowSize: 1_000_000,
    cacheRead: 301_400,
    cacheWrite: 28_100,
    input: 10_500
  },
  {
    title: 'Review PR #812',
    percent: 78,
    windowSize: 200_000,
    cacheRead: 141_300,
    cacheWrite: 9_800,
    input: 4_900
  },
  {
    title: 'Long debugging session for the flaky terminal reconnect bug',
    percent: 94,
    windowSize: 200_000,
    cacheRead: 179_900,
    cacheWrite: 6_200,
    input: 1_900
  }
]
const noop = (): void => {}

function seedReadings(): void {
  const agentStatus = window.api.agentStatus as typeof window.api.agentStatus
  agentStatus.onClaudeContext = (callback) => {
    READINGS.forEach(({ title: _title, ...reading }, index) =>
      callback({
        ...reading,
        paneKey: `ctx-${index}:${LEAF}`,
        output: 2_410,
        totalInput: 8_800_000,
        totalOutput: 133_000
      })
    )
    return noop
  }
}

function ContextRingTabs(): React.JSX.Element {
  const tabs: TerminalTab[] = READINGS.map(({ title }, index) => ({
    id: `ctx-${index}`,
    worktreeId: WORKSPACE_ID,
    ptyId: null,
    title,
    customTitle: null,
    color: null,
    sortOrder: index,
    createdAt: 0,
    launchAgent: 'claude'
  }))
  return (
    <div className="h-96">
      <DndContext>
        <div className="@container/tab-strip h-8 bg-card">
          <TabBar
            tabs={tabs}
            activeTabId="ctx-0"
            activeTabType="terminal"
            worktreeId={WORKSPACE_ID}
            groupId="context-ring-group"
            expandedPaneByTabId={{}}
            showAgentLaunchItems={false}
            onActivate={noop}
            onClose={noop}
            onCloseOthers={noop}
            onCloseToRight={noop}
            onCloseToLeft={noop}
            onNewTerminalTab={noop}
            onNewBrowserTab={noop}
            onSetCustomTitle={noop}
            onSetTabColor={noop}
            onTogglePaneExpand={noop}
          />
        </div>
      </DndContext>
    </div>
  )
}

export const tiers = defineFixture({
  width: 760,
  setup: seedReadings,
  render: () => <ContextRingTabs />
})

export const hoverCard = defineFixture({
  width: 760,
  setup: seedReadings,
  render: () => <ContextRingTabs />,
  interact: async (frame) => {
    const ring = frame.querySelectorAll<HTMLElement>('[data-tab-context-ring]')[0]
    ring?.focus()
    ring?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
    ring?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
    await new Promise((resolve) => setTimeout(resolve, 600))
  }
})
