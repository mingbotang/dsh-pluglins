import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { readCsv, readSnapshots, mergeShares, readMergedShares, upsertSnapshot } from '../server/store.js'
import { tradeDateFor, isFinalized, isTradingDay } from '../server/collector.js'
import { computeMarket } from '../server/providers/volume.js'
import { resolveConfig, createRuntime } from '../server/runtime.js'

test('CSV overrides same-day snapshot and coverage marks 34/34', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'etf-store-'))
  await fs.writeFile(path.join(dir, 'shares.csv'), 'date,code,shares\n2026-12-14,510050,1000\n2026-12-14,510300,2000\n')
  await upsertSnapshot(dir, '2026-12-14', [
    { code: '510050', shares: 900, asOf: 'snap' },
    { code: '510300', shares: 2000, asOf: 'snap' },
    { code: '159915', shares: 3000, asOf: 'snap' },
  ])
  const csv = await readCsv(path.join(dir, 'shares.csv'))
  const snap = await readSnapshots(path.join(dir, 'shares.jsonl'))
  const merged = mergeShares(csv, snap)
  assert.equal(merged.get('2026-12-14').get('510050').shares, 1000)
  assert.equal(merged.get('2026-12-14').get('159915').shares, 3000)
  const result = await readMergedShares(dir, ['510050', '510300', '159915'], '', '')
  assert.equal(result.items.length, 3)
  assert.equal(result.coverage.complete, true)
  assert.equal(result.coverage.source, 'mixed')
})

test('duplicate CSV row is rejected with line number', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'etf-store-'))
  const file = path.join(dir, 'shares.csv')
  await fs.writeFile(file, 'date,code,shares\n2026-12-14,510050,1000\n2026-12-14,510050,1200\n')
  await assert.rejects(() => readCsv(file), /第 3 行重复/)
})

test('trade date windows', () => {
  assert.equal(tradeDateFor(new Date('2026-12-14T12:00:00+08:00')), null)
  assert.equal(tradeDateFor(new Date('2026-12-14T19:00:00+08:00')), '2026-12-14')
  assert.equal(tradeDateFor(new Date('2026-12-15T01:00:00+08:00')), '2026-12-14')
  assert.equal(tradeDateFor(new Date('2026-12-14T08:00:00+08:00')), '2026-12-11')
})

test('finalized after next-day 09:15', () => {
  assert.equal(isFinalized('2026-12-14', new Date('2026-12-15T08:00:00+08:00')), false)
  assert.equal(isFinalized('2026-12-14', new Date('2026-12-15T09:16:00+08:00')), true)
})

test('bootstrap shareCoverage invalidates when CSV changes', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'etf-bootstrap-'))
  const config = resolveConfig({ dataDir: dir, collectEnabled: false })
  const runtime = createRuntime(config)
  const peer = { principal: { kind: 'owner' } }
  const readCoverage = async () => {
    const response = await runtime.handle(new Request('http://local/etf-api/bootstrap'), peer)
    return (await response.json()).data.shareCoverage
  }
  assert.equal((await readCoverage()).rows, 0)
  await fs.writeFile(path.join(dir, 'shares.csv'), 'date,code,shares\n2026-12-14,510050,1000\n')
  const after = await readCoverage()
  assert.equal(after.rows, 1)
  assert.equal(after.from, '2026-12-14')
  runtime.dispose()
  await fs.rm(dir, { recursive: true, force: true })
})

test('isTradingDay does not cache a transient failure', async () => {
  const original = globalThis.fetch
  const config = { upstreamTimeoutMs: 1000, amountMode: 'estimate', dataDir: 'unused' }
  const date = '2099-01-02'
  try {
    globalThis.fetch = async () => { throw new Error('network down') }
    assert.equal(await isTradingDay(date, config), false)
    const payload = JSON.stringify({ data: { sh000001: { qfqday: [[date, '1', '1', '1', '1', '1']] } } })
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => new TextEncoder().encode(payload).buffer,
    })
    assert.equal(await isTradingDay(date, config), true)
  } finally {
    globalThis.fetch = original
  }
})

test('computeMarket uses 5 prior complete trading days', () => {
  const days = Array.from({ length: 6 }, (_, i) => ({
    date: `2026-12-0${i + 1}`,
    points: [
      { time: '0930', cumAmount: 10 },
      { time: '0931', cumAmount: 20 },
      { time: '1500', cumAmount: 100 },
    ],
  }))
  const result = computeMarket(days)
  assert.equal(result.progressDays, 5)
  assert.equal(result.todayCum, 100)
  assert.equal(result.prevFull, 100)
  assert.equal(result.avg5, 100)
  assert.equal(result.predicted.at(-1).predicted, 100)
})

test('runtime admits HTTP browser requests through connection callback', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'etf-admit-'))
  const config = resolveConfig({ dataDir: dir, collectEnabled: false })
  const allowed = createRuntime(config, { admit: () => ({ peer: { principal: { kind: 'owner' } } }) })
  const ok = await allowed.handle(new Request('http://local/etf-api/bootstrap'))
  assert.equal(ok.status, 200)
  allowed.dispose()
  const denied = createRuntime(config, { admit: () => ({ rejection: 401 }) })
  const refused = await denied.handle(new Request('http://local/etf-api/bootstrap'))
  assert.equal(refused.status, 401)
  denied.dispose()
  await fs.rm(dir, { recursive: true, force: true })
})
