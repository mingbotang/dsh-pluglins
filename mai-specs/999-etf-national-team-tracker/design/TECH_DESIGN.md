# 大A宽基ETF国家队动向实时追踪DSH插件 技术方案

> Feature：999 | 有效需求来源：[spec/PRD.md](../spec/PRD.md)（2026-12-13 首版，AC-01～AC-21） | Profile：standard | 模板：`mai-specs/_templates/TECH_DESIGN.tmpl.md` | 代码基线：新建 bundle（当前工作区无插件源码） | 状态：草案（待评审）

[返回需求简报](../BRIEF.md)

## 需求依据与验收

- 产品行为与验收以 PRD 为准，本方案不复制 AC 文本，只建立实现映射。
- 验收分组：概览/刷新/错误隔离（AC-01/02/03/20/21）；份额与申赎（AC-04～AC-13）；盘中量能与监控（AC-14～AC-17）；乖离率与两融（AC-18/19）。
- **T0 已完成（2026-12-13）**：34 只行情、5 日分时、日 K 收盘、沪深京量能、两融均验证可用；份额日度历史仍缺。证据与字段见 [docs/data-spike.md](../docs/data-spike.md)。行情主源改为腾讯，东财备源。
- **数据可行性门槛 G1（已决策）**：不接 Tushare。份额自首次采集日 D0 起每日快照，CSV 可回填 D0 前历史；同花顺金融数据插件已核查，不提供逐只 ETF 每日总份额（见 [data-spike §8](../docs/data-spike.md)）。历史视图按 PRD §7.1 的覆盖区间降级，不再阻塞实现。

## 1. 方案概述

### 1.1 设计目标和设计原则

- **目标**：在 DSH Web 会话内提供「ETF 看板」视图，覆盖 PRD 18 个板块；行情 5 秒刷新、区块级降级、口径与免责声明随图展示。
- **MVP 原则**：
  1. 浏览器只访问同源 `/etf-api/*`，由 Host 代理公开数据源，彻底绕开 CORS，并统一超时、缓存、限速与错误语义。
  2. 数据源用 Provider 接口隔离；每个 Provider 带 `source/asOf/stale`，缺失不补造。
  3. 派生指标（份额聚合、金额估算、成本盈亏、乖离率、量能预测）放在客户端纯函数，Host 只做抓取、解码、归一化，避免服务端状态。
  4. 不引入图表库、构建器、数据库、常驻任务；图表用原生 SVG + 一条 React 组件树实现。
  5. 视觉沿用 DSH 主题变量（`--dsw-alias-*`）承载容器/文字/边框，行情红涨绿跌作为领域色单独定义。
- **不做**：交易下单、账户识别、WebSocket 推送、黄金/两融余额走势等目标站扩展板块、历史数据补造、跨设备同步。

### 1.2 整体架构

```mermaid
flowchart LR
    subgraph Browser["Web 会话"]
        V["conversation.view<br/>ETF 看板 (React)"]
        D["数据 Hook<br/>5s 轮询 + 退避"]
        C["纯函数派生<br/>份额/金额/成本/乖离/量能"]
        V --> D --> C
    end

    subgraph Host["Host 插件 (Cordis)"]
        R["webServer 路由<br/>/etf-api/*"]
        M["TTL 缓存 + in-flight 去重"]
        P["Provider 适配器<br/>行情 / K线 / 份额 / 两融"]
        S[("dataDir<br/>份额快照 + CSV 导入")]
        R --> M --> P
        P --> S
    end

    D -- "同源 fetch" --> R
    P -- "HTTPS (UA/Referer)" --> U["公开数据源<br/>腾讯行情 / fqkline / 东财两融"]
```

- **新增**：一个本地 bundle（Host + Client + patch + locale + icon）。
- **复用**：DSH 的 `webServer` 路由、Client `slots`/`locale`/`theme` 服务、`conversation.view` 插槽；界面基线复用 `mai-specs/_ui/base.css` 的浅色 token 与卡片/表格规范（实现时改用 `--dsw-alias-*`）。
- **不新增**：Service、Session 事件类型、数据库、后台守护进程。

### 1.3 关键决策与 Review 索引

| 决策 | 推荐及理由 | 代价与备选 | 待判断事项/确认状态 | 详情 |
|---|---|---|---|---|
| 数据经 Host 同源代理 | 浏览器直连行情站点无 CORS 头；Host 路由可统一 UA/Referer、超时、缓存与限速（同主机 ≥300ms） | 多一跳本机 HTTP；路由面需做 owner 校验与上游白名单 | 已确认（用户要求优先解决跨域） | §2.3.3 |
| 5 秒轮询，不上 WebSocket | 公开源本身 3–5 秒延迟；PRD 已按 5 秒验收 | 峰值 34 只行情一次批量请求，5s 一请求，负载可接受；推送留待后续 | 已确认 | §2.3.6 |
| 派生放客户端 | 数据量小（34 只 × 250 日 ≈ 8.5k 点），纯函数可单测，Host 无状态 | 首屏需等全部序列；用按需请求 + 懒加载分区缓解 | 草案 | §2.4.6 |
| 份额历史：不接 Tushare，自 D0 每日快照 + CSV 回填 | 免费源只有当前份额（腾讯字段 72）；交易日 18:00 起多次采集、次日开盘前 last-write-wins，CSV 作为显式历史输入；PRD §7.1 已固化降级口径 | D0 前历史不可得；AC-03/05/06/07/08/09/10/11/12/13 改为覆盖区间验收 | **已确认（2026-12-13）** | §2.3.3、§2.4.5 |
| 视图注册到 `conversation.view` | 唯一可承载整页、可被用户切换、继承宿主主题与 locale 的插槽；不改 shell、不做 iframe | 入口位于会话视图切换器，不在侧边栏一级导航 | 草案 | §2.3.5 |
| 图表用原生 SVG，不引 ECharts | 零依赖、单文件 client.js 可直接加载；原型已验证同类图表可行 | 缩放/十字光标需自实现；复杂图表后续再评估构建工具 | 草案 | §2.3.7 |
| 配置走 patch，不导出 Config schema | 避免额外依赖与版本耦合；字段少，手写校验足够 | 插件管理页无表单，需编辑 `cordis.patch.yml` | 草案 | §2.2 |

