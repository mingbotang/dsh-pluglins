# 999: 大A宽基ETF国家队动向实时追踪DSH插件

| 项 | 值 |
|---|---|
| Phase | draft |
| Profile | standard |
| 优先级 | P1 |
| 负责人 | mingbo.tang |
| 目标日期 | 待填 |
| 涉及子系统 | DSH 插件, Web 看板, 行情采集, 实时推送 |

## 一句话描述

面向个人投资者的宽基ETF数据终端：行情看板、每日份额与资金流向、国家队动向线索、市场量能与风险指标的可视化追踪

## 背景

个人投资者缺少把宽基ETF行情、份额申赎与国家队动向线索集中呈现的免费工具；需在 DSH 中以插件形态复刻 dog.etftrack.cc.cd 的页面结构与信息架构，支持盘中实时追踪与历史回顾。

## 关键决策

- 形态：DSH 插件 + 内置 Web 看板，单页多区块。
- 实时性：行情 ≤5 秒轮询、异动 ≤60 秒提示；WebSocket 推送留作后续增强。
- 标的池：34 只（需求清单 29 只 + 补充 5 只），见 PRD 附录 A。
- 范围：需求说明书第 1–18 项；黄金、融资融券每日余额、市场资金面等目标站扩展板块不在本期。
- 数据源：行情/分时/量能走腾讯，两融走东财；**不接 Tushare**，份额自首次运行每日快照 + CSV 回填，历史类板块按覆盖区间验收（PRD §7.1）。
- 评审：有条件通过（2026-12-14）；条件为 T5b 首周采集窗口实测对照（见评审 §8）。

## 上下文索引

- [素材索引](context/_INDEX.md)
- [产品需求文档](spec/PRD.md)
- [技术方案](design/TECH_DESIGN.md)
- [技术方案审阅版](design/TECH_DESIGN.html)
- [技术方案评审](review/design_review.md)
- [代码评审](review/code_review.md)
- [业务测试计划](test/TEST_PLAN.md)
- [T0 数据源验证](docs/data-spike.md)
- [实施进度](docs/implementation-progress.md)
- [交互原型](spec/prototype/index.html)
- [UI 原型基线](../../_ui/PROTOTYPE_BASELINE.md)
