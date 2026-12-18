# 代码评审：999 ETF 跟踪器（当前切片 T1–T5b / T4b–T4d / T7）

> 评审日期：2026-12-14（2026-12-15 修复复核，2026-12-17 补充修复） | 基线：工作区 `etf-tracker/`（无 Git 仓库，按当前文件审查） | 需求：[PRD](../spec/PRD.md)（AC-01～AC-21、§7.1） | 设计：[TECH_DESIGN.md](../design/TECH_DESIGN.md) | 评审：[design_review.md](design_review.md) | 测试计划：[TEST_PLAN.md](../test/TEST_PLAN.md) | 结论：**当前切片通过（有条件：重启 DSH 后在已认证页面验证；整 Feature 仍待 T8–T11）**

## 1. 范围与结论

- 本次审查范围：插件骨架、Host `/etf-api/*`、腾讯/东财 Provider、份额 store/collector、客户端概览/量能/数据状态与 `etf-dashboard` 注册。
- 不在本次代码范围内：T8–T11 的 18 个业务板块（份额图、申赎、年度/回升/成本/资金动向、实时监控、重点 ETF、主动买卖、乖离、两融及完整状态）。因此**整 Feature 不能按 PRD AC-03～AC-13、AC-15～AC-19、AC-21 验收**；这是计划中的剩余工作，不是本次新引入的缺陷。
- 当前切片主干可保留：同源代理、TTL 缓存/去重、腾讯行情与量能、store 合并、slot 注册、owner 校验均按设计落地。但存在 4 个需要修复的 P1：bootstrap 缓存不随 CSV 变化失效、交易日判定失败被负缓存、量能“近 5 日”口径只取 4 日、错误重试为整页刷新。

## 2. 验证证据

已执行：
- 全部 `.js` `node --check` 通过（client.js 修正后）。
- `node etf-tracker/test/core.test.mjs`：4/4 通过（CSV 覆盖快照、重复行、交易日期窗口、cutoff）。
- 进程内路由：`/bootstrap` 200、`/shares` 200、`/health` 200、非 owner 403。
- 实时 Provider：`/quotes`、`/kline`、`/intraday`、`/volume`、`/margin` 均 200；安装后单日 34/34 快照写入 `~/.dsh-etf-tracker/shares.jsonl`（2026-12-14，20:22 补采）。
- 插件安装：`application: applied`；Client Slots `conversation.view` 出现 `etf-dashboard`（order 20，active）。
- 复现：空数据目录调用 `/etf-api/bootstrap` 得 `rows:0`；随后写入 `shares.csv`，60 秒内再次调用仍得 `rows:0`（见 P1-01）。

未执行/受阻：
- GUI 实际渲染未验证：`http://127.0.0.1:58987/` 需要 `dsh web` 打印的认证 URL；只验证了 slot 注册与 Host 路由。
- 无真实浏览器执行 TC-01～TC-07；T5b 首周窗口日志未积累。
- T8–T11 无代码，对应业务验收不可执行。

## 3. 关键发现

### P1-01：bootstrap 的 shareCoverage 缓存不随 CSV 变化失效

- 位置：`etf-tracker/server/runtime.js:128`（`withCache('bootstrap', 60_000, ...)` 使用固定 key）。
- 触发：运行中修改 `dataDir/shares.csv` 后刷新页面，60 秒内请求 `/bootstrap`。
- 影响：客户端概览条/数据状态仍显示「待积累」或旧覆盖区间；`/shares` 已按 mtime 更新但页面仍读 bootstrap 的旧值，TC-05 的「导入后立即生效」不满足。
- 证据：已复现（空库 → 写 CSV → `/bootstrap` 仍 `rows:0`）。
- 最小修复：bootstrap 缓存 key 纳入 `shares.csv`/`shares.jsonl` 的 mtime（复用 `/shares` 的做法），或 CSV 变化时清 bootstrap 缓存；补一个运行中导入 CSV 的测试。
- 阻断：是（当前切片验收条件 R-09/TC-05）。

### P1-02：isTradingDay 的失败被负缓存，可能整日漏采

- 位置：`etf-tracker/server/collector.js:67-78`（`tradingDayCache.set(date, false)` 在 catch 中执行；`collector.js:90-91` 后续窗口直接读缓存）。
- 触发：18:00/启动补采第一次 `isTradingDay` 请求 K 线超时、网络抖动或上游瞬时失败。
- 影响：同日后续 21:30/22:30/23:15 及次日补采全部被判定为「非交易日」而跳过；腾讯只提供当前总份额，漏采后无法回补，整日份额永久缺失。
- 证据：静态路径确认；未在真实网络故障下复现。
- 最小修复：失败不写入缓存（仅缓存成功判定的 true/false），或为失败记录 short TTL 并重试；采集日志记录失败原因与下次重试；补「首窗口失败、次窗口成功」单测。
- 阻断：是（数据缺失不可回补）。