## 2. 详细设计方案

### 2.1 核心结构设计

#### 2.1.1 数据结构设计

统一单位：金额 **元**（展示亿元 = /1e8）、份额 **份**（展示亿份 = /1e8）、涨跌幅 **百分数**（`0.32` 表示 +0.32%）、日期 `YYYY-MM-DD`。

```js
/** @typedef {{ code: string, name: string, indexName: string, secid: string, indexSecid: string }} PoolItem */
/** @typedef {{ code: string, price: number, pct: number, volume: number, amount: number, asOf: number }} Quote */
/** @typedef {{ time: string, price: number, cumVolume: number, cumAmount: number }} MinutePoint */
/** @typedef {{ code: string, date: string, close: number, amount: number | null, amountEstimated?: boolean }} DailyBar */
/** @typedef {{ code: string, date: string, shares: number, asOf?: string }} SharePoint */
/** @typedef {{ code: string, shares: number | null }} HuijinHolding */
/** @typedef {{ version: 1, collectedFrom: string | null, byDate: Record<string, Record<string, number>> }} ShareStore */
/** @typedef {{ date: string, financing: number, securities: number }} MarginPoint */
/** @typedef {{ ok: true, data: unknown, meta: { source: string, asOf: string, fetchedAt: number, stale: boolean, missing?: string[] } }
 *          | { ok: false, error: { code: string, message: string, retryable: boolean } } } ApiEnvelope */
```

不变量：

- `SharePoint.shares > 0`；同一 `(code,date)` 只保留一条，`date` 必须来自交易日集合。
- `Quote.price` 缺失（停牌/无行情）时整条 `Quote` 不进入 `items`，进入 `meta.missing`；不以 0 代替。
- 所有序列按日期升序；派生函数不得自行插值或前向填充。
- 金额估算只对「有 `close` 且有份额变化」的 `(code,date)` 生效。

#### 2.1.2 数据流设计

```mermaid
sequenceDiagram
    participant C as Client (ETF 看板)
    participant H as Host /etf-api
    participant P as Provider
    participant U as 上游

    C->>H: GET /bootstrap
    H-->>C: pool + capabilities(G1)
    C->>H: GET /quotes?codes=...
    H->>P: fetchQuotes(codes)
    P->>U: qt.gtimg.cn 批量行情
    U-->>P: JSON
    P-->>H: normalized Quotes
    H-->>C: envelope + meta.asOf
    loop 每 5 秒（页面可见）
        C->>H: GET /quotes?codes=...
    end
    C->>H: GET /shares?codes=...&from=...&to=...
    H->>P: readShareStore（CSV 优先 + 快照补缺）
    P-->>H: SharePoint[] + coverage
    H-->>C: envelope（source: csv / snapshot / mixed）
```

失败路径：上游超时/非 200/解析失败 → 有旧缓存则返回 `stale:true`；无缓存返回 502 错误信封；客户端按区块展示错误与「重试」，其余区块不受影响。

#### 2.1.3 接口设计

Host 路由前缀 `/etf-api`（`kind: 'prefix'`），默认 `GET`，仅 `/shares/collect` 为 `POST`。`webServer` 的 HTTP resource 不带 Peer（dsh-host-webserver 契约），因此用 `ctx.connection.admit({ headers: request.headers })` 做 Host/Origin 与浏览器 cookie 校验，仅 owner 可访问；进程内 `readResource` 传入的 owner peer 也可通过。响应统一 `ApiEnvelope`。

| 路径 | 参数 | 数据 | 缓存 TTL |
|---|---|---|---|
| `/etf-api/bootstrap` | 无 | `{ pool, refreshMs, shareCoverage: { from, to, rows }, huijin2025: [{ code, shares }], caps: { csv: boolean, margin: boolean }, serverTime }` | 进程内 1h |
| `/etf-api/quotes` | `codes`（逗号分隔，≤34） | `Quote[]` + `missing` | 2s |
| `/etf-api/intraday` | `codes`、`days`（≤5） | `Record<code, MinutePoint[]>`：`{ time, price, cumVolume, cumAmount }` | 15s |
| `/etf-api/volume` | 无 | `{ asOf, markets: { sh, sz, bj }, todayCum, prevFull, avg5, progress5d, intraday: [{ time, cum, pred }] }` | 15s |
| `/etf-api/kline` | `codes`、`days`（≤300） | `Record<code, DailyBar[]>` | 30min |
| `/etf-api/shares` | `codes`、`from`、`to` | `{ items: SharePoint[], coverage: { from, to, complete, source } }` | 6h |
| `POST /etf-api/shares/collect` | 无 | 手动触发最近交易日采集（cutoff 前覆盖、之后跳过）；返回 `{ date, status, collected }` | 不缓存 |
| `/etf-api/margin` | `days`（≤500） | `MarginPoint[]` | 1h |
| `/etf-api/health` | 无 | `{ providers: [{ name, ok, lastError, asOf }] }` | 不缓存 |

