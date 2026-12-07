# GitHub 网页设计与动效资源选型

核验日期：2026-09-09。目标是现有 Vanilla JavaScript + Vite + Three.js 的 MiniMind 学习网站，不为一个效果更换整个框架。

## 推荐资源

| 项目 | 类型 | 许可与适用范围 | 本次选择 |
| --- | --- | --- | --- |
| [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | AI Skill | 该 Skill 的 `LICENSE.txt` 为 Apache-2.0；纯 Markdown 指导，适合原生网页 | 已完整读取官方 Skill 和许可证，用于主体、明暗皮肤、层次与克制的动效设计 |
| [Impeccable](https://github.com/pbakaus/impeccable) | AI Skill、CLI 与插件生态 | Apache-2.0；提供 animate、colorize、audit 等，和前端框架无关 | 本工程之前已使用；本次作为参考，不运行新版安装器或升级 hooks |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | AI Skill 与设计检索脚本 | MIT；擅长配色、字阶、可读性与响应式建议 | 候选指导工具；未在本次执行其 Python 脚本 |
| [Motion](https://github.com/motiondivision/motion) | JavaScript 动画引擎 | MIT；支持原生 JS，React peer dependency 可选；Motion+ 的付费 API/技能另算 | 实际集成 `motion@13.2.0`，只导入 `motion/mini` 为导航入口提供短编排动画 |
| [Magic UI](https://github.com/magicuidesign/magicui) | React 动效组件库 | MIT；组件代码多数依赖 React | 阅读 Animated Theme Toggler，把其中 View Transitions 圆形展开思路改为原生 JS，未引入 React |
| [React Bits](https://github.com/DavidHDev/react-bits) | React 动效组件集合 | 当前为 MIT + Commons Clause Condition v1.0，不能等同于无条件 MIT 或 OSI 开源许可 | 仅作文字/背景/交互效果参考，本次未复制其组件代码 |
| [Vercel agent-skills](https://github.com/vercel-labs/agent-skills) | AI Skill 集合 | README 声明 MIT；web-design-guidelines 提供界面检查，其他部分针对 React/Next/Vercel | 可用于可访问性与性能复核；本项目不需要整套 Vercel 迁移 |

维护核验：Motion 13.2.0 的 npm 发布时间为 2026-09-02；Impeccable 当日有 `skill-v4.3.1` 发布；UI UX Pro Max 的 v2.15.0 发布于 2026-08-13。仓库最近推送时间不等于某个 Skill 的正式发布日期，本表不以星数代替质量判断。

## 真正落到网站里的改进

1. 完整白色皮肤与原深色皮肤，顶部按钮切换，`minimind-theme` 保存在本浏览器。
2. 参考 [Magic UI Animated Theme Toggler](https://magicui.design/docs/components/animated-theme-toggler)，使用原生 View Transitions 从切换按钮中心向外扩散新皮肤；不支持该 API 或设置减少动态效果时直接切换。
3. 参考组件中的百分比裁剪坐标写法，适应不同窗口与显示缩放。组件原文件在 [apps/www/registry/magicui/animated-theme-toggler.tsx](https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/animated-theme-toggler.tsx)。改写后位于 `src/theme.js`。
4. [Motion 原生 animate API](https://motion.dev/docs/animate) 用于一次简短的页面入口过渡，相关实现为 `src/interface-motion.js`，保留阅读区域稳定性。
5. Three.js 继续负责模型演示。白色主题改用深青、深绿、焦橙及 NormalBlending，避免把暗色 AdditiveBlending 照搬到白底导致节点消失。切换不重建实例，不丢演示状态。
6. Mermaid 和教学 SVG 在原位更新主题。原笔记与原始浅色 SVG 文件保留。

不把“有 Skill”当作“自动生成漂亮效果”。Skill 是指导，库是实际代码，最终仍需实际浏览器检查。

## Skill 审阅记录

Skill：Anthropic frontend-design。

- 来源：[官方目录](https://github.com/anthropics/skills/tree/main/skills/frontend-design)。目录 API 列出 2 个文件：`SKILL.md`、`LICENSE.txt`，两者均已完整读取。
- 类型：纯文字设计指导，不附带执行脚本、安装 hook 或二进制。
- 作用域：指导当前用户已授权的网页文件编辑；没有额外网络调用、凭证需求或系统目录写入要求。
- 评估：低风险，可在当前任务中参考；本次未把任何第三方 Skill 全局安装到代理配置。
- Impeccable 上游新版含 launcher/二进制下载/hook，未把其安装与升级混入本次网站任务；未审阅全套脚本的其他候选，也不宣称已完成安装安全审查。

检索还用 `npx skills find "web animation"` 找到了 WAAPI、Lottie、Three.js、Web Animation Design 等社区 Skill。检索命中不代表已审阅，不自动安装或执行。

## 许可证保留

实际引用/改写涉及 Motion 与 Magic UI，许可保留在 `public/licenses/Motion-LICENSE.txt` 和 `public/licenses/MagicUI-LICENSE.txt`，随构建发布。

- [Motion MIT](https://github.com/motiondivision/motion/blob/main/LICENSE.md)
- [Magic UI MIT](https://github.com/magicuidesign/magicui/blob/main/LICENSE.md)
- [Anthropic frontend-design Apache-2.0](https://github.com/anthropics/skills/blob/main/skills/frontend-design/LICENSE.txt)
- [React Bits license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md)
