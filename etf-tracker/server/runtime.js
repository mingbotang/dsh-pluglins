import os from 'node:os'
import path from 'node:path'
import { TtlCache } from './cache.js'
import { POOL, POOL_CODES, isAllowedCode } from './pool.js'
import { fetchQuotes } from './providers/quotes.js'
import { fetchKline } from './providers/kline.js'
import { fetchIntraday } from './providers/intraday.js'
import { fetchVolume } from './providers/volume.js'
import { fetchMargin } from './providers/margin.js'
import { readMergedShares, fileMtime } from './store.js'
import { collectDailyShares, windowKey } from './collector.js'
import { loadHuijinHoldings } from './holdings.js'

const DEFAULT_WINDOWS = ['18:00', '21:30', '22:30', '23:15', '00:30', '06:30', '08:30']

export function resolveConfig(raw = {}) {
  const cfg = {
    refreshMs: 5000,
    quoteCacheMs: 2000,
    shareCacheMs: 60_000,
    klineCacheMs: 30 * 60_000,
    intradayCacheMs: 15_000,
    volumeCacheMs: 15_000,
    marginCacheMs: 60 * 60_000,
    upstreamTimeoutMs: 8000,
    maxCodesPerRequest: 34,
    collectEnabled: true,
    collectWindows: DEFAULT_WINDOWS,
    collectCutoff: '09:15',
    amountMode: 'eastmoney',
    dataDir: process.env.DSH_HOME
      ? path.join(process.env.DSH_HOME, 'etf-tracker')
      : path.join(os.homedir(), '.dsh-etf-tracker'),
    ...raw,
  }
  if (!Number.isInteger(cfg.refreshMs) || cfg.refreshMs < 3000 || cfg.refreshMs > 15000) {
    throw new Error('etf-tracker: refreshMs must be an integer in [3000, 15000]')
  }
  if (!Array.isArray(cfg.collectWindows) || cfg.collectWindows.some(w => !/^\d{2}:\d{2}$/.test(w))) {
    throw new Error('etf-tracker: collectWindows must be HH:mm strings')
  }
  if (!['eastmoney', 'estimate'].includes(cfg.amountMode)) {
    throw new Error('etf-tracker: amountMode must be eastmoney or estimate')
  }
  return cfg
}

function errorBody(code, message, retryable) {
  return { ok: false, error: { code, message, retryable } }
}