上游映射（已在本机核验或来自公开实测文档，T0 复核）：

| 数据 | 上游 | 关键字段 |
|---|---|---|
| 批量行情 + 当前份额 | `https://qt.gtimg.cn/q=sh510050,sz159915,...`（GBK） | 按 `~` 分割：3 现价、6 成交量(手)、30 时间、32 涨跌幅%、37 成交额(万元)、72 总份额(份) |
| 5 日分时 | `https://web.ifzq.gtimg.cn/appstock/app/day/query?code=sh510300` | 每日 240 行 `HHMM 价格 累计量 累计额` |
| 日 K 收盘 | `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=sh510300,day,,,250,qfq` | `[date, open, close, high, low, volume]`，无成交额 |
| 日 K 成交额（备） | `https://push2his.eastmoney.com/api/qt/stock/kline/get`（同上参数） | 列 0 日期、2 收盘、6 成交额；连续请求易断开 |
| 沪深京量能 | 主源 `https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData?symbol=sh000001&scale=1&ma=no&datalen=1500`；降级腾讯 `https://web.ifzq.gtimg.cn/appstock/app/day/query?code=...` | Sina：日期/分钟/amount(元)，取前 5 个完整交易日；腾讯降级仅 4 日并标 degraded |
| 两融 | `https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPTA_RZRQ_LSHJ` | `DIM_DATE`、`RZYE` 融资余额(元)、`RQYE` 融券余额(元) |
| 份额历史 | 腾讯总份额（字段 72）每日快照 + CSV | 日期、代码、份额；D0 前由 CSV 提供，无免费完整历史 |

错误码：`UPSTREAM_TIMEOUT`、`UPSTREAM_HTTP`、`UPSTREAM_PARSE`、`BAD_REQUEST`、`FORBIDDEN`、`NO_DATA`、`PROVIDER_UNAVAILABLE`。`retryable` 仅对超时、5xx、解析失败为 true。

### 2.2 配置变更

配置写在 bundle 的 `cordis.patch.yml`，Host 用 `resolveConfig` 合并默认值并校验；不导出 `Config` schema，错误配置激活时抛错并在插件行显示失败。

| 配置项 | 用途与来源 | 默认值/缺失行为 | 生效时机 |
|---|---|---|---|
| `refreshMs` | 行情轮询间隔 | `5000`，限制 3000–15000 | Client 读取 bootstrap |
| `quoteCacheMs` | 行情缓存 | `2000` | Host |
| `upstreamTimeoutMs` | 单次上游超时 | `8000` | Host |
| `dataDir` | 份额快照/CSV 目录 | `$DSH_HOME/etf-tracker`，否则 `~/.dsh-etf-tracker` | Host 启动 |
| `shareMode` | `merge`/`snapshot`/`csv` | `merge`（CSV 优先，快照补缺） | Host |
| `collectWindows` | 交易日采集时刻列表（Asia/Shanghai；次日窗口归属上一交易日） | `18:00,21:30,22:30,23:15,00:30,06:30,08:30` | Host 每日检查 |
| `collectCutoff` | 当日份额截止时间（之后不再覆盖） | 次日 `09:15` | 采集后判定 |
| `csvPath` | 可选 CSV 路径 | `dataDir/shares.csv` | 启动与每次请求时读取 |
| `retentionDays` | 快照保留天数 | `1095`（约 3 年） | 采集后清理 |
| `pool` | 34 只标的；缺省用内置 `server/pool.js` | 内置池 | 激活时 |
| `maxCodesPerRequest` | 批量上限 | `34` | Host 校验 |

### 2.3 分模块详细设计

#### 2.3.1 Host 入口与生命周期

文件：`index.js`、`server/runtime.js`。

- `export const inject = ['webServer']`；`apply(ctx, config)` 内创建 runtime，注册前缀路由，`ctx.effect` 持有 disposer。
- 每日采集定时器在 `apply` 内创建、`ctx.effect` 清理；不写 Session；不依赖 profile 目录。
- 启动时若最近已收盘交易日尚未 finalized，按当前值 upsert；次日开盘前窗口归属上一交易日；已 finalized 的日期跳过（历史漏采仍无法回补）。
- 插件卸载：路由 disposer + 清空 cache + abort 在途请求 + 清理定时器。

#### 2.3.2 标的池

文件：`server/pool.js`。内置 PRD 附录 A 的 34 条：`{ code, name, indexName, secid, indexSecid }`。

- `secid` 规则：沪市 ETF（`51/56/58` 开头）→ `1.<code>`；深市（`15/16` 开头）→ `0.<code>`。
- 指数 secid：上证50 `1.000016`、科创50 `1.000688`、创业板指 `0.399006`、沪深300 `1.000300`、中证500 `1.000905`、中证A500 `1.000510`、中证1000 `1.000852`、上证180 `1.000010`、深证100 `0.399330`、中证800 `1.000906`；上证180金融、MSCI中国A50 待 T0 核对。
- 名称以腾讯行情返回名为准，与配置不一致时以行情名为展示名并记录提示。
- 汇金 2025 静态数据：`server/data/huijin-2025.json`，形如 `{ reportPeriod: '2025', source: '2025 年报', items: [{ code, shares: number | null }] }`；缺失值保持 `null`，前端显示「—」并标注，不推算、不补造。

