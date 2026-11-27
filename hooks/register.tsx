import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { UsageSnapshot } from '../types'

const PANE = 'usage'
const TITLE = 'Usage'
const snapshot = atom({ plugin: 'usage-pane', key: 'snapshot' } as const, null, {
  shape: 'snapshot-1',
})

// ---------------------------------------------------------------------------
// Language: picked from the `language` option, else the system locale.
// Add a language by adding an entry here and mapping its code in pickLang().
// ---------------------------------------------------------------------------

type Strings = {
  rtl: boolean
  limits: Record<string, string>
  context: string
  days: string[]
  resetsAt: (time: string) => string
  resetsOn: (day: string, time: string) => string
  waiting: string
  noLimits: string
  cost: (usd: string) => string
}

const STRINGS: Record<'en' | 'he', Strings> = {
  en: {
    rtl: false,
    limits: { five_hour: '5-hour', seven_day: 'Weekly', spend_limit: 'Spend' },
    context: 'Context',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    resetsAt: t => `Resets ${t}`,
    resetsOn: (d, t) => `Resets ${d} ${t}`,
    waiting: 'Waiting for the first reply…',
    noLimits: 'Plan limits show after the next reply',
    cost: usd => `Est. session cost: $${usd}`,
  },
  he: {
    rtl: true,
    limits: { five_hour: '5 שעות', seven_day: 'שבוע', spend_limit: 'תקציב' },
    context: 'הקשר',
    days: ["א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ש'"],
    resetsAt: t => `מתאפס ${t}`,
    resetsOn: (d, t) => `מתאפס יום ${d} ${t}`,
    waiting: 'ממתין לתשובה הראשונה…',
    noLimits: 'מגבלות המנוי יופיעו אחרי התשובה הבאה',
    cost: usd => `עלות משוערת לסשן: $${usd}`,
  },
}

function pickLang(locale: string | undefined): 'en' | 'he' {
  const code = (locale ?? '').toLowerCase().replace('_', '-').split(/[-.@]/)[0]
  if (code === 'he' || code === 'iw') return 'he'
  return 'en'
}

function intlLocale(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale
  } catch {
    return undefined
  }
}

// ---------------------------------------------------------------------------

const TRACK = '#343b48'
const BAR = 18

// Blue while comfortable, orange from 60%, red from 85%
function fillColor(percent: number): string {
  if (percent >= 85) return '#e5534b'
  if (percent >= 60) return '#f0a030'
  return '#4fb3d9'
}

function fmtTokens(n: number): string {
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}

function fmtReset(iso: string | undefined, now: number, t: Strings): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const sameDay = new Date(now).toDateString() === d.toDateString()
  return sameDay ? t.resetsAt(time) : t.resetsOn(t.days[d.getDay()] ?? '', time)
}

function toSnapshot(u: {
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: { kind: string; percentUsed: number; resetsAt?: string }[]
  cost?: { usd: number }
}): UsageSnapshot {
  return {
    contextTokens: u.context.tokens,
    contextWindow: u.context.window,
    contextPercent: u.context.percent,
    limits: u.rateLimits.map(r => ({
      kind: r.kind,
      percentUsed: r.percentUsed,
      resetsAt: r.resetsAt,
    })),
    costUsd: u.cost?.usd,
  }
}

export const register: Register = (on, options) => {
  const pref = (options as Record<string, unknown> | undefined)?.language
  let t: Strings = STRINGS.en

  on('session.start', async ($, e, next) => {
    if (pref === 'en' || pref === 'he') {
      t = STRINGS[pref]
    } else {
      const locale =
        (await $.env.get('LC_ALL')) ||
        (await $.env.get('LC_MESSAGES')) ||
        (await $.env.get('LANG')) ||
        intlLocale()
      t = STRINGS[pickLang(locale)]
    }

    await $.command.register({
      name: 'usage-pane',
      description: 'Open the Usage side pane',
    })
    const u = await $.session.usage()
    await update($, snapshot, () => toSnapshot(u))
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'usage-pane' }, async $ => {
    await $.ui.open({ id: PANE, title: TITLE })

    return { text: 'Usage pane opened.' }
  })

  on('session.measure', async ($, e, next) => {
    await update($, snapshot, () => toSnapshot(e))

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const s = await read($, snapshot)
    const now = await $.clock.now()
    const dir = t.rtl ? 'row-reverse' : 'row'

    if (!s) return <Text dimColor>{t.waiting}</Text>

    // In reading order: label | bar (reset note under it) | %
    // The fill starts next to the label and grows away from it.
    const row = (key: string, label: string, percent: number, note: string) => {
      const filled = Math.round((Math.max(0, Math.min(100, percent)) / 100) * BAR)
      const fill = <Text color={fillColor(percent)}>{'▄'.repeat(filled)}</Text>
      const track = <Text color={TRACK}>{'▄'.repeat(BAR - filled)}</Text>

      return (
        <Box key={key} flexDirection={dir} alignItems="flex-start" columnGap={2}>
          <Box width={8} flexDirection={dir}>
            <Text>{label}</Text>
          </Box>
          {/* No fixed width and no wrap: the bar glyph is wider than a cell
              on the desktop, and a fixed width broke the bar onto two lines. */}
          <Box flexDirection="column" flexShrink={0}>
            <Text wrap="clip">
              {t.rtl ? track : fill}
              {t.rtl ? fill : track}
            </Text>
            {note !== '' && (
              <Box flexDirection={dir}>
                <Text size="caption" dimColor wrap="truncate-end">{note}</Text>
              </Box>
            )}
          </Box>
          <Text bold>{`${Math.round(percent)}%`}</Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column" rowGap={1}>
        {s.limits.length === 0 && <Text dimColor>{t.noLimits}</Text>}
        {s.limits.map(l =>
          row(l.kind, t.limits[l.kind] ?? l.kind, l.percentUsed, fmtReset(l.resetsAt, now, t)),
        )}
        {s.contextPercent !== undefined &&
          row(
            'context',
            t.context,
            s.contextPercent,
            `${fmtTokens(s.contextTokens ?? 0)} / ${fmtTokens(s.contextWindow)}`,
          )}
        {s.costUsd !== undefined && (
          <Box flexDirection={dir}>
            <Text size="caption" dimColor>{t.cost(s.costUsd.toFixed(2))}</Text>
          </Box>
        )}
      </Box>
    )
  })
}
