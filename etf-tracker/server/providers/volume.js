import { fetchJson, UpstreamError } from '../http.js'
import { VOLUME_SYMBOLS } from '../pool.js'

const SINA_URL = 'https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData'
const DAY_URL = 'https://web.ifzq.gtimg.cn/appstock/app/day/query'
const NAMES = { sh000001: '沪市', sz399106: '深市', bj899050: '京市' }

function parseSinaRows(rows) {
  const byDate = new Map()
  for (const row of rows ?? []) {
    const day = String(row?.day ?? '')
    const date = day.slice(0, 10)
    const time = day.slice(11, 13) + day.slice(14, 16)
    const amount = Number(row?.amount)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}$/.test(time) || !Number.isFinite(amount) || amount < 0) continue
    if (!byDate.has(date)) byDate.set(date, new Map())
    const map = byDate.get(date)
    map.set(time, (map.get(time) ?? 0) + amount)
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, map]) => {
      let cum = 0
      const points = [...map.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([time, amount]) => {
          cum += amount
          return { time, cumAmount: cum }
        })
      return { date, points }
    })
    .filter(day => day.points.length > 0)
}

/**
 * Build one market's progress from daily 1-minute amount series.
 * Progress uses the previous 5 complete trading days (today excluded).
 */
export function computeMarket(days) {
  if (!Array.isArray(days) || days.length < 2) return null
  const today = days.at(-1)
  const prior = days.slice(0, -1).slice(-5)
  const priorMaps = prior.map(day => ({ map: new Map(day.points.map(p => [p.time, p.cumAmount])), full: day.points.at(-1).cumAmount || 1 }))
  const predicted = []
  for (const point of today.points) {
    const progresses = priorMaps
      .map(({ map, full }) => {
        const value = map.get(point.time)
        return value == null ? null : value / full
      })
      .filter(value => value != null && value > 0)
    if (progresses.length === 0) continue
    const progress = progresses.reduce((a, b) => a + b, 0) / progresses.length
    if (progress > 0) predicted.push({ time: point.time, cum: point.cumAmount, predicted: point.cumAmount / progress })
  }
  const fulls = prior.map(day => day.points.at(-1).cumAmount).filter(Number.isFinite)
  return {
    date: today.date,
    todayCum: today.points.at(-1)?.cumAmount ?? 0,
    prevFull: prior.at(-1)?.points.at(-1)?.cumAmount ?? 0,
    avg5: fulls.length ? fulls.reduce((a, b) => a + b, 0) / fulls.length : 0,
    progressDays: prior.length,
    predicted,
  }
}

async function fetchSinaDays(symbol, config) {
  const url = `${SINA_URL}?symbol=${symbol}&scale=1&ma=no&datalen=1500`
  const body = await fetchJson(url, { timeoutMs: config.upstreamTimeoutMs })
  if (!Array.isArray(body)) throw new UpstreamError('UPSTREAM_PARSE', `Sina intraday structure changed for ${symbol}`)
  const days = parseSinaRows(body)
  if (days.length < 6) throw new UpstreamError('NO_DATA', `Sina history has only ${days.length} days for ${symbol}`, false)
  return days
}

function totalSeries(perMarket) {
  const times = [...new Set(Object.values(perMarket).flatMap(m => m.predicted.map(p => p.time)))].sort()
  const last = {}
  return times.map(time => {
    let cum = 0
    let predicted = 0
    for (const symbol of VOLUME_SYMBOLS) {
      const point = perMarket[symbol].predicted.find(p => p.time === time)
      if (point) last[symbol] = point
      const value = point ?? last[symbol]
      if (value) {
        cum += value.cum
        predicted += value.predicted
      }
    }
    return { time, cum, predicted }
  })
}

async function fetchSinaVolume(config) {
  const markets = {}
  const perMarket = {}
  for (const symbol of VOLUME_SYMBOLS) {
    const days = await fetchSinaDays(symbol, config)
    const result = computeMarket(days)
    if (!result) throw new UpstreamError('NO_DATA', `no volume data for ${symbol}`, false)
    markets[symbol] = {
      name: NAMES[symbol] ?? symbol,
      estimated: false,
      progressDays: result.progressDays,
      todayCum: result.todayCum,
      prevFull: result.prevFull,
      avg5: result.avg5,
      date: result.date,
    }
    perMarket[symbol] = { predicted: result.predicted }
  }
  const intraday = totalSeries(perMarket)
  const total = key => Object.values(markets).reduce((sum, item) => sum + (item[key] ?? 0), 0)
  return {
    asOf: new Date().toISOString(),
    markets,
    todayCum: total('todayCum'),
    prevFull: total('prevFull'),
    avg5: total('avg5'),
    predicted: intraday.at(-1)?.predicted ?? null,
    intraday,
    progressDays: Math.min(...Object.values(markets).map(m => m.progressDays)),
    source: 'sina-1m',
  }
}

