import fs from 'node:fs/promises'
import path from 'node:path'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function normalizeShares(n) {
  const value = Number(n)
  return Number.isFinite(value) && value > 0 ? value : null
}

function emptyMap() {
  return new Map()
}

export async function readSnapshots(file) {
  try {
    const text = await fs.readFile(file, 'utf8')
    const byDate = new Map()
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue
      let row
      try { row = JSON.parse(line) } catch { continue }
      if (!DATE_RE.test(row?.date) || typeof row?.code !== 'string') continue
      const shares = normalizeShares(row.shares)
      if (shares == null) continue
      if (!byDate.has(row.date)) byDate.set(row.date, new Map())
      byDate.get(row.date).set(row.code, { shares, asOf: row.asOf ?? null })
    }
    return byDate
  } catch (error) {
    if (error.code === 'ENOENT') return new Map()
    throw error
  }
}

export async function readCsv(file) {
  try {
    const text = await fs.readFile(file, 'utf8')
    const byDate = new Map()
    const lines = text.split(/\r?\n/)
    let headerSkipped = false
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim()
      if (!raw || raw.startsWith('#')) continue
      const cols = raw.split(',').map(s => s.trim())
      if (cols[0]?.toLowerCase() === 'date') { headerSkipped = true; continue }
      if (cols.length !== 3) throw new Error(`shares.csv 第 ${i + 1} 行应为 date,code,shares`)
      const [date, code, sharesText] = cols
      if (!DATE_RE.test(date)) throw new Error(`shares.csv 第 ${i + 1} 行日期格式错误`)
      if (!/^\d{6}$/.test(code)) throw new Error(`shares.csv 第 ${i + 1} 行代码格式错误`)
      const shares = normalizeShares(sharesText)
      if (shares == null) throw new Error(`shares.csv 第 ${i + 1} 行份额必须为正数`)
      if (byDate.get(date)?.has(code)) throw new Error(`shares.csv 第 ${i + 1} 行重复：${date} ${code}`)
      if (!byDate.has(date)) byDate.set(date, new Map())
      byDate.get(date).set(code, { shares, asOf: 'csv' })
    }
    void headerSkipped
    return byDate
  } catch (error) {
    if (error.code === 'ENOENT') return new Map()
    throw error
  }
}

export function mergeShares(csv, snapshots) {
  const merged = new Map()
  for (const [date, map] of snapshots) merged.set(date, new Map(map))
  for (const [date, map] of csv) {
    if (!merged.has(date)) merged.set(date, new Map())
    const target = merged.get(date)
    for (const [code, value] of map) target.set(code, value)
  }
  return merged
}

export async function writeSnapshotsAtomic(file, byDate) {
  const rows = []
  for (const date of [...byDate.keys()].sort()) {
    const map = byDate.get(date)
    for (const code of [...map.keys()].sort()) {
      const value = map.get(code)
      rows.push(JSON.stringify({ date, code, shares: value.shares, asOf: value.asOf ?? null }))
    }
  }
  const tmp = `${file}.${process.pid}.tmp`
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(tmp, rows.join('\n') + (rows.length ? '\n' : ''), 'utf8')
  await fs.rename(tmp, file)
}

export async function upsertSnapshot(dataDir, date, rows) {
  const file = path.join(dataDir, 'shares.jsonl')
  const byDate = await readSnapshots(file)
  if (!byDate.has(date)) byDate.set(date, new Map())
  const target = byDate.get(date)
  for (const row of rows) {
    const shares = normalizeShares(row.shares)
    if (shares == null) continue
    target.set(row.code, { shares, asOf: row.asOf ?? null })
  }
  await writeSnapshotsAtomic(file, byDate)
  return target.size
}

export async function readMergedShares(dataDir, codes, from, to) {
  const csv = await readCsv(path.join(dataDir, 'shares.csv'))
  const snap = await readSnapshots(path.join(dataDir, 'shares.jsonl'))
  const merged = mergeShares(csv, snap)
  const items = []
  const dates = [...merged.keys()].filter(d => (!from || d >= from) && (!to || d <= to)).sort()
  for (const date of dates) {
    for (const code of codes) {
      const value = merged.get(date)?.get(code)
      if (value) items.push({ code, date, shares: value.shares, asOf: value.asOf })
    }
  }
  const covered = new Map()
  for (const date of dates) covered.set(date, codes.filter(code => merged.get(date)?.has(code)).length)
  return {
    items,
    coverage: {
      from: dates[0] ?? null,
      to: dates.at(-1) ?? null,
      complete: dates.length > 0 && codes.every(code => merged.get(dates.at(-1))?.has(code)),
      source: csv.size > 0 ? 'mixed' : 'snapshot',
    },
    coveredByDate: Object.fromEntries(covered),
  }
}

export async function fileMtime(file) {
  try {
    const stat = await fs.stat(file)
    return stat.mtimeMs
  } catch (error) {
    if (error.code === 'ENOENT') return 0
    throw error
  }
}
