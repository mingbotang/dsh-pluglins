import { POOL_CODES } from './pool.js'
import { fetchQuotes } from './providers/quotes.js'
import { fetchKline } from './providers/kline.js'
import { upsertSnapshot, readSnapshots, writeSnapshotsAtomic } from './store.js'
import path from 'node:path'

const DAY_MS = 86400000
const shanghai = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
})

export function shanghaiNow(now = new Date()) {
  const parts = Object.fromEntries(shanghai.formatToParts(now).map(p => [p.type, p.value]))
  const date = `${parts.year}-${parts.month}-${parts.day}`
  return { date, hour: Number(parts.hour), minute: Number(parts.minute), minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

function parseDate(date) {
  return new Date(`${date}T00:00:00Z`)
}

function weekday(date) {
  return parseDate(date).getUTCDay()
}

function previousWeekday(date) {
  const d = parseDate(date)
  do d.setUTCDate(d.getUTCDate() - 1)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function nextDate(date) {
  const d = parseDate(date)
  d.setUTCDate(d.getUTCDate() + 1)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

/** Target trade date for a collection at `now`: previous weekday before 09:15, today after 18:00. */
export function tradeDateFor(now = new Date()) {
  const { date, minutes } = shanghaiNow(now)
  const wd = weekday(date)
  if (minutes < 9 * 60 + 15) {
    if (wd === 0 || wd === 6) return previousWeekday(date)
    if (wd === 1) return previousWeekday(date)
    return previousWeekday(date)
  }
  if (minutes >= 18 * 60) {
    if (wd === 0 || wd === 6) return previousWeekday(date)
    return date
  }
  return null
}

export function windowKey(now, windows) {
  const { date, hour, minute } = shanghaiNow(now)
  const hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  return windows.includes(hhmm) ? `${date} ${hhmm}` : null
}

export function isFinalized(date, now = new Date(), cutoffTime = '09:15') {
  const cutoff = `${nextDate(date)}T${cutoffTime}:00+08:00`
  return now.getTime() >= new Date(cutoff).getTime()
}

const tradingDayCache = new Map()

export async function isTradingDay(date, config) {
  if (tradingDayCache.has(date)) return tradingDayCache.get(date)
  try {
    const result = await fetchKline(['sh000001'], 12, { ...config, amountMode: 'estimate' })
    const bars = result.bars.sh000001 ?? []
    const ok = bars.some(bar => bar.date === date)
    tradingDayCache.set(date, ok)
    return ok
  } catch {
    // 失败不缓存：留给后续采集窗口重试，避免一次抖动导致整日漏采。
    return false
  }
}

/**
 * Collect current total shares into the snapshot store for the latest completed
 * trade date. Multiple windows before cutoff overwrite (last write wins).
 */
export async function collectDailyShares({ config, now = new Date(), force = false }) {
  const date = tradeDateFor(now)
  if (!date) return { date: null, status: 'outside-window', collected: 0 }
  if (isFinalized(date, now, config.collectCutoff)) return { date, status: 'finalized', collected: 0 }
  if (!force && !(await isTradingDay(date, config))) return { date, status: 'non-trading-day', collected: 0 }
  const quotes = await fetchQuotes(POOL_CODES, config)
  const rows = quotes.items
    .filter(item => Number.isFinite(item.shares) && item.shares > 0)
    .map(item => ({ date, code: item.code, shares: item.shares, asOf: now.toISOString() }))
  if (rows.length === 0) return { date, status: 'no-quotes', collected: 0 }
  const count = await upsertSnapshot(config.dataDir, date, rows)
  return { date, status: 'updated', collected: rows.length, covered: count }
}

export async function rebuildSnapshotsFromRows(dataDir, rows) {
  const byDate = new Map()
  for (const row of rows) {
    if (!byDate.has(row.date)) byDate.set(row.date, new Map())
    byDate.get(row.date).set(row.code, { shares: row.shares, asOf: row.asOf ?? null })
  }
  await writeSnapshotsAtomic(path.join(dataDir, 'shares.jsonl'), byDate)
}

export async function snapshotCount(dataDir) {
  const snap = await readSnapshots(path.join(dataDir, 'shares.jsonl'))
  return snap.size
}