#### 2.3.3 路由、缓存与上游适配

文件：`server/routes.js`、`server/cache.js`、`server/providers/*.js`。

- 路由默认只接受 `GET`，仅 `/shares/collect` 接受 `POST`；`codes` 必须全部属于 pool；非法 code → 400（不把任意字符串拼进上游 URL）。
- 缓存键 = 规范化路径 + 排序后的 codes + 参数；`in-flight` Map 去重同一键的并发请求。
- 上游请求统一：浏览器 UA、按主机配置 Referer、8s 超时、同主机串行最小间隔 300ms、失败重试 1 次。
- 腾讯行情返回 GBK：`getText(url, { encoding: 'gb18030' })`；解码失败 → `PROVIDER_UNAVAILABLE`。
- 快照存储：`dataDir/shares.jsonl`，每日一行 `{date, code, shares, asOf}`（`asOf` 为采集窗口时间）；同日重复采集在 cutoff 前覆盖，幂等；`collectedFrom` 取最早快照日期。
- CSV：`dataDir/shares.csv`（`date,code,shares`），启动与请求时读取；与快照同日冲突时 **CSV 优先**，CSV 未覆盖日期用快照补齐。
- 每日采集：交易日按 `collectWindows` 多窗口（18:00/21:30/22:30/23:15 + 次日 00:30/06:30/08:30）从一次批量行情中取 `p[72]` 总份额；收益日归属最近已收盘交易日；同一日期在 `collectCutoff` 前 **last-write-wins**，截止后 finalized 不再覆盖；非交易日跳过；写临时文件后原子替换，失败不落半份数据。
- 覆盖计算：`coverage.from/to` 取合并后最早/最晚日期；`complete` 仅当该日 34/34 都有份额；漏采日期保留为空，不插值。
- 采集时点依据：目标页结构快照记录 18:00、21:30、22:30、23:15 与次日 00:30/06:30/08:30/13:30；2026-12-14 19:43 实测 159915 的 `p[72]` 已由 12-11 的 59,680,454,936 变为 62,027,454,936，说明晚间可取到更新值；15:40 是否已更新仍待 T5b 首周日志验证。
- CSV 变更失效：CSV 文件 mtime 变化时清空 bootstrap 与 shares 缓存；避免导入后仍显示旧覆盖。
- 逐日覆盖：客户端从 `items` 计算逐日覆盖只数；`coverage.complete` 只表示最新日 34/34。
- 20 日均额：优先东财日 K 成交额；东财失败时用腾讯成交量 × 收盘价估算并标 `amountEstimated: true`；仍不可用令 `amount: null`，界面显示「数据不足」，不显示 0、不参与排序。

#### 2.3.4 派生与口径

文件：`client/derive.js`（逻辑在 client.js 内，单测时可拆出纯函数并复制到 test）。核心函数签名：

```js
aggregateShares(seriesByCode, codes, range) → { labels, totals, changes }
latestCompleteDay(seriesByCode, codes) → string | null
estimateNetFlow(changesByCode, closesByCode) → { buy, sell, net, coverage }
costBasis(rounds) → { shares, cost, marketValue, pnl, realized }
bias60(closes) → number | null
forecastVolume(cumToday, progress5d) → number | null
```

不变量与边界：

- `latestCompleteDay` 只认「池内全部有数据」的日期；没有则返回 `null`，UI 回退上一可用日并标注。
- `estimateNetFlow` 只累加有价格的变化；`coverage` 记录参与只数。
- `costBasis` 的卖出优先核销本轮新增；卖出超过本轮新增部分不计入本轮已实现盈亏。
- `bias60` 少于 60 个交易日返回 `null`。
- 所有函数对 `null`/缺失日期返回 `null`，不抛错。

#### 2.3.5 Client 注册与视图

文件：`client.js`。

- `window.__ModuleLoader__.load({ id, factory(require) { ... } })`；`inject: ['slots','locale']`。
- 注册 `conversation.view`：`id: 'etf-dashboard'`、`order: 20`、`label: () => t('view')`。
- 组件树：`Dashboard`（范围/轮询/错误边界）→ 18 个 Section 组件；共享 `Card`、`DataTable`、`Chart`、`Seg`、`State`。
- 所有可见文案走 `ctx.locale`（`zh`/`en` 字典内联或 `locale/*.json` 导出）；数字格式统一 `Intl.NumberFormat('zh-CN')`。
- 组件不写 `document.body`，样式用 `<style>` 随组件渲染；CSS 变量优先 `--dsw-alias-*`，领域色 `--etf-up/--etf-down`。

#### 2.3.6 轮询与降级

- `usePolling`：首帧立即请求；`setInterval(refreshMs)`；`document.visibilityState !== 'visible'` 时暂停；恢复时立即请求一次。
- 失败退避：5s → 10s → 30s，成功恢复 5s；连续失败仅影响该区块。
- 单区块错误不替换整页；错误卡片含「重试」，重试期间按钮禁用。
- 份额/两融按需加载（区间切换或首次进入该区块），不参与 5s 轮询。

