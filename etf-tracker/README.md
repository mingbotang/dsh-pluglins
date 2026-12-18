# @local/etf-tracker

DSH 本地插件 bundle。安装当前目录即可在会话视图中看到「ETF 看板」tab。

- Host：`/etf-api/*` 同源代理公开行情，带缓存、快照 store、每日多窗口采集。
- Client：注册 `conversation.view`（id `etf-dashboard`），展示 34 只 ETF 行情与市场量能。

当前为 v0.1 骨架（T1–T5a、T4b–T4d、T7）；其余板块见 `docs/DETAIL.md` 的待接入清单。

## 使用

1. 用 `dsh web` 打印的认证 URL 打开 DSH Web，进入任意会话。
2. 在会话视图切换处选择「ETF 看板」；若没有，刷新页面或开新会话（Host 代码改动后需重启 DSH）。
3. 当前页面展示：34 只 ETF 行情（5 秒轮询）、重点池成交额、涨跌分布、份额覆盖、预测量能与市场量能卡。
4. 份额每日自动采集到 `~/.dsh-etf-tracker/shares.jsonl`（设置了 `DSH_HOME` 时为 `$DSH_HOME/etf-tracker`）；回填历史可把 `shares.csv`（`date,code,shares`）放入该目录。
5. 配置说明见 `docs/DETAIL.md`；当前尚未实现的 18 个业务板块会在后续版本补齐。
