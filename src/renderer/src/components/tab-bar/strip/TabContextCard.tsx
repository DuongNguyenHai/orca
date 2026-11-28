import { Button } from '@/components/ui/button'
import { translate } from '@/i18n/i18n'
import { cn } from '@/lib/class-names'
import type { ClaudeStatusLineContext } from '../../../../../shared/agent-usage/rate-limits/claude-statusline-rate-limits'
import { formatContextTokenCount as tokens } from '../../../../../shared/native-chat/native-chat-context-usage-summary'

// ponytail: Claude Code's reserve before auto-compact, read off its /context; the statusline does not report it.
const AUTOCOMPACT_BUFFER = 33_000

/** Same tiers as the wmux pane ring: calm below 70%, warning to 90%, destructive past it. */
export function tierClass(percent: number): string {
  if (percent >= 90) {
    return 'text-destructive'
  }
  if (percent >= 70) {
    return 'text-amber-500'
  }
  return 'text-muted-foreground'
}

function share(part: number, whole: number): string {
  return `${(Math.round((part / whole) * 1000) / 10).toFixed(1)}%`
}

/** Hover card body: fill, the token split behind it, and a way to compact. */
export function TabContextCard({
  context,
  onCompact
}: {
  context: ClaudeStatusLineContext
  onCompact: () => void
}): React.JSX.Element {
  const { percent, windowSize } = context
  const used = context.cacheRead + context.cacheWrite + context.input
  // The first statusline tick of a session has no usage yet; show the fill alone then.
  const detailed = windowSize !== null && used > 0
  const size = windowSize ?? 1
  const buffer = Math.min(AUTOCOMPACT_BUFFER, Math.max(size - used, 0))
  const free = Math.max(size - used - buffer, 0)
  const segments = [
    {
      key: 'cacheRead',
      label: translate('tabContextRing.rows.cacheRead', 'Cache read'),
      value: context.cacheRead,
      swatch: 'bg-chart-2'
    },
    {
      key: 'cacheWrite',
      label: translate('tabContextRing.rows.cacheWrite', 'Cache write'),
      value: context.cacheWrite,
      swatch: 'bg-chart-4'
    },
    {
      key: 'input',
      label: translate('tabContextRing.rows.input', 'New input'),
      value: context.input,
      swatch: 'bg-chart-1'
    }
  ]
  const rows = [
    ...segments,
    {
      key: 'buffer',
      label: translate('tabContextRing.rows.buffer', 'Autocompact buffer'),
      value: buffer,
      swatch: 'bg-muted-foreground/50'
    },
    {
      key: 'free',
      label: translate('tabContextRing.rows.free', 'Free space'),
      value: free,
      swatch: 'bg-muted'
    }
  ]

  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="font-medium">{translate('tabContextRing.title', 'Context')}</span>
        <div className="flex items-baseline justify-between gap-2 tabular-nums">
          <span
            className={cn('font-medium', percent >= 70 ? tierClass(percent) : 'text-foreground')}
          >
            {translate('tabContextRing.used', '{{percent}}% used', { percent: String(percent) })}
          </span>
          {detailed && (
            <span className="text-muted-foreground">
              {tokens(used)} / {tokens(size)}
            </span>
          )}
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
          {detailed ? (
            <>
              {segments.map((segment) => (
                <div
                  key={segment.key}
                  className={cn('h-full', segment.swatch)}
                  style={{ width: `${(segment.value / size) * 100}%` }}
                />
              ))}
              <div className="flex-1" />
              <div
                className="h-full bg-[repeating-linear-gradient(135deg,var(--muted-foreground)_0_2px,transparent_2px_4px)] opacity-50"
                style={{ width: `${(buffer / size) * 100}%` }}
              />
            </>
          ) : (
            <div
              className={cn('h-full rounded-full bg-current', tierClass(percent))}
              style={{ width: `${percent}%` }}
            />
          )}
        </div>
      </div>
      {detailed && (
        <div className="grid grid-cols-[0.625rem_1fr_auto_2.75rem] items-center gap-x-2.5 gap-y-1.5 tabular-nums">
          {rows.map((row) => (
            <div key={row.key} className="contents">
              <span className={cn('size-2.5 rounded-sm', row.swatch)} />
              <span>{row.label}</span>
              <span className="text-right">{tokens(row.value)}</span>
              <span className="text-right text-muted-foreground">{share(row.value, size)}</span>
            </div>
          ))}
          <div className="col-span-4 my-0.5 h-px bg-border" />
          <span />
          <span className="text-muted-foreground">
            {translate('tabContextRing.lastResponse', 'Last response')}
          </span>
          <span className="text-right text-muted-foreground">{tokens(context.output)}</span>
          <span />
          {context.totalInput !== null && context.totalOutput !== null && (
            <>
              <span />
              <span className="text-muted-foreground">
                {translate('tabContextRing.sessionTotal', 'Session total')}
              </span>
              <span className="col-span-2 text-right text-muted-foreground">
                {translate('tabContextRing.sessionTotalValue', '{{input}} in · {{output}} out', {
                  input: tokens(context.totalInput),
                  output: tokens(context.totalOutput)
                })}
              </span>
            </>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap text-muted-foreground">
          {detailed &&
            translate('tabContextRing.untilCompact', '~{{tokens}} until auto-compact', {
              tokens: tokens(free)
            })}
        </span>
        <Button
          size="xs"
          variant="outline"
          onClick={onCompact}
          title={translate('tabContextRing.compactHint', 'Send /compact to this session')}
        >
          {translate('tabContextRing.compact', 'Compact session')}
        </Button>
      </div>
    </>
  )
}