#### 2.3.7 图表与交互

- `Chart` 用 `viewBox` 自适应，内置 `line/bar/combo/donut/hbar/heatmap/sparkline` 六种；轴刻度、网格、图例、`<title>` 悬停。
- 缩放：`useZoomWindow` 在折线图上支持滚轮缩放与拖拽平移，最小窗口 20 点；区间按钮重置窗口。
- 移动端：375px 下表格横向滚动，图表不溢出，导航折叠为下拉。

### 2.4 供评审的代码设计（for review check）

以下为设计示意，不是已实现代码；文件路径为拟新增，验证状态均为「未运行」。

#### 2.4.1 Host 入口（`index.js`）

```js
import { createRuntime, resolveConfig } from './server/runtime.js'

export const inject = ['webServer', 'connection']

export function apply(ctx, config) {
  const runtime = createRuntime(resolveConfig(config), {
    admit: (request) => ctx.connection.admit({ headers: request.headers }),
  })
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/etf-api',
    resource: (request, peer) => runtime.handle(request, peer),
  }))
  ctx.effect(() => () => runtime.dispose())
}
```

#### 2.4.2 配置校验（`server/runtime.js`）

```js
export function resolveConfig(raw = {}) {
  const cfg = {
    refreshMs: 5000,
    quoteCacheMs: 2000,
    upstreamTimeoutMs: 8000,
    shareMode: 'merge',
    collectWindows: ['18:00', '21:30', '22:30', '23:15', '00:30', '06:30', '08:30'],
    collectCutoff: '09:15',
    maxCodesPerRequest: 34,
    dataDir: process.env.DSH_HOME
      ? path.join(process.env.DSH_HOME, 'etf-tracker')
      : path.join(os.homedir(), '.dsh-etf-tracker'),
    ...raw,
  }
  if (!Number.isInteger(cfg.refreshMs) || cfg.refreshMs < 3000 || cfg.refreshMs > 15000) {
    throw new Error('etf-tracker: refreshMs must be an integer in [3000, 15000]')
  }
  if (!['merge', 'snapshot', 'csv'].includes(cfg.shareMode)) {
    throw new Error('etf-tracker: unknown shareMode')
  }
  return cfg
}
```

#### 2.4.3 路由与错误信封（`server/routes.js`）

```js
async function handle(request, peer) {
  let admission = peer?.principal?.kind === 'owner' ? 'owner' : null
  if (admission === null && options.admit) {
    const result = options.admit(request)
    if ('rejection' in result) admission = result.rejection
    else admission = result.peer?.principal?.kind === 'owner' ? 'owner' : 403
  }
  if (admission !== 'owner') return json(admission === 401 ? 401 : 403, error(admission === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN', '仅本机已认证页面可用', false))
  const url = new URL(request.url)
  if (request.method !== 'GET') return json(405, error('BAD_REQUEST', '仅支持 GET', false))
  const route = ROUTES[url.pathname.slice('/etf-api'.length)] // '/quotes' | '/kline' | ...
  if (!route) return json(404, error('BAD_REQUEST', '未知接口', false))
  const parsed = route.parse(url.searchParams, config)
  if (!parsed.ok) return json(400, parsed.error)
  const key = route.cacheKey(parsed.value)
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < route.ttl) return json(200, ok(cached.data, { ...cached.meta, stale: false }))
  try {
    const data = await dedupe(key, () => route.run(parsed.value))
    const meta = { source: data.source, asOf: data.asOf, fetchedAt: Date.now(), stale: false }
    cache.set(key, { data, meta, at: Date.now() })
    return json(200, ok(data, meta))
  } catch (e) {
    if (cached) return json(200, ok(cached.data, { ...cached.meta, stale: true }))
    return json(502, error(e.code ?? 'UPSTREAM_HTTP', e.message, e.retryable ?? true))
  }
}
```

审查问题：`cache.set` 只存归一化数据还是含 source；`dedupe` 的 reject 是否清理 map；`asOf` 来自数据本身而非抓取时刻。

#### 2.4.4 行情归一化（`server/providers/quotes.js`，腾讯主源）

```js
const QUOTE_URL = 'https://qt.gtimg.cn/q='

export async function fetchQuotes(codes, cfg) {
  const qcodes = codes.map(c => (/^(51|56|58)/.test(c) ? 'sh' : 'sz') + c).join(',')
  const text = await getText(QUOTE_URL + qcodes, { encoding: 'gb18030' }, cfg) // GBK
  const items = [], missing = []
  for (const line of text.split(';')) {
    const m = line.match(/="([^"]+)"/); if (!m) continue
    const p = m[1].split('~')
    if (p.length < 76) continue
    const code = p[2]
    const price = Number(p[3])
    if (!Number.isFinite(price) || price <= 0) { missing.push(code); continue }
    items.push({
      code,
      price,
      pct: Number(p[32]) || 0,        // %
      volume: Number(p[6]) || 0,      // 手
      amount: Number(p[37]) * 1e4,    // 万元 → 元
      shares: Number(p[72]) || null,  // 当前总份额（份）
      asOf: parseTencentTime(p[30]),  // YYYYMMDDHHmmss
    })
  }
  return { items, missing, source: 'tencent-quote', asOf: new Date().toISOString() }
}
```

