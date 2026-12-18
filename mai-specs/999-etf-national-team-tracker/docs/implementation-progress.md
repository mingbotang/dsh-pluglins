# 实施进度（2026-12-14）

> Feature 999 · 对应设计：[TECH_DESIGN.md](../design/TECH_DESIGN.md) · 评审：[design_review.md](../review/design_review.md) · 插件目录：`etf-tracker/`

## 本次完成

| 任务 | 状态 | 产物/证据 |
|---|---|---|
| T1 bundle 骨架与元数据 | 已完成 | `etf-tracker/package.json`、`cordis.patch.yml`、`index.js`、`locale/*.json`、`icon.svg`、`docs/DETAIL.md` |
| T2 Host 路由 + 缓存 + 错误信封 | 已完成 | `server/runtime.js`、`server/cache.js`、所有 `/etf-api/*` 路由；owner 校验 |
| T3 行情 Provider | 已完成 | `server/providers/quotes.js`；腾讯 34 只 + 东财备源 |
| T4 K 线 Provider | 已完成 | `server/providers/kline.js`；腾讯日线 + 东财成交额/估算兜底 |
| T4b 量能接口 | 已完成 | `server/providers/volume.js`；`/etf-api/volume` |
| T4c 汇金静态数据 | 骨架完成 | `server/holdings.js`、`server/data/huijin-2025.json`；当前 34 只全部 null（待提供年报数据） |
| T4d 20 日均额兜底 | 已实现 | 东财失败时 `volume × close` 估算，`amountEstimated` 标记 |
| T5a 份额存储与合并 | 已完成 | `server/store.js`；CSV 优先、快照补缺、重复行报错、覆盖只数 |
| T5b 每日采集定时器 | 已实现 | `server/collector.js`；18:00/21:30/22:30/23:15 + 次日 00:30/06:30/08:30，cutoff 前覆盖 |
| T7 Client 外壳 | 已完成 | `client.js` 注册 `conversation.view` 的 `etf-dashboard`，展示行情、量能与数据状态 |

## 已执行验证

- 所有 `.js` 通过 `node --check`（client 修正后通过）。
- `node etf-tracker/test/core.test.mjs`：4 项通过（CSV 覆盖快照、重复行报错、交易日期窗口、cutoff 判定）。
- 进程内路由测试：`/bootstrap` 200（34 只池）、`/shares` 200（空覆盖）、`/health` 200、非 owner 403。
- 实时 Provider 测试（Node，非沙箱）：
  - `/quotes?codes=510050,159915` 200，返回价格/份额/外盘内盘；
  - `/kline?codes=510050&days=5` 200，东财成交额 `amountEstimated:false`；
  - `/volume` 200，三指数分时与预测（京市为北证50量×价估算）；
  - `/intraday` 200、`/margin` 200。
- 当日采集：34/34 只写入 `~/.dsh-etf-tracker/shares.jsonl`，日期 2026-12-14，时间 2026-12-14T12:22:52Z（本地 20:22）。
- 安装：`@local/etf-tracker` 0.1.0 安装成功，`application: applied`；Client Slots 查询 `conversation.view` 出现 `etf-dashboard`（order 20, active）。
- Host 路由对未认证请求返回 403 `FORBIDDEN`，说明 owner 校验生效。

## 未验证/待办

- **GUI 渲染未验证**：打开 `http://127.0.0.1:58987/` 需要 `dsh web` 打印的带认证 URL，本次未取得；只验证了 slot 注册与 Host 路由。需用户在已登录页面选择「ETF 看板」确认。
- **T5b 首周采集窗口**：12-14 20:22 的补采已成功；15:40/18:00 等窗口与最终值对照尚未有完整交易日日志。
- **T8–T11 业务板块未实现**：当前客户端只有概览表、量能卡、数据状态；份额图/申赎/年度/回升/成本/资金动向/监控/重点 ETF/主动买卖/乖离/两融仍待接入。
- **汇金 2025 数据**：全部 null，需用户提供 `huijin-2025.json` 的 `items`；否则界面显示「—」。
- **CSV 导入**：单元测试覆盖，尚未在真实数据目录做手工导入走查。
- 插件安装后修改过 `client.js`（仅标签/说明），客户端模块可能需要刷新页面或开新会话加载最新版。

## 下一步

1. 在已登录 GUI 中确认「ETF 看板」tab 与页面渲染；若异常，先修客户端。
2. 继续 T8–T10：按 `design/TECH_DESIGN.md` 的 18 个板块补齐客户端与派生函数。
3. 首周记录各采集窗口的 `p[72]`，完成 T5b 条件验收。

## 2026-12-15 代码评审修复

- bootstrap 缓存 key 纳入 `shares.csv`/`shares.jsonl` mtime；导入 CSV 后 `/bootstrap` 覆盖立即刷新。
- `isTradingDay` 失败不再写入缓存；后续窗口可重试，避免一次网络抖动导致整日漏采。
- 量能主源改为 Sina 1 分钟成交额（`quotes.sina.cn`），使用前 5 个完整交易日；腾讯 `day/query` 保留为 4 日降级并在页面标注降级口径。
- 客户端 `useJson` 支持 `retry`/`refreshing`；行情、量能、bootstrap 改为区块级重试并禁用 pending 按钮，不再整页刷新。
- `isFinalized` 支持 `collectCutoff` 配置。
- 测试：`node etf-tracker/test/core.test.mjs` **7/7 通过**（新增 bootstrap 缓存、交易日失败重试、5 日进度 3 项）。
- 复核：`/etf-api/volume` 实时 200，三市场 `progressDays:5`、`estimated:false`；代码评审已更新为「当前切片通过（GUI 渲染待走查）」。

## 2026-12-17 页面数据为空修复

- 根因：`dsh-host-webserver` 的 HTTP `WebResource` 不带 `peer`，原 owner 判断对所有浏览器 `/etf-api/*` 请求返回 403。
- 修复：`index.js` 注入 `connection`，把 `ctx.connection.admit({ headers: request.headers })` 传给 runtime；HTTP 请求经 Host/Origin 与浏览器 cookie admission，进程内 owner peer 仍放行。
- 测试：`core.test.mjs` 新增 admission 用例，**8/8 通过**。
- 生效条件：需重启 DSH（加载新 Host 模块）后刷新页面；运行中的旧进程尚未加载该修复。
