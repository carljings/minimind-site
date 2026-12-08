---
name: MiniMind 学习手册 V8.2
description: 瑞士科学铜版仪器（Swiss Copperplate Scientific Instrument）风格，暖象牙/暖炭黑双主题，首页四态全景 SVG、15 台全铜版交互实验仪器与 32 篇精编双轨教程（含 Transformer 基础原理、QKV 手算与多头 MHA/GQA/MQA）。
colors:
  light:
    bg: "#faf8f4"
    surface: "#ffffff"
    surfaceSubtle: "#f2eee6"
    ink: "#191c1e"
    muted: "#5c6368"
    rule: "#ded8cc"
    accent: "#155e63"
    accentWarm: "#b5542d"
    accentOk: "#2d6a4f"
    accentPlum: "#5b468a"
  dark:
    bg: "#111315"
    surface: "#181b1f"
    surfaceSubtle: "#1f2329"
    ink: "#edeae3"
    muted: "#9ba1a6"
    rule: "#2b3036"
    accent: "#5ec4be"
    accentWarm: "#e38b5d"
    accentOk: "#6ec498"
    accentPlum: "#b39ddb"
typography:
  serif: "Noto Serif SC, Source Han Serif SC, Songti SC, STSong, SimSun, Georgia, serif"
  sans: "DM Sans, Noto Sans SC, -apple-system, BlinkMacSystemFont, PingFang SC, Microsoft YaHei, sans-serif"
  mono: "SFMono-Regular, ui-monospace, Menlo, Consolas, Liberation Mono, monospace"
  heroH1: "clamp(30px, 3.25vw, 46px)"
  readerH1: "clamp(27px, 3.2vw, 38px)"
  prose: "16px / 1.88"
---

# Design System: MiniMind 学习手册 V8.0

## Overview

**Creative North Star: "瑞士科学铜版仪器（Distill × Stripe Press × Ciechanowski × Anthropic Research）"**

V8.0 在 V7.0 暖象牙/暖炭黑双主题与 5 模块 CSS 架构基础上，经 Antigravity 与 `claude-opus-5-5` 两轮评审定稿：拆掉首页「左文右卡」玻璃盒，升级为**杂志封面报头（含 `Token` 真实 BPE 活字下标）+ 全宽无框 `1200×410` 四态铜版全景 SVG 仪器（`FIG. 01A–D`）**，并以「印刷准星 `+` / 45° 铜版斜纹 / `FIG. NN` 图号 / 双细线标本卡 / 阅读页左缘注墨流线」作为贯穿全站的统一图形母题（Motif）。

## CSS Architecture (`src/styles/`)

1. `tokens.css` — 暖象牙 / 暖炭黑双主题色板、字族、圆角、阴影、代码高亮变量，以及兼容保留交互模块（`labs.js` / `labs-v6.js` / `training-view.js` / `source-view.js`）的语义别名。
2. `base.css` — 重置样式、4 组 100% 本地 OFL `@font-face`（零外链 CDN）、共享按钮、焦点环、`theme-switch` 滑块、View Transitions 圆形扩散换肤、Highlight.js 双主题语法色、`prefers-reduced-motion` 与打印样式。
3. `layout.css` — 60px 粘性顶栏（Masthead）、杂志风分栏 Hero（左排文 + 右 `PLATE 01` 交互式数据流标本框）、6 步全链路导航带、对称 **`3×2` 六大篇课程网格**、`3` 张聚焦实验卡 + 等高 **`3×3`** 紧凑实验网格、Colab 实训横幅、归档底栏、`⌘K` 全文搜索弹窗与图片灯箱。
4. `reader.css` — 顶部 2px `#read-meter` 进度条、Distill 三栏阅读器（`256px` 左可折叠目录 + `720px` 居中正文 + `196px` 右侧粘性 TOC 滚动追踪）、`KEY TAKEAWAYS` 卡片、内联实验条、5 类语义 Callout（`[!INTUITION]` / `[!NOTE]` / `[!TIP]` / `[!WARNING]` / `[!CHECK]`）、Booktabs 三线表、带语言头与复制按钮的代码块、白底圆角插图画框与双主题 Mermaid 容器。
5. `interactive.css` — 12 个交互实验室、首页 4 态 2D 交互式真实数据流图解（`neural-scene.js` `.df-widget`，V7.1 起替代 Three.js 3D 线框，主包瘦身 −26%）、Colab Tesla T4 飞行记录仪（`training-view.js`）与 22 文件 Python 源码浏览器（`source-view.js`）的 V7 换肤与响应式断点（`390×844` 零横向溢出）。

## Typography & Local Fonts

- 全部字体位于 `public/fonts/`（OFL 许可，离线加载）：`noto-serif-sc-headings.woff2`、`dm-sans-latin.woff2`、`noto-sans-sc-ui.woff2`、`chakra-petch.woff2`。
- `noto-serif-sc-headings.woff2` 为标题子集字体，回退栈严格保持**纯衬线族**（`Source Han Serif SC` / `Songti SC` / `STSong` / `SimSun` / `Georgia`），避免中文字重或衬线/无衬线混排违和。

## Content & Compatibility Contract

- `learning-site/chapters/01-foundations/` … `06-frontier/` 共 **6 大篇 31 篇**精编章节（`~206k` 字、`37` 张 Mermaid 图、`8` 张高清配图含 3 张双主题 SVG），每篇带 YAML-lite frontmatter 并由 `scripts/content.mjs` 校验编译。
- 仓库根目录 `学习笔记.md` 始终**只读零改动**，构建期脱敏复制到 `public/learning-notes.md` 供下载归档。
- 全部 **61 条**历史 `#/read/n-*` 链接在 `content.json#legacyRedirects` 中零遗漏映射，访问时通过 `history.replaceState` 自动跳转并迁移 `localStorage` 已读进度。
- 严格兼容 Nginx CSP：零外部 CDN、零 `eval()`、零内联 `onclick` 事件；Markdown 经 DOMPurify 清洗。