备源 `push2.eastmoney.com` 的字段为 `f2/f3/f5/f6/f12/f124`，仅在主源失败时启用；连续请求会被断开，必须走缓存与退避。

#### 2.4.5 份额 Provider 契约（`server/providers/shares.js`）

```js
/**
 * 份额读取：CSV 优先、快照补缺；不接 Tushare。
 * @returns {Promise<{ items: SharePoint[], coverage: { from: string|null, to: string|null, complete: boolean, source: 'csv'|'snapshot'|'mixed' } }>}
 */
export async function fetchShareHistory({ codes, from, to, cfg }) {
  const csv = await readCsv(cfg.dataDir, codes, from, to)       // Map<date, Map<code, shares>>
  const snap = await readSnapshots(cfg.dataDir, codes, from, to) // Map<date, Map<code, shares>>
  const merged = mergeShares(csv, snap)                          // 同日 CSV 覆盖快照
  const rows = [...merged].flatMap(([date, m]) => [...m].map(([code, shares]) => ({ code, date, shares })))
  const dates = [...new Set(rows.map(r => r.date))].sort()
  return {
    items: rows,
    coverage: {
      from: dates[0] ?? null,
      to: dates.at(-1) ?? null,
      complete: codes.every(c => merged.get(dates.at(-1))?.has(c)),
      source: csv.size ? 'mixed' : 'snapshot',
    },
  }
}

export async function collectDailyShares({ cfg, quotes, now = new Date() }) {
  const date = latestCompletedTradeDate(now, cfg)                 // 18:00 后取当日；次日开盘前取上一交易日
  if (await isFinalized(cfg.dataDir, date, now, cfg)) {
    return { date, status: 'finalized', collected: 0 }
  }
  const rows = quotes.items
    .filter(q => Number.isFinite(q.shares) && q.shares > 0)
    .map(q => ({ date, code: q.code, shares: q.shares, asOf: now.toISOString() }))
  await upsertSnapshotAtomic(cfg.dataDir, date, rows)             // cutoff 前覆盖，先写 .tmp 再 rename
  return { date, status: 'updated', collected: rows.length }
}
```

审查问题：CSV 同一 `(date,code)` 多行时**报错并给出行号**（不做静默 last-wins）；`coverage.complete` 只对最新日判定，逐日覆盖由客户端从 `items` 计算；`collectDailyShares` 失败时不得留下半份日期；`isFinalized` 以 `collectCutoff` 为准，跨日窗口必须归属上一交易日。

#### 2.4.6 份额聚合与成本（`client/derive.js`）

```js
export function aggregateShares(seriesByCode, codes, from, to) {
  const byDate = new Map()
  for (const code of codes) {
    const rows = (seriesByCode[code] ?? []).filter(r => r.date >= from && r.date <= to)
    for (let i = 1; i < rows.length; i++) {
      const delta = rows[i].shares - rows[i - 1].shares
      const cur = byDate.get(rows[i].date) ?? { delta: 0, covered: 0 }
      byDate.set(rows[i].date, { delta: cur.delta + delta, covered: cur.covered + 1 })
    }
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, delta: v.delta, covered: v.covered }))
}

export function costBasis(rounds) {
  let held = 0, cost = 0, realized = 0
  for (const r of rounds) {           // r: { direction: 'buy'|'sell', shares, price }
    if (r.direction === 'buy') { held += r.shares; cost += r.shares * r.price; continue }
    const used = Math.min(held, r.shares)      // 只核销本轮新增
    const avg = held > 0 ? cost / held : 0
    realized += used * (r.price - avg)
    cost -= used * avg
    held -= used
  }
  return { shares: held, cost, marketValue: held * lastPrice, pnl: held * lastPrice - cost, realized }
}
```

审查问题：`aggregateShares` 首日是否需要用前一日收盘份额（否则首日变化被丢弃）；`costBasis` 的 `lastPrice` 作为参数传入，避免隐式全局；浮点误差是否在展示层统一四舍五入。

#### 2.4.7 Client 注册（`client.js`）

```js
window.__ModuleLoader__.load({
  id: '@local/etf-tracker',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const DICT = { zh: { view: 'ETF 看板', title: '汪汪队 ETF 跟踪器' }, en: { view: 'ETF dashboard', title: 'ETF tracker' } }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        for (const [locale, dict] of Object.entries(DICT)) {
          ctx.effect(() => ctx.locale.register('etf', locale, dict))
        }
        const t = ctx.locale.bind('etf')
        ctx.slots.inject('conversation.view', () => ctx.slots.register({
          name: 'conversation.view',
          id: 'etf-dashboard',
          order: 20,
          label: () => t('view'),
        }, () => h(Dashboard, { t })))
      },
    }
  },
})
```

审查问题：`ctx.locale.bind` 是否随 locale 变化返回新函数（需要它作为 thunk 每帧生效）；`ctx.slots.inject` 的回调是否必须返回 disposer 数组；`Dashboard` 是否要接收 `sessionId`（当前全局数据不需要）。

入口已核对（2026-12-14）：已安装的 `@deepseek-ai/dsh-client-ui-conversation`（0.2.2-rc.5）`src/client/contract/views.ts` 明确「One conversation view tab, projected from a 'conversation.view' slot entry's registration options (label falls back to the entry id)」，`src/client/apply.ts` 的 `viewTabs()` 遍历 `slots.entries('conversation.view')` 生成 tab 并使用注册的 `label`。因此注册 `id: 'etf-dashboard'` + `label` 即出现可见 tab，无需额外 header action；R-06 关闭，若实现时 tab 未出现再按 fallback 加 header action。