// --- Tencent fallback (only 4 prior days available) ---

async function fetchIndexDays(symbol, config) {
  const url = `${DAY_URL}?code=${symbol}`
  const body = await fetchJson(url, { timeoutMs: config.upstreamTimeoutMs })
  const node = body?.data?.[symbol]
  if (!node || !Array.isArray(node.data) || node.data.length === 0) {
    throw new UpstreamError('UPSTREAM_PARSE', `volume intraday structure changed for ${symbol}`)
  }
  return node.data.map(day => {
    const points = []
    for (const line of day.data ?? []) {
      const cols = String(line).trim().split(/\s+/)
      if (cols.length < 3) continue
      const price = Number(cols[1])
      const cumVolume = Number(cols[2])
      const estimated = cols.length < 4 || !Number.isFinite(Number(cols[3]))
      points.push({
        time: cols[0], price, cumVolume,
        cumAmount: estimated ? cumVolume * price : Number(cols[3]),
        estimated,
      })
    }
    return { date: String(day.date), points }
  }).filter(day => day.points.length > 0).sort((a, b) => a.date.localeCompare(b.date))
}

function legacyPredicted(days) {
  if (days.length < 2) return { today: days.at(-1) ?? null, predicted: [] }
  const today = days.at(-1)
  const prior = days.slice(0, -1).slice(-4)
  const priorMaps = prior.map(d => ({ map: new Map(d.points.map(p => [p.time, p.cumAmount])), full: d.points.at(-1).cumAmount || 1 }))
  const predicted = []
  for (const p of today.points) {
    const progresses = priorMaps.map(({ map, full }) => {
      const value = map.get(p.time)
      return value == null ? null : value / full
    }).filter(v => v != null && v > 0)
    if (!progresses.length) continue
    const progress = progresses.reduce((a, b) => a + b, 0) / progresses.length
    if (progress > 0) predicted.push({ time: p.time, cum: p.cumAmount, predicted: p.cumAmount / progress })
  }
  return { today, predicted }
}

async function fetchTencentVolume(config) {
  const markets = {}
  const perMarket = {}
  for (const symbol of VOLUME_SYMBOLS) {
    const days = await fetchIndexDays(symbol, config)
    const { today, predicted } = legacyPredicted(days)
    if (!today) throw new UpstreamError('NO_DATA', `no volume data for ${symbol}`, false)
    const fulls = days.map(d => d.points.at(-1).cumAmount).filter(Number.isFinite)
    const priorFulls = fulls.slice(0, -1)
    const estimated = today.points.some(p => p.estimated)
    markets[symbol] = {
      name: NAMES[symbol] ?? symbol,
      estimated,
      progressDays: Math.min(4, priorFulls.length),
      todayCum: today.points.at(-1)?.cumAmount ?? 0,
      prevFull: priorFulls.at(-1) ?? 0,
      avg5: fulls.slice(0, -1).slice(-5).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(5, priorFulls.length)),
      date: today.date,
    }
    perMarket[symbol] = { predicted }
  }
  const intraday = totalSeries(perMarket)
  const total = key => Object.values(markets).reduce((sum, item) => sum + (item[key] ?? 0), 0)
  return {
    asOf: new Date().toISOString(),
    markets,
    todayCum: total('todayCum'),
    prevFull: total('prevFull'),
    avg5: total('avg5'),
    predicted: intraday.at(-1)?.predicted ?? null,
    intraday,
    progressDays: Math.min(...Object.values(markets).map(m => m.progressDays)),
    source: 'tencent-day',
  }
}

/**
 * Market volume forecast. Primary: Sina 1-minute history for 5 prior complete
 * trading days. Fallback: Tencent day/query (only 4 prior days), flagged degraded.
 */
export async function fetchVolume(config) {
  try {
    return await fetchSinaVolume(config)
  } catch (error) {
    const fallback = await fetchTencentVolume(config)
    return { ...fallback, degraded: true, degradedReason: error.message }
  }
}
