import { fetchJson, UpstreamError } from '../http.js'

const DATACENTER = 'https://datacenter-web.eastmoney.com/api/data/v1/get'

/** Market-wide margin balance history (RPTA_RZRQ_LSHJ), daily. */
export async function fetchMargin(days, config) {
  const pageSize = Math.min(Math.max(Number(days) || 120, 1), 500)
  const url = `${DATACENTER}?reportName=RPTA_RZRQ_LSHJ&columns=ALL&source=WEB&sortColumns=dim_date&sortTypes=-1&pageNumber=1&pageSize=${pageSize}`
  const body = await fetchJson(url, { timeoutMs: config.upstreamTimeoutMs })
  if (body?.code !== 0 || !Array.isArray(body?.result?.data)) {
    throw new UpstreamError('UPSTREAM_PARSE', body?.message || 'margin structure changed')
  }
  const points = body.result.data
    .map(row => ({
      date: String(row.DIM_DATE ?? '').slice(0, 10),
      financing: Number(row.RZYE),
      securities: Number(row.RQYE),
    }))
    .filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(p.financing) && Number.isFinite(p.securities))
    .reverse()
  return { points, source: 'eastmoney-margin', asOf: points.at(-1)?.date ?? new Date().toISOString() }
}