### P1-03：量能预测取 4 个历史交易日，PRD 要求近 5 个交易日

- 位置：`etf-tracker/server/providers/volume.js:39`（`days.slice(0, -1).slice(-4)`）；`volume.js:76` 的 `avg5` 还包含今日。
- 触发：盘中查看预测量能/较近 5 日均量。
- 影响：预测量能与 PRD BR-08/FR-13 口径不一致；AC-14/TC-06 无法按 PRD 判定。腾讯 `day/query` 只返回当日+前 4 日，代码无法在当前数据源下取得 5 个完整历史日。
- 证据：代码行 + 测试计划第 6 条已记录该歧义；未做数值对照。
- 最小修复（需先确认口径）：若「近 5 日」= 前 5 个完整交易日，改用能取 6 日的数据源或换用东财/指数 K 线数据；若采用前 4 日+今日的口径，需同步修改 PRD BR-08 与 AC-14，并在页面标注。
- 阻断：是（验收口径未定）。

### P1-04：错误重试为整页刷新，不满足 AC-20

- 位置：`etf-tracker/client.js:204`（`onClick: () => window.location.reload()`）；`client.js:66-104` 的 `useJson` 没有对外 retry 方法。
- 触发：行情接口失败且无数据（或网络恢复后重试）。
- 影响：重试会重新加载整个会话页面，非「只重发失败请求」；按钮没有 pending 禁用；bootstrap 失败后也不会自动重试（`interval:0`）。AC-20/TC-07/TC-15 不满足。
- 证据：静态代码；GUI 未执行，但行为明确。
- 最小修复：`useJson` 暴露 `refresh()`；错误块调用它并在 pending 时禁用按钮；bootstrap 失败提供重试；各区块独立错误态，保留其他已加载区块。
- 阻断：是（当前切片 AC-20 用户可见行为）。

### P2-01：collectCutoff 配置未生效

- 位置：`etf-tracker/server/collector.js:62` 的 `isFinalized(date, now)` 固定按次日 09:15，未读取 `config.collectCutoff`；`runtime.js:29` 虽有配置。
- 影响：用户修改 cutoff 无效；契约与实现不一致。最小修复：把 config 传入 `isFinalized` 并按配置计算。

### P2-02：插件卸载未中止在途请求

- 位置：`etf-tracker/server/runtime.js:214-219` 只清定时器和 cache，没有 abort 在途 fetch（`http.js` 使用独立超时）。
- 影响：卸载/重载窗口内可能还有请求完成并写回已销毁状态；当前低概率。最小修复：为运行时维护 AbortController，dispose 时 abort，并在 fetch 中传入 signal。

### P2-03：份额 upsert 存在读-改-写竞争

- 位置：`etf-tracker/server/store.js:91-101`（读 `shares.jsonl` → 修改 → 原子写回），定时采集与 `POST /shares/collect` 可并发。
- 影响：两个采集同时写不同日期时，后写者可覆盖前者新增行，造成丢日期；当前窗口较少，但手动触发与定时重合可能发生。最小修复：模块级 promise 队列或文件锁串行化 upsert。

### P2-04：客户端恢复可见时可能重复请求

- 位置：`etf-tracker/client.js:66-104` 的 `useJson`；`visibilitychange` 直接调用 `tick`，没有取消已排定的 timer，也没有 in-flight 标志。
- 影响：切回前台瞬间可能同时发出两个 `/quotes` 请求，浪费上游配额；不改变数据正确性。最小修复：tick 前 clearTimeout 并加 in-flight 守卫。

## 4. 待验证事项

- P1-01 修复后，在运行中替换 CSV 并刷新，确认 bootstrap 与 `/shares` 覆盖一致（TC-05）。
- P1-02 修复后，模拟首窗口 `isTradingDay` 失败、次窗口恢复，确认 34 只仍能落盘且不写非交易日（TC-12）。
- P1-03 需产品确认真实口径（前 5 个完整交易日 vs 当日+前 4 日），再改实现或 PRD/AC。
- P1-04 修复后，用浏览器拦截 `/quotes` 失败，确认只重发失败请求、按钮禁用、其他区块保留（TC-07/TC-15）。
- GUI 渲染仍需认证 URL 后执行 TC-01/TC-02；当前仅 slot 与接口证据。
- 已有测试未覆盖：bootstrap CSV 缓存失效、交易日失败重试、采集并发、客户端重试/可见性；应补入 `test/` 后复评。

