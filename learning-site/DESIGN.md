---
name: MiniMind 学习手册 V4
description: 可切换明暗的模型观测站，连接源码阅读与交互实验。
colors:
  bg: "#080d12"
  surface: "#10171e"
  surface2: "#151f28"
  text: "#edf4f1"
  muted: "#9baeb7"
  line: "#25313a"
  accent: "#c6fb68"
  cyan: "#53dcca"
  clay: "#eea46e"
typography:
  display:
    fontFamily: "Chakra Petch, Noto Sans SC, PingFang SC, sans-serif"
    fontSize: "clamp(38px, 4.1vw, 64px)"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-.035em"
  body:
    fontFamily: "DM Sans, Noto Sans SC, PingFang SC, sans-serif"
    fontSize: "16px"
    lineHeight: 1.65
  reading:
    fontFamily: "DM Sans, Noto Sans SC, PingFang SC, sans-serif"
    fontSize: "16px"
    lineHeight: 2
  label:
    fontFamily: "SFMono-Regular, Consolas, Liberation Mono, monospace"
    fontSize: "11px"
    letterSpacing: ".08em"
rounded:
  control: "6px"
  field: "5px"
  reading-block: "8px"
  lab-panel: "16px"
spacing:
  button: "11px 18px"
  desktop-gutter: "46px"
  mobile-gutter: "24px"
  lab-panel: "clamp(18px, 2.8vw, 32px)"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#172207"
    rounded: "{rounded.control}"
    padding: "{spacing.button}"
  button-secondary:
    backgroundColor: "{colors.surface2}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "{spacing.button}"
  lab-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lab-panel}"
    padding: "{spacing.lab-panel}"
---

# Design System: MiniMind 学习手册 V4

## Overview

**Creative North Star: "模型观测站"**

V3 保留暗色阅读系统，把首页的核心体验换成实际三维结构展开与信号穿行。用户明确认为 V2 的动效太不明显，因此本版以可重播推理、爆炸展开、拖动旋转和大量光轨回应。具体色值仍是实现决策，不代表用户逐项指定的长期偏好。

V4 按用户要求补齐白色皮肤，保留 V3 的可操作三维效果。首次访问默认浅色，顶部显式明暗按钮可切换并记住选择；采用圆形扩散过渡和短页面入场，阅读时不持续晃动。GitHub 资源及许可边界见 `OPEN_SOURCE_RESOURCES.md`。

**Key Characteristics:**

- 深色分层、局部高亮信号。
- 技术标题搭配清晰的中文正文。
- WebGL 八层结构、504 节点、150 条信号光轨；约 6 秒推理时间线，可暂停、重播或拖动。

## Colors

上面的 frontmatter 记录原深色配色。浅色覆盖在 `src/light-theme.css`：背景 `#f7fafb`、表面白色、正文 `#172b36`、次要说明 `#526975`、青色操作 `#007c91`、绿色目标 `#227443`、橙色输出 `#b45b22`。浅色不直接反转滤镜，代码、热力格、教学图和 WebGL 均有各自适配。WebGL 浅色使用 NormalBlending、深色使用 AdditiveBlending，切换保留实例和交互状态。

Primary：`accent` 为 lime，用于主要操作、选中项、目标与新增状态。Secondary：`cyan` 用于输入、过程信号、缓存复用和实验焦点。`clay` 是实验及语法的暖色补充。

Neutral：`bg` 承载页面，`surface` 与 `surface2` 区分容器和控件；`text`、`muted`、`line` 分别承担主要内容、次要说明和细边界。实验面板有局部边界色，详见 CSS，不额外生成色阶。

## Typography

展示标题使用 Chakra Petch，中文回退到 Noto Sans SC；正文使用 DM Sans / Noto Sans SC；代码、序号与数值使用等宽字体。字体由站内文件加载。
首页标题使用 frontmatter 的 display 角色；页面标题为 38px，阅读标题为 34px，章节标题为 27px / 24px / 21px。阅读正文采用 reading 角色，代码区支持横向滚动。移动端按现有媒体查询缩放，避免把首页展示字阶套用到正文。

## Layout

首页采用全宽沉浸布局，侧栏收进左上目录按钮；最大内容宽 1720px，左侧文字、右侧大型模型视图，首屏接近一屏高。阅读页继续使用 228px 固定索引与原阅读器布局。学习路径保留四列，阅读器附 176px 页内目录、列间距 45px。
1180px 以下隐藏页内目录；781–1000px 的首页改单栏、路径改两列。780px 以下导航改为 278px 抽屉，主区取消左偏移；430px 以下内容边距为 20px。1600px 以上侧栏为 248px、主区边距为 64px。
五个实验在各自断点重排；表格、代码与标签矩阵在容器内横向滚动，不扩张页面。

## Elevation & Depth

主要依靠深色层次、细线和局部亮边表达层级。实验面板有柔和黑色投影；主要按钮悬停带微弱 lime 光晕；手机导航抽屉用阴影与模糊遮罩分离前景。具体阴影保存在 sidecar，避免统一套用到全部容器。

## Shapes

按钮和输入框使用小圆角；代码块、提示与图片使用中等圆角。实验面板较圆，顶部有一段 cyan 标线；最窄实验布局将面板圆角收至 11px。小圆点表示状态，表格与热力格保持紧凑边界。

## Components

主要按钮以 lime 实底呈现，次要按钮使用深色表面，ghost 使用透明底；悬停轻微上移。键盘焦点默认 lime 描边，实验区使用 cyan，偏好减少动态效果时关闭过渡。
搜索框以深色填充、细边界呈现，聚焦时边界转 cyan。导航选中项使用淡 lime 背景与 lime 文字，章节保留可展开索引与阅读状态点。
实验面板容纳工具栏、当前状态、解释与播放控件；数据状态同时使用边界、文字或标签表达。首页用 Three.js WebGL 展开透明框体、发光节点与粒子轨迹，提供三阶段、一键推理、展开和拖拽。禁用 WebGL 时退回 Canvas。减少动态效果默认静止，用户仍可主动开始演示；离屏、隐藏和卸载时停止或释放资源。保留“结构与信号为教学示意 · 非真实权重推理”的说明。

## Do's and Don'ts

- Do 保留深色 lime / 浅色绿色目标、cyan 输入与过程的语义分工。
- Do 两种皮肤都覆盖阅读、代码、Mermaid、SVG 和五个实验；换肤不重置阅读进度、模型状态或滚动位置。
- Do 尊重减少动态效果偏好；无 View Transitions 时直接换肤，无 WebGL 时使用双主题 Canvas 降级。
- Do 让阅读正文、代码滚动和移动端操作优先于装饰。
- Do 保留动画暂停、键盘焦点和减少动态效果支持。
- Don't 把 Canvas 信号示意或教学分数描述为真实模型权重与实测结果。
- Don't 将本次风格决策记录为用户未表达的固定偏好。

提取依据：`src/style.css`、`src/motion-v3.css`、`src/page-motion.js`、`src/labs-v2.css`、`src/neural-scene.css`、`src/neural-scene.js`、`src/main.js` 与 `PRODUCT.md`。本文件记录实现，不替代部署或运行验收记录。
