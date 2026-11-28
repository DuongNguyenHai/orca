// Claude >=2.1.80 supplies rate_limits via statusLine from API responses, avoiding usage-endpoint polling that 429s under Orca.

export const CLAUDE_STATUSLINE_PATHNAME = '/statusline/claude'

// Statusline ticks ~3Hz; a 15s client floor bounds curl spawns while staying below the service’s 30s same-value dedupe window.
export const CLAUDE_STATUSLINE_MIN_POST_INTERVAL_SECONDS = 15

export type ClaudeStatusLineWindow = {
  used_percentage?: number
  /** OAuth-usage-shaped sibling field (0-100); accepted so a CLI schema drift degrades instead of going dark. */
  utilization?: number
  /** Unix epoch seconds when the window resets, if known; tolerates an ISO/date string if the schema drifts. */
  resets_at?: number | string
}

export type ClaudeStatusLineRateLimits = {
  /** CLAUDE_CONFIG_DIR of the reporting session; null for system-default sessions. */
  configDir: string | null
  /** Reporting Claude session (payload session_id); null when the payload omits it. */
  sessionId?: string | null
  fiveHour: ClaudeStatusLineWindow | null
  sevenDay: ClaudeStatusLineWindow | null
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function parseWindow(value: unknown): ClaudeStatusLineWindow | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const raw = value as { used_percentage?: unknown; utilization?: unknown; resets_at?: unknown }
  const usedPercentage = finiteNumber(raw.used_percentage)
  // Accept OAuth-shaped utilization (0–100) so schema renames degrade without losing the feed.
  const utilization = usedPercentage === undefined ? finiteNumber(raw.utilization) : undefined
  if (usedPercentage === undefined && utilization === undefined) {
    return null
  }
  // Accept ISO/string reset values on schema drift instead of dropping parseable timestamps.
  const resetsAt =
    typeof raw.resets_at === 'number' && Number.isFinite(raw.resets_at)
      ? raw.resets_at
      : typeof raw.resets_at === 'string' && raw.resets_at.trim()
        ? raw.resets_at
        : undefined
  return {
    ...(usedPercentage !== undefined ? { used_percentage: usedPercentage } : {}),
    ...(utilization !== undefined ? { utilization } : {}),
    resets_at: resetsAt
  }
}

export type ClaudeStatusLineForm = {
  fields: object
  payload: object
}

/** Parse the managed statusline form's JSON payload once for every reader of the post. */
export function readClaudeStatusLineForm(body: unknown): ClaudeStatusLineForm | null {
  if (typeof body !== 'object' || body === null || !('payload' in body)) {
    return null
  }
  if (typeof body.payload !== 'string' || !body.payload) {
    return null
  }
  let payload: unknown
  try {
    payload = JSON.parse(body.payload)
  } catch {
    return null
  }
  return typeof payload === 'object' && payload !== null ? { fields: body, payload } : null
}

/** Null means no usable rate-limit windows. */
export function readClaudeStatusLineRateLimits({
  fields,
  payload
}: ClaudeStatusLineForm): ClaudeStatusLineRateLimits | null {
  const rateLimits = 'rate_limits' in payload ? payload.rate_limits : undefined
  if (typeof rateLimits !== 'object' || rateLimits === null) {
    return null
  }
  const fiveHour = parseWindow('five_hour' in rateLimits ? rateLimits.five_hour : undefined)
  const sevenDay = parseWindow('seven_day' in rateLimits ? rateLimits.seven_day : undefined)
  if (!fiveHour && !sevenDay) {
    return null
  }
  const configDir =
    'configDir' in fields && typeof fields.configDir === 'string' ? fields.configDir.trim() : ''
  const sessionId =
    'session_id' in payload && typeof payload.session_id === 'string' ? payload.session_id : ''
  return {
    configDir: configDir || null,
    sessionId: sessionId || null,
    fiveHour,
    sevenDay
  }
}

export type ClaudeStatusLineContext = {
  paneKey: string
  percent: number
  windowSize: number | null
  cacheRead: number
  cacheWrite: number
  input: number
  /** Last response; it joins the context on the next turn. */
  output: number
  totalInput: number | null
  totalOutput: number | null
}

type StatusLineContextWindow = {
  used_percentage?: unknown
  context_window_size?: unknown
  total_input_tokens?: unknown
  total_output_tokens?: unknown
  current_usage?: {
    input_tokens?: unknown
    output_tokens?: unknown
    cache_creation_input_tokens?: unknown
    cache_read_input_tokens?: unknown
  } | null
}

/** The pane's context-window fill from the same statusline post; null without a pane key or reading. */
export function readClaudeStatusLineContext({
  fields,
  payload
}: ClaudeStatusLineForm): ClaudeStatusLineContext | null {
  const paneKey = 'paneKey' in fields && typeof fields.paneKey === 'string' ? fields.paneKey : ''
  if (!paneKey) {
    return null
  }
  const contextWindow = (payload as { context_window?: StatusLineContextWindow }).context_window
  const used = finiteNumber(contextWindow?.used_percentage)
  if (used === undefined) {
    return null
  }
  const usage = contextWindow?.current_usage
  const tokens = (value: unknown): number => Math.max(finiteNumber(value) ?? 0, 0)
  const windowSize = finiteNumber(contextWindow?.context_window_size)
  return {
    paneKey,
    percent: Math.round(Math.min(Math.max(used, 0), 100)),
    windowSize: windowSize && windowSize > 0 ? windowSize : null,
    cacheRead: tokens(usage?.cache_read_input_tokens),
    cacheWrite: tokens(usage?.cache_creation_input_tokens),
    input: tokens(usage?.input_tokens),
    output: tokens(usage?.output_tokens),
    totalInput: finiteNumber(contextWindow?.total_input_tokens) ?? null,
    totalOutput: finiteNumber(contextWindow?.total_output_tokens) ?? null
  }
}
