---
name: MiniMind 学习手册 V7.0
description: 现代技术出版物 / 科学标本（Editorial Specimen）风格，明暗双主题，31 篇精编双轨教程与 12 个交互实验室。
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

# Design System: MiniMind 学习手册 V7.0

## Overview

**Creative North Star: "现代技术出版物（Distill × Stripe Press × Anthropic Research）"**

V7.0 彻底重构了视觉样式、章节编排与内容体系：将原先 7 层叠加的历史 CSS（`~2,781` 行）收敛为 `src/styles/` 下 **5 个模块化样式表**（构建后 `126 KB` / `21.7 KB gzip`），去掉霓虹发光与硬暗色边框，改以**暖象牙纸面（默认浅色）**与**暖炭黑（深色）**配合克制的细线（hairline rules）和衬线标题呈现。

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
