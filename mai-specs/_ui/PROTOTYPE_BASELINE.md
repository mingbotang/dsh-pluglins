# UI 原型基线（汪汪队 ETF 跟踪器）

> 首次沉淀：2026-12-13，来自 `999-etf-national-team-tracker/spec/prototype/index.html`。后续 Feature 直接复用，不再重复扫描宿主样式。

## 引用方式

- 原型入口：`mai-specs/999-etf-national-team-tracker/spec/prototype/index.html`
- 样式引用（相对原型文件）：`<link rel="stylesheet" href="../../../_ui/base.css">`
- 单文件外发或跨目录复用时，将 `base.css` 内联到 `<style>`，保持 `file://` 可直接打开。
- 无外部 JS 依赖；图表用原生 SVG 绘制，静态演示数据，不连接真实接口。

## 视觉 Token（base.css 的 :root）

| Token | 值 | 用途 |
|---|---|---|
| `--bg` | `#f6f7f9` | 页面背景 |
| `--surface` | `#ffffff` | 卡片、表格 |
| `--text` / `--text-2` / `--muted` | `#1d2129` / `#4e5969` / `#86909c` | 主/次/辅助文字 |
| `--border` / `--border-strong` | `#e5e6eb` / `#d0d3d9` | 分割线、控件边框 |
| `--accent` | `#2b5cff` | 唯一主色：焦点、选中、链接 |
| `--up` / `--down` | `#e03131` / `#0f9d58` | 红涨/净申购，绿跌/净赎回 |
| `--radius` / `--radius-sm` | `10px` / `6px` | 卡片 / 控件圆角 |

字体：系统字体栈（`-apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei"`）；数字启用 `tabular-nums`。间距节奏 4/8px；容器 1320px、页边距 24px。

## 外壳与组件

- 顶部栏：56px 高、白底、底部 1px 分割线；品牌 + 锚点导航（12px 文本、选中态浅蓝底）+ 右侧行情状态。
- 卡片：`.card` + `.card-head`（标题 15px/650 + 12px 说明）+ `.card-body` + `.card-foot`（口径与免责声明）。
- 表格：11px 表头、13px 行、数字右对齐；滚动容器 `.table-wrap`（仪表盘内表格用 `.table-scroll`）。
- 控件：`.seg` 区间切换、`.chip` 状态标签、`.btn` / `.btn-primary`、`.search`。
- 图表：`.chart` 容器 + 10px 轴文字；折线 1.8px、柱状圆角 1px；红涨绿跌；悬停用原生 `<title>`。
- 状态：`.state`（空/错误，虚线框）、`.state.error`、`.skeleton` 骨架屏。

## 导航外壳片段

```html
<header class="topbar"><div class="container topbar-inner">
  <div class="brand">汪汪队 <small>ETF 跟踪器</small></div>
  <nav class="nav" aria-label="页面导航"><a href="#overview" class="is-active">概览</a></nav>
  <div class="topbar-meta"><span><span class="dot"></span>行情 15:00:05 · 已更新</span></div>
</div></header>
```

## 原型状态切换栏（仅原型，与业务 UI 隔离）

```html
<div class="state-bar" role="region" aria-label="原型状态切换">
  <strong>原型状态</strong>
  <div class="seg" id="stateSeg"><button data-state="default" aria-pressed="true">默认</button>
  <button data-state="loading">加载</button><button data-state="empty">空</button>
  <button data-state="error">错误</button></div>
  <span class="note">静态演示 · 数据为样例</span>
</div>
```

## 守则

- 减法优先：标题与字段已表达含义时不加副标题、引导条或 tip；无渐变横幅、毛玻璃、Emoji、装饰插画。
- 数据要像真的：真实基金名/代码、常规与边界数值（0、负值、缺失）；缺失不补 0。
- 估算口径必须可见：份额、申赎金额、资金动向等区块附一句口径 + 免责声明。
- 术语固定：净申购/净赎回、份额、同刻倍数、最强 15 分钟、乖离率、汇金披露（2025 年报，历史口径）。
