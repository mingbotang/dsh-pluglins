# ETF 跟踪器

在 DSH 会话中新增「ETF 看板」视图（Conversation view tab），展示 34 只重点宽基 ETF 的实时行情、市场量能与份额覆盖情况。

## 当前阶段（v0.1 骨架）

- **已接通**：34 只行情（腾讯，5 秒轮询）、标的池、市场量能预估（沪深京三指数，近 5 日同刻进度）、份额快照覆盖、汇金 2025 静态数据占位。
- **已落盘**：Host 路由 `/etf-api/*`、TTL 缓存、份额快照 store 与每日多窗口采集器、CSV 合并读取。
- **待接入**：T8–T10 的 18 个板块（份额图、申赎汇总、年度对比、成本盈亏、资金动向、实时监控、乖离率、两融等）。当前视图只展示行情、量能与数据状态。

## 数据来源

- 行情/总份额/分时：腾讯公开行情（`qt.gtimg.cn`、`web.ifzq.gtimg.cn`）；量能主源为新浪 1 分钟指数行情（前 5 个完整交易日），腾讯 `day/query` 作为 4 日降级。
- 两融：东方财富 `RPTA_RZRQ_LSHJ`。
- 份额历史：不接 Tushare；自首次运行（D0）起每日 18:00/21:30/22:30/23:15 及次日 00:30/06:30/08:30 采集腾讯总份额，次日 09:15 前以最后一次为准；支持 `dataDir/shares.csv`（`date,code,shares`）回填，同日 CSV 优先。

## 配置

在 profile 的 `cordis.patch.yml` 中覆盖 `etf-tracker` 行（patch 是带 `id` 的映射，`config` 整段替换）：

```yaml
- id: etf-tracker
  config:
    refreshMs: 5000
    dataDir: C:\\Users\\you\\.dsh-etf-tracker
    collectEnabled: true
```

`amountMode` 为 `eastmoney`（优先东财日 K 成交额，失败自动估算）或 `estimate`。

## 限制

- 估算不能识别实际交易账户，不构成投资建议。
- 份额自 D0 起积累，D0 前无 CSV 不生成、不补造。
- 本阶段仅完成 T1–T5a、T4b–T4d 与 T7；18 个业务板块待后续实现。
