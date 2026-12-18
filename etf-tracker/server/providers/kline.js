import { fetchJson, UpstreamError } from '../http.js'
import { isAllowedCode, secidOf, symbolOf } from '../pool.js'

const KLINE_URL = 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get'
const EASTMONEY_KLINE = 'https://push2his.eastmoney.com/api/qt/stock/kline/get'

async function fetchEastmoneyAmount(code, days, config) {
  const secid = secidOf(code)
  const end = new Date()
  const beg = new Date(end.getTime() - (days + 30) * 86400000)
  const fmt = d => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`
  const url = `${EASTMONEY_KLINE}?secid=${secid}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61&klt=101&fqt=0&beg=${fmt(beg)}&end=${fmt(end)}&lmt=${days + 10}`
  const body = await fetchJson(url, { timeoutMs: Math.min(config.upstreamTimeoutMs, 4000), retries: 0 })
  if (body?.rc !== 0 || !Array.isArray(body?.data?.klines)) {
    throw new UpstreamError('UPSTREAM_PARSE', 'Eastmoney kline structure changed')
  }
  const amounts = new Map()
  for (const line of body.data.klines) {
    const cols = line.split(',')
    if (cols.length >= 7) amounts.set(cols[0], Number(cols[6]) || null)
  }
  return amounts
}

/**
 * Daily bars from Tencent (close), optional Eastmoney amount; falls back to
 * volume × close estimate for ETF bars without amount.
 * @param {string[]} codes
 * @param {number} days
 * @param {object} config
 */
export async function fetchKline(codes, days, config) {
  const result = {}
  const sources = new Set()
  const unique = [...new Set(codes)]
  for (const code of unique) {
    if (!isAllowedCode(code)) throw new UpstreamError('BAD_REQUEST', `unknown code: ${code}`, false)
    const symbol = symbolOf(code)
    const url = `${KLINE_URL}?param=${symbol},day,,,${Math.min(Math.max(days, 1), 300)},qfq`
    const body = await fetchJson(url, { timeoutMs: config.upstreamTimeoutMs })
    const node = body?.data?.[symbol]
    const raw = node?.qfqday ?? node?.day
    if (!Array.isArray(raw)) {
      result[code] = []
      continue
    }
    const bars = raw.map(row => ({
      date: row[0],
      close: Number(row[2]),
      high: Number(row[3]),
      low: Number(row[4]),
      volume: Number(row[5]),
      amount: null,
      amountEstimated: null,
    })).filter(bar => bar.date && Number.isFinite(bar.close))

    let amounts = null
    if (config.amountMode !== 'estimate' && /^\d{6}$/.test(code)) {
      try {
        amounts = await fetchEastmoneyAmount(code, days, config)
        sources.add('eastmoney-amount')
      } catch {
        amounts = null
      }
    }
    for (const bar of bars) {
      if (amounts?.has(bar.date) && Number.isFinite(amounts.get(bar.date))) {
        bar.amount = amounts.get(bar.date)
        bar.amountEstimated = false
      } else if (Number.isFinite(bar.volume) && Number.isFinite(bar.close)) {
        bar.amount = bar.volume * 100 * bar.close
        bar.amountEstimated = true
        sources.add('volume-estimate')
      }
    }
    result[code] = bars
    sources.add('tencent-kline')
  }
  const latest = Object.values(result).flat().reduce((max, bar) => (bar.date > max ? bar.date : max), '')
  return { bars: result, sources: [...sources], asOf: latest || new Date().toISOString() }
}
