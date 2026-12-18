import { fetchJson, fetchText, UpstreamError } from '../http.js'
import { POOL_BY_CODE, symbolOf } from '../pool.js'

const TENCENT_URL = 'https://qt.gtimg.cn/q='
const EASTMONEY_URL = 'https://push2.eastmoney.com/api/qt/ulist.np/get'

export function parseTencentTime(value) {
  if (!/^\d{14}$/.test(value ?? '')) return null
  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(4, 6))
  const day = Number(value.slice(6, 8))
  const hour = Number(value.slice(8, 10))
  const minute = Number(value.slice(10, 12))
  const second = Number(value.slice(12, 14))
  return new Date(Date.UTC(year, month - 1, day, hour - 8, minute, second)).toISOString()
}

function parseTencent(text) {
  const items = []
  const missing = []
  let latest = null
  for (const segment of text.split(';')) {
    const match = segment.match(/="([^"]*)"/)
    if (!match) continue
    const p = match[1].split('~')
    if (p.length < 73) continue
    const code = p[2]
    const price = Number(p[3])
    if (!POOL_BY_CODE.has(code)) continue
    if (!Number.isFinite(price) || price <= 0) {
      missing.push(code)
      continue
    }
    const asOf = parseTencentTime(p[30])
    if (asOf && (!latest || asOf > latest)) latest = asOf
    items.push({
      code,
      name: p[1],
      price,
      prevClose: Number(p[4]) || null,
      pct: Number(p[32]) || 0,
      volume: Number(p[6]) || 0,
      amount: Number(p[37]) * 1e4,
      outer: Number(p[7]) || 0,
      inner: Number(p[8]) || 0,
      shares: Number(p[72]) > 0 ? Number(p[72]) : null,
      high: Number(p[33]) || null,
      low: Number(p[34]) || null,
      asOf,
    })
  }
  return { items, missing, latest }
}

async function fetchEastmoney(codes, config) {
  const secids = codes.map(code => (/^(51|56|58)/.test(code) ? '1.' : '0.') + code).join(',')
  const url = `${EASTMONEY_URL}?fltt=2&secids=${secids}&fields=f2,f3,f5,f6,f12,f13,f14,f124`
  const body = await fetchJson(url, { timeoutMs: config.upstreamTimeoutMs })
  if (body?.rc !== 0 || !Array.isArray(body?.data?.diff)) {
    throw new UpstreamError('UPSTREAM_PARSE', 'Eastmoney quote structure changed')
  }
  const items = []
  const missing = []
  let latest = null
  for (const d of body.data.diff) {
    const code = String(d.f12)
    if (!POOL_BY_CODE.has(code)) continue
    if (typeof d.f2 !== 'number' || d.f2 <= 0) {
      missing.push(code)
      continue
    }
    const asOf = d.f124 ? new Date(Number(d.f124) * 1000).toISOString() : null
    if (asOf && (!latest || asOf > latest)) latest = asOf
    items.push({
      code,
      name: d.f14,
      price: d.f2,
      prevClose: null,
      pct: Number(d.f3) || 0,
      volume: Number(d.f5) || 0,
      amount: Number(d.f6) || 0,
      outer: 0,
      inner: 0,
      shares: null,
      high: null,
      low: null,
      asOf,
    })
  }
  return { items, missing, source: 'eastmoney-push2', asOf: latest ?? new Date().toISOString() }
}

/**
 * Fetch quotes for pool ETFs. Primary Tencent (also returns current total shares),
 * fallback Eastmoney.
 * @param {string[]} codes
 * @param {object} config
 */
export async function fetchQuotes(codes, config) {
  const unique = [...new Set(codes)]
  try {
    const url = TENCENT_URL + unique.map(symbolOf).join(',')
    const text = await fetchText(url, { encoding: 'gb18030', timeoutMs: config.upstreamTimeoutMs })
    const parsed = parseTencent(text)
    return {
      items: parsed.items,
      missing: [...new Set([...parsed.missing, ...unique.filter(code => !parsed.items.some(i => i.code === code) && !parsed.missing.includes(code))])],
      source: 'tencent-quote',
      asOf: parsed.latest ?? new Date().toISOString(),
    }
  } catch (error) {
    const fallback = await fetchEastmoney(unique, config)
    fallback.error = error.message
    return fallback
  }
}