## 5. 结论与下一步

**当前切片：修改后重新审查。** 修复 P1-01～P1-04 并补对应测试后，可对当前切片给出通过；P2-01～P2-04 可随修复批次处理或在实施记录中明确接受。**整 Feature 仍未完成**：T8–T11 的 18 个板块尚未实现，不能按 PRD AC-03～AC-13、AC-15～AC-19、AC-21 验收。

建议下一步：`my-implement-code` 修复 P1-01～P1-04（并处理 P2-01/02 的低成本项），补测试后重新执行 `my-review-code`；同时取得认证 URL 执行测试计划 P0 的 TC-01～TC-07。

## 6. 修复复核（2026-12-15）

| 发现 | 修复 | 复核证据 | 状态 |
|---|---|---|---|
| P1-01 bootstrap 缓存不随 CSV 失效 | `runtime.js` 的 bootstrap 缓存 key 纳入 `shares.csv`/`shares.jsonl` 的 mtime | `core.test.mjs` 新增「bootstrap shareCoverage invalidates when CSV changes」通过：写 CSV 后同进程 `/bootstrap` 立即可见 `rows:1` | 已关闭 |
| P1-02 isTradingDay 失败被负缓存 | `collector.js` 的 catch 分支不再写入 `tradingDayCache`；仅成功判定缓存 | `core.test.mjs` 新增「isTradingDay does not cache a transient failure」通过：首请求失败后次请求成功判为交易日 | 已关闭 |
| P1-03 量能只取 4 个历史交易日 | `volume.js` 主源改为 Sina 1 分钟成交额，进度取前 5 个完整交易日；腾讯 `day/query` 降级为 4 日并带 `degraded` 标记，页面显示降级口径 | `core.test.mjs` 新增「computeMarket uses 5 prior complete trading days」通过；Node 实测 `/etf-api/volume` 200，三市场 `progressDays:5`、`estimated:false` | 已关闭 |
| P1-04 重试整页刷新 | `client.js` 的 `useJson` 暴露 `retry`/`refreshing`；行情、量能、bootstrap 各自区块内重试按钮，pending 时禁用；不再 `window.location.reload()` | 静态核对 + `node --check` 通过；未执行 GUI 点击验收（缺认证 URL） | 已关闭（GUI 走查待补） |
| P2-01 collectCutoff 配置未生效 | `isFinalized` 接受 cutoff 参数，`collectDailyShares` 传入 `config.collectCutoff` | 代码核对 | 已关闭 |

测试结果（2026-12-15）：`node etf-tracker/test/core.test.mjs` **7/7 通过**（新增 3 项覆盖 P1-01、P1-02、P1-03）；`node --check` 通过；`/etf-api/volume` 实时返回 200，沪深京均为 5 个完整历史交易日、Sina 成交额不标估算。

**复核结论：当前切片通过。** 条件：GUI 渲染与重试交互仍需在已认证页面按 TC-01～TC-07 走查；整 Feature 仍缺 T8–T11 的 18 个板块，不能按 PRD 全量 AC 验收。P2-02（dispose 未 abort）与 P2-03（upsert 并发）仍保留为后续改进。

## 7. 补充修复（2026-12-17）：HTTP 资源无 Peer 导致页面数据全空

- **现象**：看板 tab 可见但所有数据为空。
- **根因**：`dsh-host-webserver` 的 `WebResource` 契约明确「HTTP 请求 arrives without a Peer」；原实现用 `peer?.principal?.kind === 'owner'` 做鉴权，浏览器的每个 `/etf-api/*` 请求 `peer` 都是 `undefined`，因此全部被 403 拒绝，客户端进入错误/空数据态。之前本地/进程内测试传入了 owner peer，掩盖了该问题。
- **修复**：`index.js` 增加 `connection` 注入，把 `ctx.connection.admit({ headers: request.headers })` 传给 runtime；runtime 先允许进程内 owner peer，再对 HTTP 请求用 connection 做 Host/Origin + 浏览器 cookie 的 admission（401/403 区分）。`server/runtime.js` 的 owner 判断改为 admission 结果。
- **测试**：`node etf-tracker/test/core.test.mjs` 新增「runtime admits HTTP browser requests through connection callback」，**8/8 通过**；`node --check` 通过。
- **仍需用户验证**：当前运行中的 DSH 仍是旧 Host 模块（未认证探测仍返回旧 403），需要重启 DSH/重新加载插件后刷新页面；重启后数据应恢复。GUI 渲染与重试交互仍未实际走查。
