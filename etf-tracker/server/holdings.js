import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { POOL } from './pool.js'

const DEFAULT_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'huijin-2025.json')

/**
 * 2025 annual-report Huijin holdings (static, user-supplied). Missing values stay null.
 */
export async function loadHuijinHoldings(file = DEFAULT_FILE) {
  let parsed = null
  try {
    parsed = JSON.parse(await fs.readFile(file, 'utf8'))
  } catch {
    parsed = null
  }
  const map = new Map()
  for (const item of parsed?.items ?? []) {
    if (typeof item?.code !== 'string') continue
    const shares = Number(item.shares)
    map.set(item.code, Number.isFinite(shares) && shares > 0 ? shares : null)
  }
  const items = POOL.map(pool => ({ code: pool.code, shares: map.get(pool.code) ?? null }))
  return {
    reportPeriod: '2025',
    source: parsed?.source ?? '2025 年报（未提供）',
    provided: typeof parsed?.provided === 'boolean' ? parsed.provided : items.some(i => i.shares != null),
    items,
  }
}