#### 2.4.8 行情轮询 Hook（`client.js`）

```js
function useQuotes(codes) {
  const [state, setState] = React.useState({ status: 'loading', items: [], asOf: null, error: null })
  React.useEffect(() => {
    let stopped = false, timer = null, fail = 0
    const tick = async () => {
      if (document.visibilityState !== 'visible') return schedule()
      try {
        const res = await fetch(`/etf-api/quotes?codes=${codes.join(',')}`, { cache: 'no-store' })
        const body = await res.json()
        if (!body.ok) throw Object.assign(new Error(body.error.message), body.error)
        if (!stopped) { setState({ status: 'ready', items: body.data.items, asOf: body.meta.asOf, error: null }); fail = 0 }
      } catch (e) {
        fail += 1
        if (!stopped) setState(s => ({ ...s, status: s.items.length ? 'stale' : 'error', error: e }))
      } finally { schedule() }
    }
    const schedule = () => {
      if (stopped) return
      timer = setTimeout(tick, Math.min(30000, 5000 * 2 ** Math.min(fail, 3)))
    }
    document.addEventListener('visibilitychange', tick, { passive: true })
    tick()
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', tick) }
  }, [codes.join(',')])
  return state
}
```

审查问题：`visibilitychange` 与 `tick` 的重复调度；`codes` 数组引用导致 effect 重跑；`stale` 状态下是否继续按原间隔轮询。

#### 2.4.9 图表组件（`client.js`）

```js
function LineChart({ labels, series, height = 220, format = v => v.toFixed(2) }) {
  const w = 820, h = height, pad = { l: 46, r: 16, t: 12, b: 26 }
  const all = series.flatMap(s => s.values)
  const min = Math.min(...all), max = Math.max(...all)
  const x = i => pad.l + (i + 0.5) * (w - pad.l - pad.r) / labels.length
  const y = v => h - pad.b - (v - min) / (max - min || 1) * (h - pad.t - pad.b)
  return h('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img' },
    series.map(s => h('polyline', {
      key: s.name, fill: 'none', stroke: s.color, strokeWidth: 1.8,
      points: s.values.map((v, i) => `${x(i)},${y(v)}`).join(' '),
    })))
}
```

审查问题：空数组/单点时的 `min/max`；`labels` 与 `values` 长度不一致；tooltip 用 `<title>` 还是自绘。

## 3. 风险评估

| 风险与触发条件 | 影响 | 缓解措施 | 验证方式 |
|---|---|---|---|
| 不接 Tushare：D0 前份额历史不可得 | 年度对比、回升、成本盈亏等无法按原区间验收 | PRD §7.1 已固化：D0 起快照 + CSV；页面标注覆盖区间；AC 改为覆盖区间验收 | 已确认（2026-12-13） |
| 份额采集窗口未实测（15:40 是否已更新） | 单窗口可能锁到未结算份额 | 已改为 18:00 起多窗口 + cutoff 前 last-write-wins + 次日归属；T5b 首周记录各窗口 `p[72]` 与最终值 | T5b 日志 + 抽样对比 |
| 每日快照漏采（Host 未运行/失败） | 份额缺口，且腾讯只给当前值，无法回补 | 18:00 起多窗口 + 次日开盘前 cutoff + last-write-wins + 启动补采 + 失败告警 | 模拟停机/失败重试 |
| CSV 格式错误或同日重复 | 覆盖区间错乱或静默覆盖 | 导入前校验列/日期/代码；同日重复报错并提示；保留原文件 | 单测：坏行、重复、乱序 |
| 汇金 2025 静态数据未提供/缺只 | 汇金持仓列无法显示 | 允许 `shares: null`，前端显示「—」并标注；任务 T4c 明确数据落点 | 34 条对账；缺失态走查 |
| 20 日均额无源（东财断开） | 倍量 / 较 20 日均不可用 | 腾讯成交量 × 收盘价估算并标 `amountEstimated`；仍不可用显示「数据不足」，不显示 0 | 模拟断连与估算核对 |
| 上游限流/反爬（同主机高频） | 行情 5s 轮询偶发失败 | 2s 缓存、in-flight 去重、同主机 300ms 串行、退避、stale 返回 | 连续轮询 10 分钟观察失败率 |
| 腾讯总份额口径与「场内份额」不完全一致 | 金额估算与份额变化偏差 | T0 对比交易所披露/基金季报，差异写入口径说明 | 抽样 5 只核对 |
| 东财 `push2/push2his` 连续请求被断开 | 行情/日 K 成交额备源不可用 | 腾讯为主源；东财仅按需、缓存 30min、失败退避 | T0 已复现断开 |
| 腾讯行情 GBK 解码失败 | 行情不可用 | 固定 `gb18030` 解码；失败重试 1 次后报 PROVIDER_UNAVAILABLE | 单测与真机 |
| 量能指数口径 | 量能预测偏差 | T0 已核对：沪 8518.78 / 深 8623.35 / 京 106.26，与需求一致 | T0 已核验 |
| client.js 单文件过大 | 首屏变慢、维护困难 | 分区懒加载数据、代码分节；超过约 3k 行再引入构建拆包 | 性能面板 |
| 视图 tab 被隐藏（label/order 配置） | 用户找不到看板 | 已核对 `conversation.view` 自动生成 tab；label 明确「ETF 看板」、order 20；真机仍确认 | 源码核对 + 真机走查 |
| 安装后需重启才生效（客户端 JS 变更） | 更新不即时 | 首版安装后重启/开新会话；文档说明 | 插件行状态与页面验证 |
| 两融报表名失效 | AC-19 无法验收 | 使用已验证的 `RPTA_RZRQ_LSHJ`，旧 reportName 禁用 | T0 已核验 4056 条 |