function okBody(data, meta) {
  return { ok: true, data, meta: { fetchedAt: Date.now(), stale: data?.stale === true, ...meta } }
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

function parseCodes(params, { allowIndex = false, fallback = null } = {}) {
  const raw = params.get('codes')
  const codes = raw ? raw.split(',').map(s => s.trim()).filter(Boolean) : (fallback ?? [])
  if (codes.length === 0) throw Object.assign(new Error('codes is required'), { code: 'BAD_REQUEST' })
  const unique = [...new Set(codes)]
  if (unique.length > 34) throw Object.assign(new Error('too many codes'), { code: 'BAD_REQUEST' })
  for (const code of unique) {
    const allowed = allowIndex ? isAllowedCode(code) : POOL_CODES.includes(code)
    if (!allowed) throw Object.assign(new Error(`code not in pool: ${code}`), { code: 'BAD_REQUEST' })
  }
  return unique
}

export function createRuntime(config, options = {}) {
  const cache = new TtlCache()
  const health = new Map()
  let disposed = false
  let collectorTimer = null
  let startupTimer = null
  let lastWindowKey = null
  let holdingsPromise = null

  const getHoldings = () => {
    if (!holdingsPromise) holdingsPromise = loadHuijinHoldings()
    return holdingsPromise
  }

  async function runCollect(force = false) {
    try {
      const result = await collectDailyShares({ config, force })
      health.set('collector', { ok: true, at: Date.now(), result })
      return result
    } catch (error) {
      health.set('collector', { ok: false, at: Date.now(), error: error.message })
      throw error
    }
  }

  async function withCache(key, ttl, loader) {
    const cached = cache.get(key)
    if (cached && Date.now() - cached.at < ttl) return cached.value
    try {
      const value = await cache.dedupe(key, loader)
      cache.set(key, value, ttl)
      return value
    } catch (error) {
      if (cached) return { ...cached.value, stale: true }
      throw error
    }
  }

  async function handle(request, peer) {
    if (disposed) return jsonResponse(503, errorBody('DISPOSED', 'plugin disposed', false))
    let admissionStatus = peer?.principal?.kind === 'owner' ? 'owner' : null
    if (admissionStatus !== 'owner' && typeof options.admit === 'function') {
      try {
        const admission = options.admit(request)
        if ('rejection' in admission) admissionStatus = admission.rejection
        else if (admission.peer?.principal?.kind === 'owner') admissionStatus = 'owner'
        else admissionStatus = 403
      } catch {
        admissionStatus = 403
      }
    }
    if (admissionStatus !== 'owner') {
      const status = admissionStatus === 401 ? 401 : 403
      return jsonResponse(status, errorBody(status === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN', '仅本机已认证页面可用', false))
    }
    const url = new URL(request.url)
    const pathname = url.pathname
    const params = url.searchParams
    const method = request.method

    try {
      if (pathname === '/etf-api/health' && method === 'GET') {
        const providers = [...health.entries()].map(([name, value]) => ({ name, ...value }))
        return jsonResponse(200, okBody({ providers, now: new Date().toISOString() }, { source: 'local', asOf: new Date().toISOString() }))
      }
      if (pathname === '/etf-api/bootstrap' && method === 'GET') {
        const mtime = `${await fileMtime(path.join(config.dataDir, 'shares.csv'))}:${await fileMtime(path.join(config.dataDir, 'shares.jsonl'))}`
        const value = await withCache(`bootstrap:${mtime}`, 60_000, async () => {
          const shares = await readMergedShares(config.dataDir, POOL_CODES)
          const holdings = await getHoldings()
          return {
            pool: POOL,
            refreshMs: config.refreshMs,
            shareCoverage: { from: shares.coverage.from, to: shares.coverage.to, rows: shares.items.length },
            huijin2025: holdings.items,
            huijinProvided: holdings.provided,
            caps: { csv: true, margin: true, collect: config.collectEnabled },
            serverTime: new Date().toISOString(),
          }
        })
        return jsonResponse(200, okBody(value, { source: 'bootstrap', asOf: value.serverTime }))
      }
      if (pathname === '/etf-api/quotes' && method === 'GET') {
        const codes = parseCodes(params, { fallback: POOL_CODES })
        const key = `quotes:${codes.join(',')}`
        const value = await withCache(key, config.quoteCacheMs, () => fetchQuotes(codes, config))
        return jsonResponse(200, okBody(value, { source: value.source, asOf: value.asOf, missing: value.missing }))
      }
      if (pathname === '/etf-api/intraday' && method === 'GET') {
        const codes = parseCodes(params, { fallback: POOL_CODES })
        const days = Math.min(Math.max(Number(params.get('days')) || 5, 1), 5)
        const key = `intraday:${codes.join(',')}:${days}`
        const value = await withCache(key, config.intradayCacheMs, () => fetchIntraday(codes, days, config))
        return jsonResponse(200, okBody(value, { source: value.source, asOf: value.asOf }))
      }
      if (pathname === '/etf-api/volume' && method === 'GET') {
        const value = await withCache('volume', config.volumeCacheMs, () => fetchVolume(config))
        return jsonResponse(200, okBody(value, { source: value.source, asOf: value.asOf }))
      }
      if (pathname === '/etf-api/kline' && method === 'GET') {
        const codes = parseCodes(params, { allowIndex: true, fallback: POOL_CODES.slice(0, 3) })
        const days = Math.min(Math.max(Number(params.get('days')) || 120, 1), 300)
        const key = `kline:${codes.join(',')}:${days}:${config.amountMode}`
        const value = await withCache(key, config.klineCacheMs, () => fetchKline(codes, days, config))
        return jsonResponse(200, okBody(value, { source: value.sources.join(','), asOf: value.asOf }))
      }
      if (pathname === '/etf-api/shares' && method === 'GET') {
        const codes = parseCodes(params, { fallback: POOL_CODES })
        const from = params.get('from') || ''
        const to = params.get('to') || ''
        const mtime = `${await fileMtime(path.join(config.dataDir, 'shares.csv'))}:${await fileMtime(path.join(config.dataDir, 'shares.jsonl'))}`
        const key = `shares:${codes.join(',')}:${from}:${to}:${mtime}`
        const value = await withCache(key, config.shareCacheMs, () => readMergedShares(config.dataDir, codes, from, to))
        return jsonResponse(200, okBody(value, { source: value.coverage.source, asOf: value.coverage.to || new Date().toISOString() }))
      }
      if (pathname === '/etf-api/margin' && method === 'GET') {
        const days = Math.min(Math.max(Number(params.get('days')) || 250, 1), 500)
        const key = `margin:${days}`
        const value = await withCache(key, config.marginCacheMs, () => fetchMargin(days, config))
        return jsonResponse(200, okBody(value, { source: value.source, asOf: value.asOf }))
      }
      if (pathname === '/etf-api/shares/collect' && method === 'POST') {
        const result = await runCollect(false)
        return jsonResponse(200, okBody(result, { source: 'collector', asOf: new Date().toISOString() }))
      }
      return jsonResponse(404, errorBody('BAD_REQUEST', 'unknown endpoint', false))
    } catch (error) {
      const code = error?.code && typeof error.code === 'string' ? error.code : 'UPSTREAM_HTTP'
      return jsonResponse(code === 'BAD_REQUEST' ? 400 : 502, errorBody(code, error?.message ?? 'request failed', error?.retryable ?? true))
    }
  }

  // 每日采集：每 30 秒检查是否落在某个采集窗口；同一窗口只触发一次。
  if (config.collectEnabled) {
    collectorTimer = setInterval(() => {
      if (disposed) return
      const now = new Date()
      const key = windowKey(now, config.collectWindows)
      if (!key || key === lastWindowKey) return
      lastWindowKey = key
      runCollect(false).catch(() => {})
    }, 30_000)
    collectorTimer.unref?.()
    // 启动补采：在 18:00 后或次日 09:15 前，补一次最近交易日的值（多窗口会覆盖）。
    startupTimer = setTimeout(() => {
      if (disposed) return
      runCollect(false).catch(() => {})
    }, 1500)
    startupTimer.unref?.()
  }

  return {
    handle,
    dispose() {
      disposed = true
      if (collectorTimer) clearInterval(collectorTimer)
      if (startupTimer) clearTimeout(startupTimer)
      cache.clear()
    },
  }
}
