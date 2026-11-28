import { useSyncExternalStore } from 'react'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { translate } from '@/i18n/i18n'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { parsePaneKey } from '../../../../../shared/workspace-layout/stable-pane-id'
import type { TerminalAgent } from '../../../../../shared/agent-status/identity/terminal-agent'
import type { ClaudeStatusLineContext } from '../../../../../shared/agent-usage/rate-limits/claude-statusline-rate-limits'
import { sendNativeChatMessage } from '../../native-chat/session/terminal/send/native-chat-runtime-send'
import { TabContextCard, tierClass } from './TabContextCard'

const RING_SIZE = 14
const RING_STROKE = 2.2
const RING_RADIUS = 5
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

// ponytail: module-level map, entries for closed tabs linger until restart (a few bytes each).
const contextByPaneKey = new Map<string, ClaudeStatusLineContext>()
const listeners = new Set<() => void>()
let unsubscribeIpc: (() => void) | null = null

function subscribe(listener: () => void): () => void {
  unsubscribeIpc ??=
    window.api?.agentStatus?.onClaudeContext?.((context) => {
      contextByPaneKey.set(context.paneKey, context)
      listeners.forEach((notify) => notify())
    }) ?? null
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The fullest Claude pane in this tab; the stored object keeps the snapshot stable. */
function readTabContext(tabId: string): ClaudeStatusLineContext | null {
  let best: ClaudeStatusLineContext | null = null
  for (const [paneKey, context] of contextByPaneKey) {
    if (paneKey.startsWith(`${tabId}:`) && (!best || context.percent > best.percent)) {
      best = context
    }
  }
  return best
}

/** What follows a tab's title: its color dot, then a Claude session's context ring. */
export function TabTrailingMarks({
  tab,
  agent,
  onActivate
}: {
  tab: { id: string; color?: string | null }
  agent: TerminalAgent | null
  onActivate: (tabId: string) => void
}): React.JSX.Element {
  return (
    <>
      {tab.color && (
        <span
          data-tab-color-dot=""
          className="mr-1.5 size-2 rounded-full shrink-0"
          style={{ backgroundColor: tab.color }}
        />
      )}
      {agent?.startsWith('claude') && <TabContextRing tabId={tab.id} onActivate={onActivate} />}
    </>
  )
}

/** Context-window fill of the Claude session in this tab; hovering it offers /compact. */
export function TabContextRing({
  tabId,
  onActivate
}: {
  tabId: string
  onActivate: (tabId: string) => void
}): React.JSX.Element | null {
  const context = useSyncExternalStore(
    subscribe,
    () => readTabContext(tabId),
    () => null
  )
  if (!context) {
    return null
  }
  const { paneKey, percent } = context
  const label = translate('tabContextRing.label', 'Context window {{percent}}% used', {
    percent: String(percent)
  })
  const compact = (): void => {
    const leafId = parsePaneKey(paneKey)?.leafId
    const layout = useAppStore.getState().terminalLayoutsByTabId[tabId]
    const ptyId = leafId ? layout?.ptyIdsByLeafId?.[leafId] : undefined
    if (!ptyId) {
      return
    }
    onActivate(tabId)
    sendNativeChatMessage(ptyId, '/compact')
  }

  return (
    <HoverCard openDelay={350} closeDelay={180}>
      <HoverCardTrigger asChild>
        <span
          className={cn('mr-1 flex shrink-0', tierClass(percent))}
          data-tab-context-ring={percent}
          // Why: the ring sits inside a draggable tab; its own pointer gestures must not drag or activate the tab.
          onPointerDown={(event) => event.stopPropagation()}
        >
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            role="img"
            aria-label={label}
            className="-rotate-90"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={RING_STROKE}
              className="opacity-25"
            />
            {percent > 0 && (
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                fill="none"
                stroke="currentColor"
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={`${(RING_CIRCUMFERENCE * percent) / 100} ${RING_CIRCUMFERENCE}`}
              />
            )}
          </svg>
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        side="bottom"
        align="start"
        className="flex w-80 flex-col gap-3 p-3.5 text-xs"
        aria-label={label}
        data-tab-context-popover
        // Why: React bubbles portal events to the tab strip, whose handlers would act on the tab.
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.stopPropagation()}
      >
        <TabContextCard context={context} onCompact={compact} />
      </HoverCardContent>
    </HoverCard>
  )
}
