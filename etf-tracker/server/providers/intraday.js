import { fetchJson, UpstreamError } from '../http.js'
import { symbolOf } from '../pool.js'

const DAY_URL = 'https://web.ifzq.gtimg.cn/appstock/app/day/query'

function parseDay(day) {
  const points = []
  for (const line of day.data ?? []) {
    const cols = String(line).trim().split(/\s+/)
    if (cols.length < 4) continue
    points.push({
      time: cols[0],
      price: Number(cols[1]),
      cumVolume: Number(cols[2]),
      cumAmount: Number(cols[3]),
    })
  }
  return { date: day.date, points }
}

/** 5-day 1-minute cumulative series from Tencent for one code. */
export async function fetchIntraday(codes, days, config) {
  const result = {}
  const unique = [...new Set(codes)]
  for (const code of unique) {
    const symbol = symbolOf(code)
    const url = `${DAY_URL}?code=${symbol}`
    const body = await fetchJson(url, { timeoutMs: config.upstreamTimeoutMs })
    const node = body?.data?.[symbol]
    if (!node || !Array.isArray(node.data)) {
      throw new UpstreamError('UPSTREAM_PARSE', `intraday structure changed for ${code}`)
    }
    const parsed = node.data
      .map(parseDay)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .slice(-Math.max(1, Math.min(days, 5)))
    result[code] = parsed
  }
  const latest = Object.values(result).flat().map(d => d.date).flat().sort().at(-1) ?? ''
  return { series: result, source: 'tencent-day', asOf: latest || new Date().toISOString() }
}
