---
name: MiniMind 学习手册 V10.0
description: Distill.pub 旗舰版 × 瑞士科学铜版仪器风格，暖象牙/暖炭黑双主题，7 大篇 37 篇精编双轨教程（~303k 字，含 Part 07 工业进阶与 10 道大厂高频手撕题）、6 阶段 23 台铜版全景 SVG 交互仪器（23 处正文直嵌）与 49 张铜版 Mermaid 图框。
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

# Design System: MiniMind 学习手册 V9.0

## Overview

**Creative North Star: "瑞士科学铜版仪器 × Distill.pub 正文直嵌（Distill × Stripe Press × Ciechanowski × Anthropic Research）"**

V9.0 在 V8.0–V8.2 瑞士科学铜版仪器（杂志封面报头含 `Token` 真实 BPE 活字下标 + 全宽 `1200×410` 四态全景 SVG + 15 台铜版仪器）基础上，完成 Distill.pub 旗舰图文动效混排升级：
- 新增 4 台铜版全景仪器（`src/labs-v9.js`：`Lab 16` Chat Template / Tool Call、`Lab 17` LoRA 低秩旁路、`Lab 18` vLLM PagedAttention、`Lab 19` 训练/推理显存账本），全站共 **19 台**，按 **5 大真实教学阶段**分组筛选（保留 `L01–L19` 与 `#/lab/<id>` 零断链）。
- 顺理 **Part 02**（`§2.1→§2.7`，原 `§2.0` 归位 `§2.2`）与 **Part 04**（`§4.5 Agentic RLVR` / `§4.6 LoRA 与蒸馏`），所有 chapter `id` 保持不变、零断链。
- 支持 `:::lab <id> | <caption>` 正文原位直嵌（`IntersectionObserver` 懒挂载 + 折叠开关 + `宽屏独立打开 ↗` + 路由销毁清理），全书共 **19 处**正文直嵌（覆盖 18 台独立仪器），并将全部 **40 张 Mermaid 图**统一装裱进带 `FIG. X.Y.Z` 图号、点阵纸底与四角 `+` 准星的 `.mermaid-plate` 铜版图框。
- 首页 `3×2` 课程卡（`.ch-lab-pill`）、阅读器左目录（`.nav-lab-pill`）与阅读器多实验顶栏（`.inline-labs-row.is-multi`）覆盖全部 `32/32` 章节。

## CSS Architecture (`src/styles/`)

1. `tokens.css` — 暖象牙 / 暖炭黑双主题色板、字族、圆角、阴影、代码高亮变量，以及兼容保留交互模块（`labs.js` / `labs-v6.js` / `training-view.js` / `source-view.js`）的语义别名。
2. `base.css` — 重置样式、4 组 100% 本地 OFL `@font-face`（零外链 CDN）、共享按钮、焦点环、`theme-switch` 滑块、View Transitions 圆形扩散换肤、Highlight.js 双主题语法色、`prefers-reduced-motion` 与打印样式。
3. `layout.css` — 60px 粘性顶栏（Masthead）、杂志封面报头 + 全宽铜版 Hero 仪器、6 步全链路导航带、对称 **`3×2` 六大篇标本卡（含 `.ch-lab-pill` `Lxx` 直达徽章）**、`3` 张聚焦实验卡 + 等高 **`4×4`** 紧凑实验网格（共 19 台零孤行）、Colab 实训横幅、归档底栏、`⌘K` 全文搜索弹窗与图片灯箱。
4. `reader.css` — 顶部 2px `#read-meter` 进度条、Distill 宽舞台三栏阅读器（`max-width: 1420px`：`248px` 左可折叠目录含 `.nav-lab-pill` + `890px` 宽舞台中栏，正文段宽限制 `760px` 舒适阅读而图表/内嵌仪器满宽 `~830px` 无横向滚动条 + `182px` 右侧粘性 TOC）、`KEY TAKEAWAYS` 卡片、单/多实验顶栏（`.inline-labs-row`）、`:::lab` 原位铜版图框（`.inline-lab-figure`）、Mermaid 铜版图框（`.mermaid-plate`）、5 类语义 Callout、Booktabs 三线表、带语言头与复制按钮的代码块、白底圆角插图画框。
5. `interactive.css` — 5 阶段分组筛选实验室目录（`.lab-stage-filters` / `.lab-stage-block`）、19 台铜版全景交互仪器（`labs.js` / `labs-v6.js` / `labs-transformer.js` / `labs-v9.js`）、首页 4 态全景仪器（`neural-scene.js`）、Colab Tesla T4 飞行记录仪（`training-view.js`）与 22 文件 Python 源码浏览器（`source-view.js`）的响应式样式（`390×844` 零横向溢出，`.inst-seg` 与 `.katex-display` 内部平滑横滑）。

## Typography & Local Fonts

- 全部字体位于 `public/fonts/`（OFL 许可，离线加载）：`noto-serif-sc-headings.woff2`、`dm-sans-latin.woff2`、`noto-sans-sc-ui.woff2`、`chakra-petch.woff2`。
- `noto-serif-sc-headings.woff2` 为标题子集字体，回退栈严格保持**纯衬线族**（`Source Han Serif SC` / `Songti SC` / `STSong` / `SimSun` / `Georgia`），避免中文字重或衬线/无衬线混排违和。

## Content & Compatibility Contract

- `learning-site/chapters/01-foundations/` … `07-industrial/` 共 **7 大篇 37 篇**精编章节（`~303k` 字、`49` 张铜版装裱 Mermaid 图、`23` 处 `:::lab` 正文直嵌交互仪器、`10` 道可折叠大厂高频 PyTorch 手撕题、`8` 张高清配图含 3 张双主题 SVG），每篇带 YAML-lite frontmatter（`labs:` 数组向下兼容 `lab:`）并由 `scripts/content.mjs` 按数值 `num` 排序校验编译。
- 仓库根目录 `学习笔记.md` 始终**只读零改动**，构建期脱敏复制到 `public/learning-notes.md` 供下载归档。
- 全部 **61 条**历史 `#/read/n-*` 链接在 `content.json#legacyRedirects` 中零遗漏映射，访问时通过 `history.replaceState` 自动跳转并迁移 `localStorage` 已读进度。
- 严格兼容 Nginx CSP：零外部 CDN、零 `eval()`、零内联 `onclick` 事件；Markdown 经 DOMPurify 清洗。
