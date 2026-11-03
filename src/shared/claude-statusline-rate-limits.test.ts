import { describe, expect, it } from 'vitest'
import {
  parseClaudeStatusLineBody,
  parseClaudeStatusLineContext
} from './claude-statusline-rate-limits'

function formBody(payload: unknown, configDir?: string): Record<string, string> {
  return {
    payload: JSON.stringify(payload),
    ...(configDir !== undefined ? { configDir } : {})
  }
}

describe('parseClaudeStatusLineBody', () => {
  it('extracts both windows and the session config dir', () => {
    const parsed = parseClaudeStatusLineBody(
      formBody(
        {
          rate_limits: {
            five_hour: { used_percentage: 23.5, resets_at: 1738425600 },
            seven_day: { used_percentage: 41.2, resets_at: 1712059200 }
          }
        },
        '/home/dev/.config/managed-claude'
      )
    )
    expect(parsed).toEqual({
      configDir: '/home/dev/.config/managed-claude',
      fiveHour: { used_percentage: 23.5, resets_at: 1738425600 },
      sevenDay: { used_percentage: 41.2, resets_at: 1712059200 }
    })
  })

  it('treats a missing/empty configDir as a system-default session', () => {
    const parsed = parseClaudeStatusLineBody(
      formBody({ rate_limits: { five_hour: { used_percentage: 5 } } }, '')
    )
    expect(parsed?.configDir).toBeNull()
    expect(parsed?.fiveHour).toEqual({ used_percentage: 5, resets_at: undefined })
    expect(parsed?.sevenDay).toBeNull()
  })

  it('passes through a string resets_at so schema drift degrades gracefully', () => {
    const parsed = parseClaudeStatusLineBody(
      formBody({
        rate_limits: {
          five_hour: { used_percentage: 12, resets_at: '2026-07-20T10:00:00Z' },
          seven_day: { used_percentage: 3, resets_at: '   ' }
        }
      })
    )
    expect(parsed?.fiveHour).toEqual({ used_percentage: 12, resets_at: '2026-07-20T10:00:00Z' })
    expect(parsed?.sevenDay).toEqual({ used_percentage: 3, resets_at: undefined })
  })

  it('falls back to the OAuth-shaped utilization field so schema drift degrades gracefully', () => {
    const parsed = parseClaudeStatusLineBody(
      formBody({
        rate_limits: {
          five_hour: { utilization: 37, resets_at: 1_750_000_000 },
          seven_day: { used_percentage: 8, utilization: 99 }
        }
      })
    )
    expect(parsed?.fiveHour).toEqual({ utilization: 37, resets_at: 1_750_000_000 })
    // used_percentage wins when both are present — it is the documented statusline field.
    expect(parsed?.sevenDay).toEqual({ used_percentage: 8, resets_at: undefined })
  })

  it('returns null when rate_limits is absent or empty', () => {
    expect(
      parseClaudeStatusLineBody(formBody({ context_window: { used_percentage: 8 } }))
    ).toBeNull()
    expect(parseClaudeStatusLineBody(formBody({ rate_limits: {} }))).toBeNull()
    expect(parseClaudeStatusLineBody(formBody({ rate_limits: null }))).toBeNull()
  })

  it('rejects malformed bodies without throwing', () => {
    expect(parseClaudeStatusLineBody(null)).toBeNull()
    expect(parseClaudeStatusLineBody('raw string')).toBeNull()
    expect(parseClaudeStatusLineBody({ payload: 'not json' })).toBeNull()
    expect(parseClaudeStatusLineBody({ payload: '"just a string"' })).toBeNull()
    expect(
      parseClaudeStatusLineBody(
        formBody({ rate_limits: { five_hour: { used_percentage: 'NaN' } } })
      )
    ).toBeNull()
  })
})

describe('parseClaudeStatusLineContext', () => {
  it('reads the pane context fill, rounded and clamped', () => {
    const body = {
      paneKey: 'tab:1',
      payload: JSON.stringify({ context_window: { used_percentage: 41.6 } })
    }
    expect(parseClaudeStatusLineContext(body)).toMatchObject({
      paneKey: 'tab:1',
      percent: 42,
      windowSize: null,
      cacheRead: 0
    })
    const over = {
      paneKey: 'tab:1',
      payload: JSON.stringify({ context_window: { used_percentage: 130 } })
    }
    expect(parseClaudeStatusLineContext(over)?.percent).toBe(100)
  })

  it('reads the token split behind the fill', () => {
    const contextWindow = {
      used_percentage: 57,
      context_window_size: 1_000_000,
      total_input_tokens: 12_400_000,
      total_output_tokens: 214_000,
      current_usage: {
        input_tokens: 33_600,
        output_tokens: 1_840,
        cache_creation_input_tokens: 44_400,
        cache_read_input_tokens: 487_200
      }
    }
    const body = { paneKey: 'tab:1', payload: JSON.stringify({ context_window: contextWindow }) }
    expect(parseClaudeStatusLineContext(body)).toEqual({
      paneKey: 'tab:1',
      percent: 57,
      windowSize: 1_000_000,
      cacheRead: 487_200,
      cacheWrite: 44_400,
      input: 33_600,
      output: 1_840,
      totalInput: 12_400_000,
      totalOutput: 214_000
    })
  })

  it('returns null without a pane key or a numeric reading', () => {
    expect(
      parseClaudeStatusLineContext({
        payload: JSON.stringify({ context_window: { used_percentage: 5 } })
      })
    ).toBeNull()
    expect(
      parseClaudeStatusLineContext({
        paneKey: 'tab:1',
        payload: JSON.stringify({ context_window: {} })
      })
    ).toBeNull()
    expect(parseClaudeStatusLineContext({ paneKey: 'tab:1', payload: 'not json' })).toBeNull()
  })
})
