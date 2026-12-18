window.__ModuleLoader__.load({
  id: '@local/etf-tracker',
  factory(require) {
    const React = require('react')
const CSS = `
.etf-root { --etf-bg: var(--dsw-alias-bg-base, #f6f7f9); --etf-surface: var(--dsw-alias-bg-layer-1, #ffffff); --etf-surface-2: var(--dsw-alias-bg-layer-2, #fafbfc); --etf-text: var(--dsw-alias-label-primary, #1d2129); --etf-text-2: var(--dsw-alias-label-secondary, #4e5969); --etf-border: var(--dsw-alias-border-l1, #e5e6eb); --etf-border-2: var(--dsw-alias-border-l2, #d0d3d9); --etf-accent: var(--dsw-alias-brand-primary, #2b5cff); --etf-up: #e03131; --etf-down: #0f9d58; background: var(--etf-bg); color: var(--etf-text); padding: 18px 22px 40px; font: 13px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; min-height: 100%; box-sizing: border-box; }
.etf-root * { box-sizing: border-box; }
.etf-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.etf-h1 { margin: 0; font-size: 19px; font-weight: 700; letter-spacing: -.2px; }
.etf-sub { margin-top: 4px; color: var(--etf-text-2); font-size: 12px; }
.etf-meta { display: flex; gap: 10px; align-items: center; color: var(--etf-text-2); font-size: 11px; white-space: nowrap; }
.etf-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--etf-down); margin-right: 4px; }
.etf-dot.warn { background: #b45309; }
.etf-summary { display: grid; grid-template-columns: repeat(4, 1fr); background: var(--etf-surface); border: 1px solid var(--etf-border); border-radius: 10px; margin-top: 14px; overflow: hidden; }
.etf-summary > div { padding: 12px 15px; border-left: 1px solid var(--etf-border); min-width: 0; }
.etf-summary > div:first-child { border-left: 0; }
.etf-label { font-size: 11px; color: var(--etf-text-2); }
.etf-value { font-size: 19px; font-weight: 650; font-variant-numeric: tabular-nums; margin-top: 2px; }
.etf-note { font-size: 10px; color: var(--etf-text-2); margin-top: 1px; }
.etf-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 14px; margin-top: 14px; }
.etf-card { background: var(--etf-surface); border: 1px solid var(--etf-border); border-radius: 10px; overflow: hidden; min-width: 0; }
.etf-card-head { padding: 12px 15px 8px; display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.etf-card-title { font-size: 14px; font-weight: 650; }
.etf-card-sub { font-size: 11px; color: var(--etf-text-2); margin-top: 2px; }
.etf-card-body { padding: 0 15px 12px; }
.etf-table-wrap { overflow: auto; max-height: 480px; }
.etf-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.etf-table th { position: sticky; top: 0; background: var(--etf-surface-2); color: var(--etf-text-2); font-size: 10px; font-weight: 500; text-align: left; padding: 6px 8px; white-space: nowrap; }
.etf-table td { padding: 6px 8px; border-top: 1px solid var(--etf-border); white-space: nowrap; font-size: 12px; }
.etf-table .num { text-align: right; }
.etf-up { color: var(--etf-up); }
.etf-down { color: var(--etf-down); }
.etf-muted { color: var(--etf-text-2); }
.etf-code { font-family: Consolas, monospace; font-size: 10px; color: var(--etf-text-2); }
.etf-state { padding: 18px; border: 1px dashed var(--etf-border-2); border-radius: 8px; color: var(--etf-text-2); }
.etf-state strong { display: block; color: var(--etf-text); margin-bottom: 4px; }
.etf-btn { border: 1px solid var(--etf-border-2); background: var(--etf-surface); color: var(--etf-text-2); border-radius: 6px; padding: 4px 9px; font-size: 11px; cursor: pointer; margin-top: 8px; }
.etf-btn:hover { border-color: var(--etf-accent); color: var(--etf-accent); }
.etf-kv { display: grid; grid-template-columns: auto 1fr; gap: 5px 10px; font-size: 11px; }
.etf-kv dt { color: var(--etf-text-2); }
.etf-kv dd { margin: 0; font-variant-numeric: tabular-nums; }
.etf-chart { width: 100%; }
.etf-chart svg { display: block; width: 100%; height: auto; }
.etf-chart text { font-size: 9px; fill: var(--etf-text-2); }
.etf-chart .grid { stroke: var(--etf-border); stroke-width: 1; }
.etf-chart .axis { stroke: var(--etf-border-2); stroke-width: 1; }
.etf-foot { margin-top: 14px; color: var(--etf-text-2); font-size: 10px; line-height: 1.7; }
.etf-chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border: 1px solid var(--etf-border); border-radius: 999px; font-size: 10px; color: var(--etf-text-2); background: var(--etf-surface-2); }
@media (max-width: 900px) { .etf-grid { grid-template-columns: minmax(0, 1fr); } .etf-summary { grid-template-columns: repeat(2, 1fr); } .etf-summary > div:nth-child(3) { border-left: 0; border-top: 1px solid var(--etf-border); } .etf-summary > div:nth-child(4) { border-top: 1px solid var(--etf-border); } }
@media (max-width: 620px) { .etf-root { padding: 12px 12px 30px; } .etf-head { flex-direction: column; } .etf-meta { white-space: normal; } }
`

const fmt = (n, digits = 2) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—')
const signed = (n, digits = 2) => (Number.isFinite(Number(n)) ? (Number(n) > 0 ? '+' : Number(n) < 0 ? '−' : '') + fmt(Math.abs(Number(n)), digits) : '—')
const pct = (n, digits = 2) => (Number.isFinite(Number(n)) ? (Number(n) > 0 ? '+' : '') + fmt(n, digits) + '%' : '—')
const yi = n => fmt(Number(n) / 1e8, 2)
const clock = iso => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleTimeString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
}
const shDate = iso => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function useJson(url, { interval = 0, pauseWhenHidden = true } = {}) {
  const [state, setState] = React.useState({ status: 'loading', body: null, error: null, at: 0, refreshing: false })
  const retryRef = React.useRef(() => {})
  const inFlightRef = React.useRef(false)
  React.useEffect(() => {
    let stopped = false
    let timer = null
    let failures = 0
    const tick = async () => {
      if (pauseWhenHidden && typeof document !== 'undefined' && document.visibilityState !== 'visible') return schedule()
      if (inFlightRef.current) return
      inFlightRef.current = true
      if (!stopped) setState(prev => ({ ...prev, refreshing: true }))
      try {
        const response = await fetch(url, { cache: 'no-store' })
        const body = await response.json()
        if (!body?.ok) throw Object.assign(new Error(body?.error?.message ?? `HTTP ${response.status}`), body?.error ?? {})
        if (!stopped) {
          failures = 0
          setState({ status: 'ready', body, error: null, at: Date.now(), refreshing: false })
        }
      } catch (error) {
        failures += 1
        if (!stopped) setState(prev => ({ ...prev, status: prev.body ? 'stale' : 'error', error, refreshing: false }))
      } finally {
        inFlightRef.current = false
        schedule()
      }
    }
    const schedule = () => {
      if (stopped || !interval) return
      if (timer) clearTimeout(timer)
      const delay = Math.min(30000, interval * 2 ** Math.min(failures, 3))
      timer = setTimeout(tick, delay)
    }
    const retry = () => {
      if (stopped) return
      if (timer) clearTimeout(timer)
      failures = 0
      tick()
    }
    retryRef.current = retry
    const onVisible = () => {
      if (stopped || document.visibilityState !== 'visible') return
      if (timer) clearTimeout(timer)
      tick()
    }
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
    tick()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
    }
  }, [url, interval, pauseWhenHidden])
  return { ...state, retry: () => retryRef.current() }
}

function QuoteTable({ items }) {
  return React.createElement('div', { className: 'etf-table-wrap' },
    React.createElement('table', { className: 'etf-table' },
      React.createElement('thead', null, React.createElement('tr', null,
        ['ETF', '跟踪指数', '现价', '涨跌幅', '成交量(万手)', '成交额(亿)', '行情时间'].map((label, i) =>
          React.createElement('th', { key: label, className: i >= 2 && i <= 5 ? 'num' : '' }, label)))),
      React.createElement('tbody', null, items.map(item =>
        React.createElement('tr', { key: item.code },
          React.createElement('td', null,
            React.createElement('div', null, item.name),
            React.createElement('div', { className: 'etf-code' }, item.code)),
          React.createElement('td', { className: 'etf-muted' }, item.indexName ?? ''),
          React.createElement('td', { className: 'num' }, fmt(item.price, 3)),
          React.createElement('td', { className: 'num ' + (item.pct > 0 ? 'etf-up' : item.pct < 0 ? 'etf-down' : 'etf-muted') }, pct(item.pct)),
          React.createElement('td', { className: 'num' }, fmt(item.volume / 10000, 1)),
          React.createElement('td', { className: 'num' }, yi(item.amount)),
          React.createElement('td', { className: 'num etf-muted' }, clock(item.asOf)))))))
}

function VolumeChart({ intraday }) {
  if (!Array.isArray(intraday) || intraday.length < 2) return React.createElement('div', { className: 'etf-state' }, '量能分时数据不足')
  const W = 720, H = 190, P = { l: 48, r: 14, t: 10, b: 22 }
  const values = intraday.map(p => p.predicted).filter(Number.isFinite)
  const max = Math.max(...values) * 1.08
  const min = Math.min(...values) * 0.92
  const x = i => P.l + (i + 0.5) * (W - P.l - P.r) / intraday.length
  const y = v => P.t + (H - P.t - P.b) - ((v - min) / (max - min || 1)) * (H - P.t - P.b)
  const points = intraday.map((p, i) => `${x(i)},${y(p.predicted)}`).join(' ')
  const step = Math.max(1, Math.ceil(intraday.length / 8))
  return React.createElement('div', { className: 'etf-chart' },
    React.createElement('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '全市场分时预测量能' },
      [0, 1, 2, 3].map(k => {
        const yy = P.t + (H - P.t - P.b) * k / 3
        const val = max - (max - min) * k / 3
        return React.createElement(React.Fragment, { key: k },
          React.createElement('line', { className: 'grid', x1: P.l, y1: yy, x2: W - P.r, y2: yy }),
          React.createElement('text', { x: P.l - 6, y: yy + 3, textAnchor: 'end' }, yi(val / 1e8)))
      }),
      React.createElement('line', { className: 'axis', x1: P.l, y1: H - P.b, x2: W - P.r, y2: H - P.b }),
      React.createElement('polyline', { points, fill: 'none', stroke: '#e03131', strokeWidth: 1.8 }),
      intraday.filter((_, i) => i % step === 0 || i === intraday.length - 1).map((p, i) =>
        React.createElement('text', { key: p.time, x: x(intraday.indexOf(p)), y: H - 6, textAnchor: 'middle' }, p.time.slice(0, 2) + ':' + p.time.slice(2)))))
}

function EtfDashboard() {
  const boot = useJson('/etf-api/bootstrap', { interval: 0 })
  const quotes = useJson('/etf-api/quotes', { interval: 5000 })
  const volume = useJson('/etf-api/volume', { interval: 30000 })

  const pool = boot.body?.data?.pool ?? []
  const poolMap = new Map(pool.map(item => [item.code, item]))
  const items = (quotes.body?.data?.items ?? []).map(item => ({ ...item, indexName: poolMap.get(item.code)?.indexName ?? '' }))
  const totalAmount = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  const upCount = items.filter(item => item.pct > 0).length
  const downCount = items.filter(item => item.pct < 0).length
  const latest = items.map(item => item.asOf).filter(Boolean).sort().at(-1)
  const coverage = boot.body?.data?.shareCoverage
  const vol = volume.body?.data
  return React.createElement('div', { className: 'etf-root' },
    React.createElement('style', null, CSS),
    React.createElement('div', { className: 'etf-head' },
      React.createElement('div', null,
        React.createElement('h1', { className: 'etf-h1' }, 'ETF 跟踪器'),
        React.createElement('div', { className: 'etf-sub' }, '34 只重点宽基 ETF · 行情、份额与资金动向', React.createElement('span', { className: 'etf-chip', style: { marginLeft: 8 } }, '数据来自公开行情')),
      ),
      React.createElement('div', { className: 'etf-meta' },
        React.createElement('span', null,
          React.createElement('span', { className: 'etf-dot' + (quotes.status === 'stale' ? ' warn' : '') }),
          latest ? `行情 ${shDate(latest)}` : '行情加载中'),
        quotes.status === 'stale' ? React.createElement('span', null, '· 延迟') : null,
      ),
    ),
    React.createElement('div', { className: 'etf-summary' },
      React.createElement('div', null,
        React.createElement('div', { className: 'etf-label' }, '重点池成交额'),
        React.createElement('div', { className: 'etf-value' }, yi(totalAmount) + ' 亿元'),
        React.createElement('div', { className: 'etf-note' }, '34 只合计')),
      React.createElement('div', null,
        React.createElement('div', { className: 'etf-label' }, '涨跌分布'),
        React.createElement('div', { className: 'etf-value' }, React.createElement('span', { className: 'etf-up' }, String(upCount)), ' / ', React.createElement('span', { className: 'etf-down' }, String(downCount))),
        React.createElement('div', { className: 'etf-note' }, '上涨 / 下跌')),
      React.createElement('div', null,
        React.createElement('div', { className: 'etf-label' }, '份额覆盖'),
        React.createElement('div', { className: 'etf-value', style: { fontSize: 15 } }, coverage?.from ? `${coverage.from} 起` : '待积累'),
        React.createElement('div', { className: 'etf-note' }, coverage?.rows ? `${coverage.rows} 条快照` : '首次运行后每日采集')),
      React.createElement('div', null,
        React.createElement('div', { className: 'etf-label' }, '预测量能'),
        React.createElement('div', { className: 'etf-value' }, vol?.predicted ? yi(vol.predicted) + ' 亿元' : '—'),
        React.createElement('div', { className: 'etf-note' }, vol?.todayCum ? `今日累计 ${yi(vol.todayCum)} 亿` : '等待盘中数据')),
    ),
    React.createElement('div', { className: 'etf-grid' },
      React.createElement('section', { className: 'etf-card' },
        React.createElement('div', { className: 'etf-card-head' },
          React.createElement('div', null,
            React.createElement('div', { className: 'etf-card-title' }, '标的概览'),
            React.createElement('div', { className: 'etf-card-sub' }, `${items.length} / 34 只 · 现价 / 涨跌幅 / 成交量 / 成交额`)),
          React.createElement('span', { className: 'etf-chip' }, quotes.status === 'stale' ? '延迟' : quotes.status === 'loading' ? '加载中' : '已更新')),
        React.createElement('div', { className: 'etf-card-body' },
          items.length > 0
            ? React.createElement(QuoteTable, { items })
            : quotes.status === 'loading'
              ? React.createElement('div', { className: 'etf-state' }, React.createElement('strong', null, '正在加载'), ' 读取标的池与行情…')
              : React.createElement('div', { className: 'etf-state' },
                React.createElement('strong', null, '行情接口请求失败。'),
                String(quotes.error?.message ?? '请稍后重试'),
                React.createElement('button', { className: 'etf-btn', disabled: quotes.refreshing, onClick: quotes.retry }, quotes.refreshing ? '重试中…' : '重试')))),
      React.createElement('div', null,
        React.createElement('section', { className: 'etf-card' },
          React.createElement('div', { className: 'etf-card-head' },
            React.createElement('div', null,
              React.createElement('div', { className: 'etf-card-title' }, '市场量能预估'),
              React.createElement('div', { className: 'etf-card-sub' }, '沪深京股票累计成交额 · 近 5 个交易日同刻进度'))),
          React.createElement('div', { className: 'etf-card-body' },
            vol
              ? React.createElement(React.Fragment, null,
                React.createElement('div', { className: 'etf-kv', style: { marginBottom: 8 } },
                  React.createElement('dt', null, '今日累计'), React.createElement('dd', null, yi(vol.todayCum) + ' 亿元'),
                  React.createElement('dt', null, '预测全天'), React.createElement('dd', null, vol.predicted ? yi(vol.predicted) + ' 亿元' : '—'),
                  React.createElement('dt', null, '上一交易日'), React.createElement('dd', null, yi(vol.prevFull) + ' 亿元'),
                  React.createElement('dt', null, '近 5 日均量'), React.createElement('dd', null, yi(vol.avg5) + ' 亿元'),
                  React.createElement('dt', null, '分市场'), React.createElement('dd', null,
                    Object.values(vol.markets ?? {}).map(m => `${m.name} ${yi(m.todayCum)} 亿`).join(' · '))),
                React.createElement(VolumeChart, { intraday: vol.intraday }),
                React.createElement('div', { className: 'etf-foot', style: { marginTop: 6 } },
                  `京市按北证50成分股统计；量能预测使用近 ${vol.progressDays ?? 5} 个完整交易日。` + (vol.degraded ? '（当前为降级口径）' : '')))
              : volume.status === 'loading'
                ? React.createElement('div', { className: 'etf-state' }, '量能数据加载中…')
                : React.createElement('div', { className: 'etf-state' },
                  React.createElement('strong', null, '量能接口不可用'),
                  React.createElement('button', { className: 'etf-btn', disabled: volume.refreshing, onClick: volume.retry }, volume.refreshing ? '重试中…' : '重试')))),
        React.createElement('section', { className: 'etf-card', style: { marginTop: 14 } },
          React.createElement('div', { className: 'etf-card-head' },
            React.createElement('div', null,
              React.createElement('div', { className: 'etf-card-title' }, '数据状态'),
              React.createElement('div', { className: 'etf-card-sub' }, '阶段交付：行情与量能已接通；份额序列自首次运行起积累'))),
          React.createElement('div', { className: 'etf-card-body' },
            boot.status === 'error'
              ? React.createElement('div', { className: 'etf-state' },
                React.createElement('strong', null, '基础数据加载失败'),
                React.createElement('button', { className: 'etf-btn', disabled: boot.refreshing, onClick: boot.retry }, boot.refreshing ? '重试中…' : '重试'))
              : React.createElement('div', { className: 'etf-kv' },
                React.createElement('dt', null, '份额快照'), React.createElement('dd', null, coverage?.from ? `${coverage.from} 至 ${coverage.to ?? coverage.from} · ${coverage.rows} 条` : '尚未采集'),
                React.createElement('dt', null, '汇金 2025'), React.createElement('dd', null, boot.body?.data?.huijinProvided ? '已提供' : '未提供（显示 —）'),
                React.createElement('dt', null, '数据源'), React.createElement('dd', null, '腾讯行情 / Sina 量能 · 东财两融'),
                React.createElement('dt', null, '刷新'), React.createElement('dd', null, `${boot.body?.data?.refreshMs ?? 5000} ms 轮询`)))))),
    React.createElement('div', { className: 'etf-foot' },
      '数据来自公开行情，估算不能识别实际交易账户，不构成投资建议。',
      React.createElement('br'),
      '份额与申赎板块将在 T8–T10 接入；当前骨架已覆盖标的池、实时行情与量能。',
    ),
  )
}

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        try {
          ctx.effect(() => ctx.locale.register('etf', 'zh', { view: 'ETF 看板' }))
          ctx.effect(() => ctx.locale.register('etf', 'en', { view: 'ETF dashboard' }))
        } catch {}
        ctx.slots.inject('conversation.view', () => ctx.slots.register({
          name: 'conversation.view',
          id: 'etf-dashboard',
          order: 20,
          label: 'ETF 看板',
        }, EtfDashboard))
      },
    }
  },
})