## 4. 兼容性考量

| 端与版本/协议组合 | 是否兼容及依据 | breaking change / 旧端行为 | 是否需配套发版与上线顺序 |
|---|---|---|---|
| DSH 0.2.2-rc.5（当前安装，`dsh-session-title/package.json` 实测） | 使用稳定的 `webServer.register`、`slots`、`locale`、`conversation.view` 契约 | 无旧端；插件为本地新增 | 首装后开新会话 |
| Chrome/Edge/Safari 最近两个大版本 | `fetch`、`AbortController`、SVG、CSS 变量 | 不支持 IE | 无需 |

## 5. 任务分解

| 任务 | 关联模块/决策 | 变更文件（新增/修改/删除） | 前置依赖 | 交付物与验收条件 |
|---|---|---|---|---|
| T0 数据源可行性验证（G1） | 份额/两融/量能 | `docs/data-spike.md`（已新增） | 无 | ✅ 已完成：行情/分时/量能/两融可用；份额历史确认缺失 |
| T1 bundle 骨架与元数据 | Host/Client 入口 | `package.json`、`cordis.patch.yml`、`index.js`、`locale/zh.json`、`locale/en.json`、`icon.svg`、`docs/DETAIL.md` | T0 可并行 | 安装后插件行可见，激活不报错 |
| T2 Host 路由 + 缓存 + 错误信封 | §2.3.3 | `server/routes.js`、`server/cache.js`、`server/runtime.js` | T1 | `/etf-api/health` 200；非法 code 400；上游失败 502/stale |
| T3 行情 Provider（腾讯主 + 东财备） | §2.4.4 | `server/providers/quotes.js` | T2 | 34 只返回完整，字段与样例一致；单测覆盖缺字段 |
| T4 K 线/指数 Provider | §2.3.3 | `server/providers/kline.js` | T2 | 250 日序列对齐交易日；指数 secid 正确 |
| T4b 量能接口 | §2.1.3 | `server/providers/volume.js`、`server/routes.js` | T2 | `/etf-api/volume` 返回三指数分时/分市场/进度；与 T0 数值一致 |
| T4c 汇金 2025 静态数据 | §2.3.2 | `server/data/huijin-2025.json`、`server/holdings.js` | T1 | 34 条、缺失为 null；bootstrap 下发；页面缺失显示「—」 |
| T4d 20 日均额兜底 | §2.3.3 | `server/providers/kline.js` | T4 | 东财失败时腾讯成交量 × 收盘价估算并标 `amountEstimated`；仍失败返回 null |
| T5a 份额存储与合并读取 | §2.4.5 | `server/providers/shares.js`、`server/store.js` | T0、T2 | CSV 优先、快照补缺；coverage 正确；CSV 重复/坏行报错 |
| T5b 每日采集定时器 | §2.3.3 | `server/collector.js` | T3、T5a | 18:00/21:30/22:30/23:15 + 次日 00:30/06:30/08:30 采集；cutoff 前 last-write-wins；归属上一交易日；启动补采；失败不落半份数据 |
| T5c CSV 导入校验与说明 | §2.3.3 | `server/store.js`、`docs/DETAIL.md` | T5a | 列 `date,code,shares`；坏行/重复/乱序有明确错误；文档给出示例 |
| T6 两融 Provider | §2.3.3 | `server/providers/margin.js` | T0 | 变化率与公布值一致；无源时明确不可用 |
| T7 Client 外壳与注册 | §2.4.7 | `client.js` | T1 | 会话视图 tab 出现「ETF 看板」，切换可渲染（入口已由源码核对） |
| T8 图表与表格基础组件 | §2.3.7 | `client.js` | T7 | 折线/柱/圆环/热力/迷你图与表格可复用，375px 不溢出 |
| T9 板块 A（概览/份额/申赎/年度/加仓） | FR-01～FR-07 | `client.js` | T3、T4、T4d、T5a～T5c、T8 | 对应 AC 通过；按 PRD §7.1 显示覆盖区间与降级态 |
| T10 板块 B（走势/回升/成本/资金/量能/实时/重点 ETF/主动/乖离/两融） | FR-08～FR-19 | `client.js` | T3、T4、T4b、T4c、T4d、T5a、T5b、T8 | 对应 AC 通过；按 PRD §7.1 显示覆盖区间与降级态 |
| T11 状态、文案与可访问性 | AC-20/21 | `client.js`、`locale/*.json` | T9、T10 | 加载/空/错误/休市/禁用态完整；对比度与键盘走查 |
| T12 测试与安装验证 | 全部 | `test/derive.test.mjs`、`test/routes.test.mjs`、`test/store.test.mjs`、`test/collector.test.mjs` | T9～T11 | 纯函数/存储/采集窗口单测通过；安装后真机走查 AC 清单 |
