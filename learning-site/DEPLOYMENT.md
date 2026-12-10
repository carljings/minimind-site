# 发布记录与更新方式

## 2026-12-10 V10.0.9 三站闭环：接入「政务大模型部署方案 (`gov-llm`)」全站双向互链

- 地址：<https://carljings.top/minimind/>（防缓存：<https://carljings.top/minimind/?v=10.0.9>）· 配套政务站：<https://carljings.top/gov-llm/>（同步升级至 `v2.9`）。
- 当前版本：`/var/www/minimind/releases/20261210-0910-v10.0.9/`（可一键回滚至 `20261210-0856-v10.0.8r2`）。
- 保留 `§5.6` 本地 PC / Strata / Magnitude 专题在 `MiniMind` 单源维护，并在顶栏（`28px` 陶土色虚线胶囊 `↗ 政务部署`，`1440×900` 留白 `51.11px`、`1280×800` 留白 `16.00px`）、移动端导航、首页 `.companion-stack` 叠排配套横幅（[src/main.js](src/main.js) / [src/styles/layout.css](src/styles/layout.css)）、阅读器右侧 TOC 底部、页脚，以及 [c-05-5.md](chapters/05-inference/c-05-5.md) / [c-05-6.md](chapters/05-inference/c-05-6.md) 正文补齐直链，正式打通 `MiniMind ↔ Nano-vLLM ↔ 政务部署方案` 三站闭环。
- 产物：`index-v3qZ1H8V.js`（`2,115.66 kB`）、`index-DK1r0q5d.css`（`169.89 kB`）；`107/107` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `655b1fb48ec74fea88e6ca1e20a44d2c603400f82cf6180e76d76d0829032082`。

## 2026-12-10 V10.0.8 新增 `§5.6 本地电脑部署小模型与 Strata / Magnitude 加速`（`39` 章 / `~326k` 字 / `53` Mermaid）

- 直达地址：<https://carljings.top/minimind/#/read/c-05-6>（防缓存：<https://carljings.top/minimind/?v=10.0.8r2#/read/c-05-6>）。
- 当前版本：`/var/www/minimind/releases/20261210-0856-v10.0.8r2/`（可一键回滚至 `20261209-1550-v10.0.7`）。
- 与本地 `Claude Opus 5.5` 联审结构与口径，基于 `2026-12-09` GitHub API 一手仓库与设计文档新增 [chapters/05-inference/c-05-6.md](chapters/05-inference/c-05-6.md)（`11,157` 字 / 约 `21 min` / 1 张 Mermaid 30 秒选型决策树 `FIG. 5.6.1`）：
  - 覆盖 4-bit 显存速算账本、Mac 统一内存 vs PC 独显对比，以及 `Ollama`（`189.8k ★`）、`LM Studio`、`mlx-lm`（`7.9k ★`）、`llama.cpp`（`138.4k ★`）开箱命令与 MiniMind-3 导出指引；
  - 用并行延迟公式 `tok/s = E[每步净产出 Token 数] ÷ max(T_vram, T_ram, T_ssd_exposed) + T_launch` 拆解 Decode 瓶颈；
  - 深度解析 **`Niko1221/Strata`**（`58.8k ★` · C++ · MIT · 异构调度派：VRAM 自适应热专家缓存、RAM 锁页由 CPU 原地 AVX 并发算冷专家、原生 MTP / Prompt Lookup 投机解码、8,192 块预填充，以及 `EXPDEC` / `DISJOINT_EXPERT_CACHE` / `STRATA_DMA_BATCH`）与 **`magnitudedev/magnitude`**（`14.8k ★` · Rust · Apache-2.0 · 端侧编译派：`Seismic` 按芯片 × 模型编译调优 Kernel、GPU/RAM/SSD 只读直读 I/O 跨层预测预取、自动配对 Drafter 与并发 Agent 弹性 KV 池）；双方 README 实测数据均标注「厂商口径，未独立复现，不可脱离口径横比」；
  - 新增 4 个高频避坑真相（Dense vs MoE、跨引擎 `tok/s` 口径、投机解码与超低比特量化精度折损、只读流式不磨损 SSD）。
- 配套新增 2 张 `1344×756`（`16:9`）暖象牙瑞士科普风宽幅信息图（[local_fig1_three_tier_kitchen.jpg](../notes_images/local_fig1_three_tier_kitchen.jpg) 含第 3 层 3 枚胶囊 Pillow 3× 局部无损字体重绘、[local_fig2_toks_formula_engines.jpg](../notes_images/local_fig2_toks_formula_engines.jpg)）。
- 同步更新 `§5.5` 尾链、[scripts/content.mjs](scripts/content.mjs) 第 05 篇简介、`§6.5`/`§7.6` 与根目录 `README.md` 章节数（`38 → 39` 章）。
- 产物：`index-CCze7A2j.js`（`2,113.32 kB` / `703.11 kB gzip`）；`107/107` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `f4e0ee2bd4d032f2084dd3c2b50fe10a8aec0b098382d8cb24c733a174f2d64c`；`74/74` 条 `Lab XX` 链接零错配、`0` 原始 `$`、`0` 外露 `**`、`61/61` 旧链接重定向、`学习笔记.md` 零改动。

## 2026-12-09 V10.0.7 全部 23 台实验室按教学顺序统一重编为连续 `01–23`（路由零断链）

- 直达地址：<https://carljings.top/minimind/#/lab/tokens> · <https://carljings.top/minimind/#/labs>（防缓存：<https://carljings.top/minimind/?v=10.0.7#/lab/tokens>）。
- 当前版本：`/var/www/minimind/releases/20261209-1550-v10.0.7/`（可一键回滚至 `20261209-1132-v10.0.6`）。
- 解决 `#/lab/*` 顶部切换栏与 `#/labs` 总览页虽按教学顺序排列但 `no` 编号沿用历史新增序号（`01 · 13 · 14 · 15 · 03 · 02 …`）的问题；全站保持语义路由 `#/lab/<id>` 不变，并将 `Stage V` 的 `Colab 实训回放` 调至 `Qwen4` 之前（使第 6 篇同步按 `L17 → L18 → L19` 递增）。
- 全站 33 个文件（`src/labs*.js`、`src/main.js`、`src/training-view.js`、`src/styles/interactive.css` 及全部 38 章内 **69/69** 条 `[Lab XX](#/lab/<id>)` 链接、全部 `FIG. L01–L23` SVG 图号与独立文本）完成原子单遍映射：`13→02`、`14→03`、`15→04`、`03→05`、`02→06`、`19→08`、`16→09`、`04→10`、`17→11`、`08→12`、`09→13`、`06→14`、`05→15`、`18→16`、`11→17`、`10→18`、`12→19`（`01`、`07`、`20–23` 不变）。
- 产物：`index-CAN5gADw.js`（`2,071.24 kB` / `688.47 kB gzip`）；`105/105` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `92a83c838c8415418fe3e3747c1c711dbce02b3b6e36e04aeb374ad0f9209057`；邻站哈希零变化。

## 2026-12-09 V10.0.6 为 `§6.5` 第二节新增 3 张瑞士科普风宽幅插图（`1344×756`）

- 直达地址：<https://carljings.top/minimind/#/read/c-06-5>（防缓存：<https://carljings.top/minimind/?v=10.0.6#/read/c-06-5>）。
- 当前版本：`/var/www/minimind/releases/20261209-1132-v10.0.6/`（可一键回滚至 `20261209-1117-v10.0.5`）。
- 使用内置 `image-generator` 按本站暖象牙 + 墨绿 + 陶土铜版配色绘制 3 张 `16:9` 高清信息图，归档至 `notes_images/` 并嵌入 [chapters/06-frontier/c-06-5.md](chapters/06-frontier/c-06-5.md) 第二节（支持点击放大灯箱与移动端自适应）：
  1. `gap_fig1_leaderboard_pareto.jpg`（`571K`）：`AA v5.0.2` 双榜对照与 `12–18` 分差距全景；
  2. `gap_fig2_rl_compute_bottleneck.jpg`（`599K`）：`Pretrain` 单次前向反向 vs `RLHF / RLVR` 单题并发 `G=8–64` 条超长推理链采样与三大算力/互联瓶颈；
  3. `gap_fig3_distill_vs_supertaste.jpg`（`576K`）：离线蒸馏天花板（`70%–85%`）vs 一手推理过程 + 严谨 Code + 可验证 RLVR 沙箱飞轮顿悟「超级审美」。
- 产物：`index-gzqXSVZB.js`（`2,071.18 kB` / `688.46 kB gzip`）；`105/105` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `bd78cd41d37309f9d446cffd4cfc3b9edc27612c2f5870e62a4ee51bcabb16a8`；三张图片 HTTPS 均 `200`，邻站哈希零变化。

## 2026-12-09 V10.0.5 `§6.5` 新增专题节「为什么国产模型霸榜开源前十，却难进综合总榜前十？」（`52` Mermaid / `~314k` 字）

- 专题直链：<https://carljings.top/minimind/#/read/c-06-5>（防缓存：<https://carljings.top/minimind/?v=10.0.5#/read/c-06-5>）。
- 当前版本：`/var/www/minimind/releases/20261209-1117-v10.0.5/`（可一键回滚至 `20261209-1051-v10.0.4`）。
- 在 [chapters/06-frontier/c-06-5.md](chapters/06-frontier/c-06-5.md) 紧接 `AA v5.0.2` 榜单对照后新增 **第二节**（原二/三/四节顺延为三/四/五节，并修正收官段 `37 → 38 篇`）：先厘清「开放权重前十（国产占 `8/10`）」与「全模型综合总榜（闭源天花板 `59–65` vs `Kimi K3.1 Pro` `47`，差 `12–18` 分）」口径，再围绕 **① 算力/互联与 RL 海量 Rollout 采样吞吐、② 一手高质量推理过程数据与严谨 Code 稀缺（“超级审美”与蒸馏天花板）、③ 可验证 RL 沙箱与真实交互回流飞轮、④ 商业路线与极致性价比分化** 四大维度展开，配套新增 `FIG. 6.5.1` Mermaid 因果图、四维对照总表与入行能力启示；同步在 [chapters/07-industrial/c-07-3.md](chapters/07-industrial/c-07-3.md) 补充互链。
- 产物：`index-C1jnK3If.js`（`2,070.69 kB` / `688.22 kB gzip`）、`index-BT76XiF1.css`（`169.03 kB` / `28.23 kB gzip`）；`102/102` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `2b8da505f3750737cc5dda19227dda5ef8b491b7eadcafca08f7fff56972f606`；`0` 原始 `$`、`0` 断链、`61/61` 旧链接重定向、`学习笔记.md` 零改动、11 份 `dataset/*.jsonl` 完好。

## 2026-12-09 V10.0.4 动画标签中英双标 + RLHF (RL)「推理能力与超级审美」补强

- 地址：<https://carljings.top/minimind/?v=10.0.4> · 当前版本：`/var/www/minimind/releases/20261209-1051-v10.0.4/`（可一键回滚至 `20261209-1034-v10.0.3`）。
- 首页 4 个 Tab 统一采用中英双标：`1. 预训练 Pretrain · 续写` / `2. 对话微调 SFT · 回答` / `3. 强化学习 RLHF (RL) · 推理` / `4. 前沿架构 Qwen4 · 省显存`（[neural-scene.js](src/neural-scene.js)）。
- 强化学习效果卡（首页 `HERO_OUTCOMES.rlhf` 与 `Lab 09` `LAB_OUTCOMES['rl-algo']`，[lab-outcomes.js](src/lab-outcomes.js)）补强「推理能力」并阐明这是大模型拉开差距的关键——高质量推理过程数据与严谨高质量 Code 代码可帮助模型顿悟“超级审美”，解决未见过的新问题。

## 2026-12-09 V10.0.3 全站 27 个动画白话化改写 +「训练前后效果对比」卡

- 地址：<https://carljings.top/minimind/?v=10.0.3>（首页 4 态全景动画 + 全部 23 台独立/正文直嵌交互仪器）。
- 当前版本：`/var/www/minimind/releases/20261209-1034-v10.0.3/`（保留 `20261208-1710-v10.0.2`、`20261208-1647-v10.0.1` 等可一键回滚）。
- **术语白话化**：将首页 4 个 Tab 改为「`1. 预训练 · 学会续写` / `2. 对话微调 · 只学回答` / `3. 强化学习 · 优胜劣汰` / `4. 前沿架构 · 省显存提速`」，同步替换首页 SVG 与 `Labs 01/04/06/09/10/13` 中生硬的「自回归 / 闸门 / 桑基 / 脊柱 / 抽头 / 活字」文案（在白话解释中温和保留专业术语对照）。
- **统一效果对比卡**（新增 [src/lab-outcomes.js](src/lab-outcomes.js)）：在首页 4 态动画与全部 23 台实验室（含独立页 `#/lab/<id>` 与章节正文 `:::lab` 内嵌，共 **27 个动画**）正下方统一渲染 `.inst-outcome-card`，展示「白话解释 + ① 举个例子 / ② 训练或优化前 / ③ 训练或优化后效果」三栏对比（移动端 `390×844` 自动单列堆叠零溢出）。
- **顺手修复**：将 `FIG. 01A` 自环注意力标签 `23%` 移至弧线下侧（`yj + 16`），消除与邻近 `29%` 的轻微贴字；加宽 `FIG. 01C` `μ = +0.50 · σ = 1.71` 底框至 `126px`。

## 2026-12-08 V10.0.2 新增独立专题文章 `§7.6 全流程开源大模型与轻量推理项目全景地图`（`38` 章 / `51` Mermaid）

- 专题直链：<https://carljings.top/minimind/#/read/c-07-6>（强刷：<https://carljings.top/minimind/?v=10.0.2#/read/c-07-6>）。
- 当前版本：`/var/www/minimind/releases/20261208-1710-v10.0.2/`（保留 `20261208-1647-v10.0.1`、`20261208-1612-v10.0` 等可一键回滚）。
- 新增 [chapters/07-industrial/c-07-6.md](chapters/07-industrial/c-07-6.md)（`~6.5k` 字，2 张 Mermaid 铜版图，0 裸 `$`），完整收录 `2026-12-08` GitHub API 实时调研的 26+ 个同类全流程开源项目（极简单卡手搓 / 真·全开源工业体系 / 专项高赞补强 / 极简推理引擎）与按岗位分层的选型路线图；并在首页 `Part 07` 通栏卡、底部 `archive-strip` 独立按钮、页脚、`§7.5` 结尾、`README.md` 及姊妹站 `Nano-vLLM`（`v1.0.1`）同步挂入直达链接。

## 2026-12-08 V10.0.1 双子星互推（Nano-vLLM）与 `[hidden]` 控件显隐修复

- 地址：<https://carljings.top/minimind/?v=10.0.1> · 双子星姊妹站：<https://carljings.top/nanovllm/>（[`carljings/nanovllm-site`](https://github.com/carljings/nanovllm-site)，MIT）。
- 当前版本：`/var/www/minimind/releases/20261208-1647-v10.0.1/`（保留 `20261208-1612-v10.0`、`20261208-1526-v9.0.1` 等可一键回滚）。
- **修复**：在 [src/styles/base.css](src/styles/base.css) 添加 `[hidden] { display: none !important; }`，彻底消除 `display: inline-flex` 覆盖浏览器默认 `[hidden]` 导致的 `Lab 20` Roofline Tab 与 `Lab 23` PD 分离 Tab 残留无关控件问题（线上复测 `2/2` `[hidden]` 严格不可见）。
- **双向双子星联动**：顶栏新增 `28px` 钴蓝虚线胶囊 `↗ Nano-vLLM`（移动端导航同步）、首页开源卡上方新增双细线 `.twinstar-banner.has-reg-marks`、页脚与阅读器 TOC 底部补齐姊妹站直链，并在 [c-05-5.md](chapters/05-inference/c-05-5.md)、[c-07-4.md](chapters/07-industrial/c-07-4.md) 与根目录 `README.md` 植入推理侧源码精讲延伸入口。
- 产物：`index-C2Jco893.js`（`2,009.30 kB` / `663.96 kB gzip`）、`index-ovZBaR2O.css`（`163K`）；`102/102` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `40ed95f3b10fe2fdb4d19048de3da31631dee76f7c5ce75064ffb4a6a66a5a5c`；`学习笔记.md` 零改动，11 份 `24G` `dataset/*.jsonl` 完整保留。

## 2026-12-08 V10.0 轻量封神版：新增 `Part 07 · 工业进阶与面试速通` + `Labs 20–23`（`37` 章 / `23` Labs / `49` Mermaid）

- 地址：<https://carljings.top/minimind/?v=10.0> · <https://carljings.top/minimind/?v=10.0#/read/c-07-1> · <https://carljings.top/minimind/?v=10.0#/labs>。
- 当前版本：`/var/www/minimind/releases/20261208-1612-v10.0/`（保留 `20261208-1526-v9.0.1`、`20261208-1519-v9.0`、`20261208-1441-v8.2` 等可一键回滚）。
- **新增通栏双细线 `Part 07 · VII · 工业进阶与面试速通` 标本卡**（`FIG. 08`，位于 `3×2` 六大核心篇正下方，零孤行；顶部全链路导航带扩展为 7 节点；Colab 横幅顺延 `FIG. 09`）：
  - `§7.1`（`c-07-1`）：GPU 硬件层级、Roofline 与 FlashAttention 分块推导（Online Softmax 精确手算 + FA1/2/3 + Triton 算子融合）。
  - `§7.2`（`c-07-2`）：大规模分布式训练：ZeRO-1/2/3（FSDP2）与 3D（TP/PP/DP）/ CP / MoE EP 并行显存与通信账本。
  - `§7.3`（`c-07-3`）：数据工程（7 级清洗漏斗、MinHash+LSH、去污染）、合成数据飞轮与 Chinchilla Scaling Law / Over-training。
  - `§7.4`（`c-07-4`）：前沿架构与推理加速深水区：DeepSeek MLA（含矩阵吸收）、Muon 优化器、MoE 无辅助损失均衡、AWQ/GPTQ/SmoothQuant/FP8、Continuous Batching / Chunked Prefill / 投机解码 / PD 分离。
  - `§7.5`（`c-07-5`）：MiniMind → 工业框架迁移对照表、主流 Benchmark 矩阵与 **10 道大厂高频 PyTorch 手撕代码题**（可折叠 `.drill-solution` 标答与复杂度分析，`ast.parse` 10/10 通过）。
- **新增 4 台工业系统铜版全景 SVG 交互仪器**（[src/labs-v10.js](src/labs-v10.js)，`19 → 23` 台，首页 `3 + 4×5` 满格零孤行，`#/labs` 6 阶段且 Stage VI 为 `2×2` 满行）：
  - `Lab 20 · FIG. L20`（`flash-attn`）：FlashAttention 4×4 SRAM 分块 + Online Softmax + 4 款 GPU 双对数 Roofline 屋顶线。
  - `Lab 21 · FIG. L21`（`parallel-3d`）：DDP / ZeRO-1/2/3 / 3D / EP 单卡静态显存分片与集合通信脉冲。
  - `Lab 22 · FIG. L22`（`scaling-law`）：Chinchilla IsoFLOPs U 型曲线 + 7 级数据清洗漏斗。
  - `Lab 23 · FIG. L23`（`spec-decode`）：无损投机解码 Draft+Verify 模拟器 + Static / Continuous / PD 分离甘特图。
- 产物：`index-uf9wu_Tl.js`（`2,006.79 kB` / `662.98 kB gzip`）、`index-CsRG3CU-.css`（`164.58 kB` / `27.53 kB gzip`）；全书 `37` 篇 `~303k` 字、`49` 张 Mermaid（0 降级）、`23` 处正文直嵌、`0` 裸 `$`；`102/102` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `099977ac175aed92ad7c089bb4fe4b5f12c9a243f5d956b1a8a569e2fe52ed1c`。

## 2026-12-08 V9.0.1 公开开源推广与 README 导览（Apache-2.0 · `PUBLIC`）

- 地址：<https://carljings.top/minimind/?v=9.0.1> · GitHub：<https://github.com/carljings/minimind-site>（已设为公开仓）。
- 当前版本：`/var/www/minimind/releases/20261208-1526-v9.0.1/`（保留 `20261208-1519-v9.0`、`20261208-1441-v8.2` 等历史版本可一键回滚）。
- 贴合瑞士科学铜版双主题与严格 CSP（零内联样式/事件），补齐站群统一开源推广体验：
  - 顶部 60px Masthead 新增轻量 GitHub「`开源 · Star`」直达胶囊（移动端导航栏追加 `★ 开源`）。
  - 首页底部与阅读页章节底部（`#/read/*`）新增瑞士铜版双细线开源支持卡（`.oss-card.has-reg-marks`），展示 `github.com/carljings/minimind-site`，提供「点亮 Star ⭐」与「关注 `@carljings` ❤️」直达按钮并致谢上游 `jingyaogong/minimind`（Apache-2.0）。
  - 页脚补充 `开源 · Star` / `@carljings` / `上游 MiniMind` 外链；仓库根目录 `README.md` 顶部新增 V9.0 交互式学习站导览与本地启动命令（保留完整上游 README）。
- 产物：`index-DY7yiZps.js`（`1,671.46 kB` / `526.42 kB gzip`）、`index-Cu__AlSv.css`（`162.49 kB` / `27.15 kB gzip`）；`102/102` `sha256sum -c` 通过，`0` 个 `._*`，`index.html` SHA-256 `a51203181caaa99d87577890343ba55e9c43b90dfb63a4ed270c6a4a913c64c2`；`ymq-h5` / `earthcore` / Nginx 哈希零变化。

## 2026-12-08 V9.0 旗舰版：Distill.pub 正文原位直嵌 + 课程顺理 + 4 台新仪器（`19` Labs / `40` 铜版 Mermaid）

- 地址：<https://carljings.top/minimind/?v=9.0> · <https://carljings.top/minimind/?v=9.0#/labs> · <https://carljings.top/minimind/?v=9.0#/read/c-02-0>。
- 当前版本：`/var/www/minimind/releases/20261208-1519-v9.0/`（保留 `20261208-1441-v8.2`、`20261208-1415-v8.1`、`20261208-1217-v8.0`、`20261208-1134-v7.1`、`20261208-1121-v7.0`、`20261208-1039-v6.4` 可一键回滚）。
- **新增 4 台瑞士铜版全景 SVG 交互仪器**（新增 [src/labs-v9.js](src/labs-v9.js)，全站 **`15 → 19` 台**，首页聚焦 `3` + 紧凑 **`4×4 = 16`** 满格零孤行）：
  - `Lab 16 · FIG. L16`（`#/lab/chat-template`）：Chat Template & Tool Call 控制符拼装器（100% 实测自 `model/tokenizer.json` `#1/#2/#21–#26` 原子 ID + Observation Mask 斜纹 `−100` 屏蔽 + 长词元流自动双行语义折行）。
  - `Lab 17 · FIG. L17`（`#/lab/lora`）：LoRA 低秩旁路与参数压缩仪（真实 GQA `768/384` 维度、精确可训练参数占比 + 推理期零延迟权重合并切换）。
  - `Lab 18 · FIG. L18`（`#/lab/paged-attn`）：vLLM PagedAttention 显存分页与 Prefix Caching（`64 tok/block`、`24` 物理块、连续预留碎片率对比）。
  - `Lab 19 · FIG. L19`（`#/lab/vram-budget`）：训练与推理显存账本堆积仪（4 模型 / 4 卡型 / 量化精度 / AdamW 堆积塔与 OOM 红线）。
- **逻辑顺序顺理（零断链）**：
  - `#/labs` 目录按 **5 大真实教学阶段**（`core 5` / `pretrain 3` / `sft 3` / `align 2` / `inference 6`）分组并新增阶段筛选按钮（保留 `L01–L19` 与 `#/lab/<id>` 路由）。
  - **Part 02** 顺理为 `§2.1→§2.7`（原 `§2.0` 归位 `§2.2`，`id: c-02-0` 等全部不变）；**Part 04** 顺理为 `§4.5 Agentic RLVR`（`c-04-6`）紧接 `GRPO/CISPO`，`§4.6 LoRA 与蒸馏`（`c-04-5`）收官；同步更新全书及 [src/labs-transformer.js](src/labs-transformer.js) 跨章引用，`61/61` 旧 `n-*` 重定向完整保留。
- **全站目录/侧栏/正文三层实验直达 + Distill.pub 原位直嵌**：
  - 首页 `3×2` 卡片新增 `.ch-lab-pill`（`32/32`），阅读器左目录新增 `.nav-lab-pill`（`32/32`），阅读器顶栏支持多实验 `labs: [...]` 卡片行（补齐原缺失的 `§3.5`，为 `c-01-3/c-03-2/c-03-4/c-03-5/c-05-4/c-06-3` 补全行内 `#/lab/` 链接）。
  - 新增 `:::lab <id> | <caption>` Markdown 指令（`DOMPurify` 白名单 + `IntersectionObserver` 懒挂载 + 折叠按钮 + `宽屏独立打开 ↗` + 路由销毁清理），在全书关键叙事节点植入 **19 处**正文直嵌（覆盖 18 台独立仪器，`colab-run` 保持横幅/独立入口）；阅读器宽舞台升级为 `890px`（正文限制 `760px`，内嵌仪器满宽 `830px` 零横向滚动条），移动端 `.inst-seg` / `.katex-display` 内部平滑横滑零页面溢出。
  - 全书 **40 张 Mermaid 流程图**统一装裱进 `.mermaid-plate.has-reg-marks` 铜版图框（自动编号 `FIG. X.Y.Z`、点阵纸底、双细线框、四角 `+` 准星、45° 底角斜纹）。
- **产物体积与校验**：
  - `index-Frer_D7m.js`：`1,668.64 kB`（`525.31 kB gzip`）；`index-BAl7OiI4.css`：`159.78 kB`（`26.87 kB gzip`）；`32` 篇章节 `~216k` 字，原 `学习笔记.md` 零改动。
  - `102/102` 文件 `sha256sum -c` 通过，`0` 个 `._*` 文件；`index.html` SHA-256 `ee13e57e8d16dd2b3624d895c838d670fea329ec9fa15963f6fdf5de4c1abba5`；`ymq-h5` / `earthcore` / Nginx 配置哈希零变化。

## 2026-12-08 V8.2 补全 Transformer 基础架构、QKV 手算与多头注意力（`§2.0` + `Lab 13–15`）

- 地址：<https://carljings.top/minimind/?v=8.2#/read/c-02-0> · <https://carljings.top/minimind/?v=8.2#/labs>。
- 当前版本：`/var/www/minimind/releases/20261208-1441-v8.2/`（保留 `20261208-1415-v8.1`、`20261208-1217-v8.0`、`20261208-1134-v7.1`、`20261208-1121-v7.0`、`20261208-1039-v6.4` 可一键回滚）。
- **新增独立基础精编章节 `§2.0`**（[chapters/02-pretrain/c-02-0.md](chapters/02-pretrain/c-02-0.md)，全书 `31 → 32` 篇、`~215k` 字，保留 `§2.1–2.6` 编号零断链、`61/61` 旧 `n-*` 重定向完整）：
  - RNN 串行瓶颈 → Self-Attention `O(1)` 直连；2017 三大家族（Encoder-Decoder / Encoder-Only / Decoder-Only）与 6 处零件换代；
  - Embedding 与 **RoPE 相对位置旋转推导**（`⟨R(m)q, R(n)k⟩ = qᵀ R(n−m) k`，`(5,2)/(8,5)/(12,9)` 点积恒为 `0.500969`）；
  - **Self-Attention 与 Q / K / V 完整 4 维数字手算**（`W_q/W_k/W_v` 破除 `x·xᵀ` 对称性，`吃 3.32 > 苹果 3.04`，`Softmax = [10.0%, 15.8%, 39.7%, 34.5%]`）；
  - **`÷ √d_k` 方差推导**（`Var(q·k) = d_k`）与饱和梯度对比；
  - **多头注意力（MHA / GQA / MQA / MLA）与 `Concat + o_proj (W_o)` 跨头融合**、残差流与 SwiGLU FFN 精确参数账本（单层 `7,374,528`：Attn `24.0%` / SwiGLU `76.0%`，总计 `63.912M`）+ 3 张 Mermaid 图 + 5 道自测题；并在 [c-02-2.md](chapters/02-pretrain/c-02-2.md) 顶部建立双向导读衔接。
- **新增 3 台瑞士铜版全景 SVG 交互仪器**（新增 [src/labs-transformer.js](src/labs-transformer.js)，全站 `12 → 15` 台，`#/labs` 正好 **`5×3` 满行等高 `224.61px`**，首页 `3 + 4×3` 满行，保留 `Lab 01–12` 原编号零断链）：
  - `Lab 13 · FIG. L13`（`#/lab/transformer`）：3 Tab —— **Decoder Block 全解剖**（Pre-Norm vs Post-Norm 残差高速路 + SwiGLU 双支路 + 参数占比条）、**三大家族与 2017→2026 演进**、**RoPE 二维旋转相位**（3 单位圆盘 + `m/n` 滑杆 + `同时平移 m+3, n+3` 验证点积不变）。
  - `Lab 14 · FIG. L14`（`#/lab/qkv`）：**Q / K / V 矩阵投影与缩放点积手算**（5 段 4 维精确算术管线 + 独立 `W_q/W_k/W_v` vs 对称 `x·xᵀ` 对照 + `÷ √d_k` 开关与模拟维度 `d_k ∈ {4..256}` 饱和警报）。
  - `Lab 15 · FIG. L15`（`#/lab/mha-gqa`）：**多头注意力 MHA · GQA · MQA**（`768→8×96` 切片、`repeat_kv` 共享映射、Query=「它」4 组代表头弧线叠加 / 单头聚焦、`Concat + W_o` 交叉融合网 + `32K` KV 显存实算 `768 / 384 / 96 MiB`）。
- **产物体积与校验**：
  - `index-B5csbHUF.js`：`1,606.82 kB`（`507.68 kB gzip`，较 V7.0 Three.js 仍小 `−238 kB`）；`index-CZKcqxRB.css`：`150.63 kB`（`25.65 kB gzip`）。
  - `102/102` 文件 `sha256sum -c` 通过，`0` 个 `._*` 文件；`index.html` SHA-256 `821c7504c014a5aa0341cfc63fc4dcbaf61c5ad40f35bd6c0899a59ee893d4ae`；`ymq-h5` / `earthcore` / Nginx 配置哈希零变化。

## 2026-12-08 V8.1 交互实验室全面升级「瑞士科学铜版全景 SVG 仪器」

- 地址：<https://carljings.top/minimind/#/labs>（强刷可用 <https://carljings.top/minimind/?v=8.1#/labs>）。
- 当前版本：`/var/www/minimind/releases/20261208-1415-v8.1/`（保留 `20261208-1217-v8.0`、`20261208-1134-v7.1`、`20261208-1121-v7.0`、`20261208-1039-v6.4` 可一键回滚）。
- **共享铜版基板与脉冲引擎**（新增 [src/svg-plate.js](src/svg-plate.js)）：统一双细线印刷框、四角 `+` 十字准星、45° 铜版斜纹、点阵纸底与 `getPointAtLength` rAF 沿路径脉冲（零内联事件、严格 CSP 兼容、支持 `Ⅱ 脉冲` 暂停与 `prefers-reduced-motion`）。
- **目录页与单页快切栏**（[src/main.js](src/main.js)、[src/styles/interactive.css](src/styles/interactive.css)）：`#/labs` 升级为 `4×3` 等高双线科学标本卡（`FIG. L01–L12`，`12` 枚微缩 SVG 拓扑徽章，`224.61px` 全行等高）；单页实验头改为期刊双规线标题 + 12 实验横向快切胶囊。
- **全部 12 台实验仪器重构**（[src/labs.js](src/labs.js)、[src/labs-v6.js](src/labs-v6.js)、[src/training-view.js](src/training-view.js)，全改为原地局部刷新，滑杆拖动 60 FPS 无失焦）：
  - `FIG. L01` Token 拆解：字符→UTF-8 字节→BPE 合并→整段还原 4 列贝塞尔连线 + 特殊标记 `added_tokens` 顶部原子直通弧 + 悬停联动明细账本（100% 实测自 `model/tokenizer.json`）。
  - `FIG. L02` 训练闭环：8 步前向（`01→06`）/ 反向（`07→08`）双轨闭环电路 + 张量微图 + 8 槽梯度累积条（`#868`）+ 源码节选直链。
  - `FIG. L03` 因果注意力：`N×N` 下三角斜纹掩码矩阵 × 贝塞尔因果弧视场 × Softmax 柱联动，支持 `√d_k` 锐度滑杆 `τ` 与自动扫描。
  - `FIG. L04` SFT 掩码：14 格错位 1 格对角走廊（`x[:-1] → y[1:]`）+ `−100` 梯度闸门与反弹波纹火花 + 实时监督占比尺。
  - `FIG. L05` KV Cache：Prefill / Decode 双轨跳过前向 + 历史 K/V 绿色回读弧 + `O(n)` vs `O(n²)` 实时曲线 + GQA/MHA 显存标尺（`32K → 384/768 MiB`）。
  - `FIG. L06` 采样解码：五段过滤漏斗（原始 Logit → 惩罚 `÷T` 交叉重排 → Top-K 闸门 → Top-P 累计核柱 → 重归一化分布 + `🎲 按分布抽样一次` 现场抽样与记录带）。
  - `FIG. L07` 学习率调度：Warmup + 余弦退火可拖拽曲线 + 实时 **`cos(θ)` 相位单位圆**（投影直观演示余弦退火来源，含 `#866/#960` 1-based 对齐）。
  - `FIG. L08` DPO 偏好拉推：隐式奖励拔河拓扑（含上半区双降警报）× 损失/梯度双曲线与动态切线斜率 `−σ(−m)` + PR `#829` 成对掩码对照。
  - `FIG. L09` RL 算法对照：实时 `G=6` 组内相对优势桑基（拖动 6 条得分实时变形，`σ=0` 零梯度印章）× Token 级 `rₜ` / CISPO `ε≤5.0` / GSPO 序列几何平均 `sᵢ` 示波器。
  - `FIG. L10` Qwen4 混合架构：可点击 40 层 3:1 全脊柱（`L2 Engram ~20.5B` + QSA 检索弧）× `32×8` 256 专家 Top-8 扇形路由 × 1M 上下文显存双曲线与 `reasoning_effort` 预算尺。
  - `FIG. L11` Colab 实训回放：双曲线交互图表嵌入铜版双线框、点阵底、四角准星与防遮挡浮动提示胶囊（自动避让 `clip = 1.0` 等参考线文字）。
  - `FIG. L12` 开源前沿图谱：全景散点 + 自动计算 **Pareto 效率前沿** + 气泡/文字双重碰撞避让 + 右侧 SVG 模型标本卡（整词折行）+ 可排序 19 模型明细表。
- **产物体积与校验**：
  - `index-Ae-vGBln.js`：`1,512.39 kB`（`476.81 kB gzip`，较 V7.0 Three.js 仍小 `−333 kB`）；`index-Mg26fAUY.css`：`150.36 kB`（`25.62 kB gzip`）。
  - `102/102` 文件 `sha256sum -c` 通过，`0` 个 `._*` 文件；`index.html` SHA-256 `6c39617136a544fd67e5b3403b942fe6ea0e85baae61094993ff766128e35d0a`；`ymq-h5` / `earthcore` / Nginx 配置哈希零变化。

## 2026-12-08 V8.0「瑞士科学铜版仪器」全景 SVG 升级（Antigravity × Claude Opus 5.5 联合评审定稿）

- 地址：<https://carljings.top/minimind/>（强刷可用 <https://carljings.top/minimind/?v=8.0>）。
- 当前版本：`/var/www/minimind/releases/20261208-1217-v8.0/`（保留 `20261208-1134-v7.1`、`20261208-1121-v7.0`、`20261208-1039-v6.4` 可一键回滚）。
- **打破旧版「左文右卡」**：
  - 上半部改为紧凑双栏杂志报头（`EDITION 8.0`），标题中 **`Token`** 采用真实 BPE 活字下标（`To #1671 · k #110 · en #327`，悬停像金属活字般微裂展开）。
  - 下半部拆掉外层玻璃盒，将 **`viewBox="0 0 1200 410"` 全宽铜版 SVG 交互仪器（`FIG. 01A–D`）** 直接「印在暖象牙/暖炭黑纸面上」，一屏完整呈现；移动端 `390×844` 保留同一份精密 SVG，通过 `scroll-snap` + 右缘渐隐提示内部横滑（页面零横向溢出）。
- **统一视觉语言 + 四种精准拓扑变形**（[src/neural-scene.js](src/neural-scene.js)，共享准星 `+`、45° 铜版斜纹、渐变色值与 `requestAnimationFrame` `getPointAtLength` 墨水脉冲）：
  - `FIG. 01A` `Pretrain · 自回归`：6 段连续水平管线（活字 + 12 格向量热力指纹 → 贝塞尔因果注意力弧，悬停任意词实时重绘并压暗其余段 `0.25` → 随深度增厚的 `L1–L8` 残差流脊柱抽头 → `lm_head` Top-6 + 长尾扇形投影 → 实时 Softmax 柱 + 温度滑杆 `T ∈ [0.1, 2.0]` 与 Shannon 熵 `H` + 4% 最小条长保底 → `TOP-1` 活字出口 + **顶部自回归大回环弧**），支持点击任意候选词沿大弧飞回入口走 **3 层真实 BPE 分叉树续写**。
  - `FIG. 01B` `SFT · −100 闸门`：同坐标双向流，独立前向青轨穿透 12 格真实 ChatML 序列，左侧 6 格覆盖铜版 45° 斜纹罩，独立反向橙红梯度轨撞上 `−100` 闸门墙并触发波纹截断；底部 `83.6% / 16.4%` Colab T4 实测失衡比例尺。
  - `FIG. 01C` `RLHF · GRPO 桑基`：`1→6` 扇形分叉桑基流 + `μ = +0.50, σ = 1.71` 水平虚线基线 + 双向优势条 + 仅 **1 条** 顶部虚线 `π_ref` KL 约束弦（悬停聚焦单条轨迹）。
  - `FIG. 01D` `Qwen4 · 3:1 混合`：40 层脊柱（`30` 刻度点 + 放大展开 `L1–L4` 完整周期 + `L2 Engram ~20.5B` 抽头 + `10` 条琥珀 QSA 检索弧）+ 右侧 `16×16` 256 专家点阵与 **8 束** 线宽 ∝ gate 权重的路由扇形（点击「换词重路由 ↻」实时切换）。
- **全站 3 处铜版印刷 Motif**：
  1. 纸面四角 `6px` 印刷十字准星 `+`、角落 45° 铜版斜纹与全局 `FIG. 01–08` 图号体系。
  2. `3×2` 六大篇卡片升级为**双细线科学标本卡**（`FIG. 02–07`、超大衬线篇号 `01–06`、6 枚同源微缩 SVG 拓扑流线，6 卡亚像素等高 `384 × 459.69px`）。
  3. 阅读页升级为**期刊通栏双规线章节头**（`§X.Y` 大衬线节号）+ 正文左侧 **`2px` 垂直注墨流线**（`.prose-conductor`，随阅读滚动实时向下填充）。
- **验收与数据诚实校验**：
  - 所有 Token ID / UTF-8 字节实测自 `model/tokenizer.json`（`V=6,400`）；Attention 权重与原始 logits 底部显式脚注为教学校准示意值；主 JS `1,403.17 kB`（`454.06 kB gzip`，较 Three.js 时期仍小 `−442 kB`）。
  - 102 个文件 `sha256sum -c` 全量核验通过，`index.html` SHA-256 `ff9590f1b9a36c96d2d96b36f28183f2155b90315d006392f690d22d3bf9c40f`；`ymq-h5` / `earthcore` / Nginx 配置哈希零变动；本地 + 现网 `https://carljings.top/minimind/?v=8.0` 复检 0 控制台/SVG/CSP/页面报错、0 失败请求。

## 2026-12-08 V7.1 首页 `PLATE 01` 替换为交互式 2D 真实数据流图解

- 地址：<https://carljings.top/minimind/>（强刷可用 <https://carljings.top/minimind/?v=7.1>）。
- 当前版本：`/var/www/minimind/releases/20261208-1134-v7.1/`（保留 `20261208-1121-v7.0`、`20261208-1039-v6.4` 可随时回滚）。
- 将抽象 CNN 风格 Three.js 3D 线框（[src/neural-scene.js](src/neural-scene.js)）重构为 **4 态交互式 2D 真实数据流图解（`.df-widget`）**，支持分步点击、`▶ 逐步演示` 自动播放与深浅双主题：
  - `Pretrain`：可切换 3 个真实句子（`中国的首都是` / `你好` / `大模型的原理是`），展示实测自 `model/tokenizer.json` 的真实 BPE Token ID（含贪心合并 `首`+`都是` 现象）、Embedding 维度 `[1, L] → [1, L, 768]`、`L1–L8` Transformer 扫描动画及 Top-4 候选词概率条（`北京 #5412 72%` 等，标注教学示意）。
  - `SFT 掩码`：12 格完整单轮 ChatML 序列（`<s> user 你好 </s> <s> asst 我是AI助手。</s>`），对比 `input_ids` 与 `labels` 的 `−100 跳过` 灰纹遮罩 / `✓ 算分` 绿色区域，附 Colab T4 实测 `83.6% / 16.4%` 监督占比条。
  - `RLHF · GRPO`：以 Colab 实训题 `6511 − 6758 = ?` 展示 `G=6` 并行采样与精确组内相对优势（`μ=+0.50, σ≈1.71, unbiased=False`）双向拉优压劣条。
  - `Qwen4 3:1`：40 层 `3:1` 混合堆叠（`30` `GatedDeltaNet` + `10` `QSA` + `L2 ~20.5B Engram`）与 `256` 专家点阵（点亮 Top-8，支持「换词重路由 ↻」）。
- 移除 Three.js 主包引用后，主 JS 体积从 **`1,845.22 kB` 降至 `1,358.58 kB`（−486.6 kB / −26.4%，gzip `566.08 → 441.52 kB`）**；102 个文件 `sha256sum -c` 全量核验通过，`index.html` SHA-256 `3ac730fa95b344544936e9d8fde8683fdad757d2d1bf3fbe3a3da69f7dd0b451`。本地与现网 `https://carljings.top/minimind/?v=7.1` 复检 0 错误、0 CSP 违规、4 个 Tab 与 `390×844` 移动端零溢出。

## 2026-12-08 V7.0 全站样式、章节排版与内容体系整体重构

- 地址：<https://carljings.top/minimind/>（强刷可用 <https://carljings.top/minimind/?v=7.0>）。
- 当前版本：`/var/www/minimind/releases/20261208-1121-v7.0/`（保留 `20261208-1039-v6.4` 及更早版本可一键回滚）。
- **内容体系重构（61 篇碎散旧节 → 6 大篇 31 篇均衡精编，~206k 字）**：
  - 根目录 `学习笔记.md` 保持 **100% 只读零改动**（`git diff` 为空，仅复制脱敏版至 `public/learning-notes.md` 供下载）；移除已弃用的 `extra-chapters/`（完整留存于 Git tag `v6.4`）。
  - 新增 `learning-site/chapters/{01-foundations,02-pretrain,03-sft,04-rlhf,05-inference,06-frontier}/c-XX-Y.md` 31 篇「直觉类比 + 工程源码/手算」双轨教程（单篇纯文本 `4,808`–`10,701` 字，零碎片短节、零裸 `$` LaTeX、统一语义 Callout 与 `KEY TAKEAWAYS`），内含 **37 张 Mermaid 流程图/时序图**与 **8 张高清配图**（含 3 张暖象牙/炭黑双主题 SVG）。
  - 全部 **61/61** 条历史 `#/read/n-*` 链接通过 `legacyRedirects` 自动 `replaceState` 跳转至对应 V7 章节（附顶部提示条），并自动迁移 `localStorage` 旧版已读进度与上次阅读位置。
- **视觉与架构重构（Modern Technical Publication / Editorial Specimen）**：
  - 默认浅色「暖象牙纸面」（`#faf8f4` / `#155e63` 深青 / `#b5542d` 陶土 / `#2d6a4f` 森绿）+ 深色「暖炭黑」（`#111315` / `#5ec4be` 翡翠青 / `#e38b5d` 琥珀陶 / `#6ec498` 柔绿），100% 本地 OFL 字体。
  - 将 8 个历史 CSS 文件（`style.css`、`labs-v2.css`、`motion-v3.css`、`light-theme.css`、`theme-controls.css`、`v5-extras.css`、`v6-redesign.css`、`neural-scene.css`）整合重构为 `src/styles/{tokens,base,layout,reader,interactive}.css` **5 个模块**（构建产物 `126.33 kB` / `21.73 kB gzip`）。
  - 全站切换为 60px 粘性顶栏 + 杂志风 Hero（2 行衬线主标题 + 右侧 `PLATE 01` 3D 标本框）+ 对称 **`3×2` 六大篇卡片**（含直达小节链接与进度条）+ **`3` 聚焦 + 等高 `3×3` 紧凑实验卡**；阅读页升级为 **Distill 三栏学术排版**（`256px` 左可折叠目录 + `720px` 正文 + `196px` 右 TOC 滚动追踪），新增 **`⌘K` 全文搜索弹窗**（支持旧 `n-*`/`§` 检索）与**站内图片灯箱**。
  - 全部 12 个交互实验室、Colab Tesla T4 飞行记录仪（`#/training`）、Three.js 4 态 3D 场景与 22 文件 Python 源码浏览器完整保留并同步 V7 配色与新章节链接；修复 `index.html` 子路径脚本 `./theme-init.js`（消除 `/theme-init.js` 404）。
- **构建、部署与双端验收**：
  - 102 个构建文件在 `ymq` 上经 `sha256sum -c` **102/102** 全量核验通过后原子切换（`0` 个 `._*` 文件），`index.html` SHA-256 `eae642b593b34450f7c5e0e9bbec1deed1ec389eeb3f830ca4b271c8aa87ee07`；相邻站点 `ymq-h5`（`4d915be5...`）、`earthcore`（`8ba66baa...`）与 Nginx 配置（`fde49f08...`）哈希零变动。
  - 本地预览 + 现网 `https://carljings.top/minimind/?v=7.0` 浏览器验收通过：**31/31 篇章节、37/37 张 Mermaid SVG 零解析失败**、8/8 插图 HTTP 200、本地字体与 `./theme-init.js` HTTP 200、移动端 `390×844` 零横向溢出、0 控制台错误、0 CSP 违规、0 失败请求。

## 2026-12-08 V6.4 新增「07 推理引擎与 vLLM 原理」（§22.1–§22.5）

- 地址：<https://carljings.top/minimind/#/read/n-22-1>（强刷可用 <https://carljings.top/minimind/?v=6.4>）。
- 当前版本：`/var/www/minimind/releases/20261208-1039-v6.4/`（保留 `20261206-2246-v6.3` 及更早版本可回滚）。
- 保持原 `学习笔记.md` 零改动，通过 `extra-chapters/vllm-inference.md` 接入 **5 篇独立阅读笔记（`§22.1`–`§22.5` / `n-22-1`–`n-22-5`）**，全站 `56 → 61 篇`、`7 → 8 个`分组（`07 推理 · vLLM`，原 `reference` 顺延为 `08`）：
  - 新增 `4` 张 200 DPI 原理配图（`notes_images/vllm_fig5~8*.png`）与 `6` 张 Mermaid 流程图（`n-22-1..4` 各 1 张，`n-22-5` 2 张），深/浅双主题自适应浅底圆角相框。
  - 首页第 7 张卡片 `course-inference` 在桌面端横跨 3 列全宽（`1293.98px`，避免 3 列网格孤行），顶部链路新增 `07 vLLM 推理`，各篇联动现有交互实验（`tokens` / `qwen4` / `sampling` / `cache`）。
- 102 个构建文件（`dist/` `8.2M`）在服务器 `sha256sum -c` 全量核验通过后原子切换，`index.html` 哈希 `da60c8329732dac8d5fbdd8f39f022d244901e51bcb9e27bc0c8a9b497a529c3`；`/`（`4d915be5...`）、`/earthcore/`（`8ba66baa...`）与 Nginx 配置（`fde49f08...`）发布前后哈希完全一致。本地预览（含深浅双主题、`390×844` 移动端零横向溢出）及公网 `https://carljings.top/minimind/?v=6.4` 浏览器复检均 0 控制台错误、0 失败请求、4/4 PNG HTTP 200、6/6 Mermaid SVG 正常渲染。

## 2026-12-06 V6.3 Colab 真实训练实录「GPU 飞行记录仪」升级

- 地址：<https://carljings.top/minimind/#/training>（Lab 11 <https://carljings.top/minimind/#/lab/colab-run> 同步升级；强刷可用 <https://carljings.top/minimind/?v=6.3#/training>）。
- 当前版本：`/var/www/minimind/releases/20261206-2246-v6.3/`（保留 `20261206-2223-v6.2`、`20261206-2211-v6.1`、`20261206-2152-v6`、`20261206-2026-v5`、`20260909-1404-v4` 可回滚）。
- 仅改动 `src/training-view.js` 与 `src/v6-redesign.css`，100% 复用 `public/data/training-run.json` 真实 Tesla T4 实测数据（零伪造、原 `学习笔记.md` 零改动、零 `eval`/内联事件）：
  - **顶部 GPU 飞行甲板**：旋转 `T4` 状态环（回放时加速）、15.0 min (`899.5s`) 按实测耗时比例切分的 4 阶段交互时间轴与同步播放头（直观展示 RLVR 占 64.9%）、动态显存仪表条（`3.04 / 2.56 / 3.76 / 9.20 GiB`）。
  - **4 阶段 Sparkline 切换卡**：内嵌真实迷你曲线、阶段色系与核心指标变化。
  - **零闪烁步进控制台 + 实时 Colab 终端日志流**：`▶ 回放`、`✦ 全程连播`（4 阶段自动衔接）、`1×/2×/4×` 倍速、步进滑块、里程碑快跳胶囊与解说条。
  - **全量实测指标 SVG 图表**：渐变面积填充、虚线幽灵全轨、脉冲当前点、双图同步光标悬停/拖动擦洗、智能避遮挡浮动提示胶囊，并解锁此前未展示的 `PPL (7,315→326)`、`LR 调度`、`吞吐 tok/s`、SFT `Grad Norm 冲击 (65.3→3.3)`、DPO `r_chosen vs r_rejected` 奖励差带与 `滑动胜率`、RLVR `KL_ref` / `生成长度` / `adv_std (Step 15 σ=0)`。
  - **四阶段专属交互剧场**：Pretrain `Step 0/90/180` 语义高亮与逐字解码回放；SFT `16.4% / 83.6%` 掩码分布条与 17× `Attendance` 崩塌对照；DPO 实时隐式奖励拔河条与中英文 LCS 逐词 diff 高亮；RLVR 同批次 `Token vs GSPO` 比率漂移赛跑条（Step 11 单步 `16.0×` 尖峰）与 **Agent 多轮工具调用剧场**（首次展示 `eval_before` / `eval_after` 真实翻盘 `6511−6758 → −247`）。
- 98 个文件服务器 `sha256sum -c` 全量核验通过，`index.html` 哈希 `566b2c36973dcef76fd2f084034269e41d63ff8bc393df5d263f46b870aab38b`；`/` 与 `/earthcore/` 发布前后哈希一致，Nginx 未改动。本地 13/13 全量回归 + 深度交互测试 + 公网严格 CSP Playwright 复检均零报错通过，双主题及 390px 移动端截图已人工复核。

## 2026-12-06 V6.2 全球开源模型前沿新鲜度升级（AA v5.0.2）

- 地址：<https://carljings.top/minimind/>（强刷可用 <https://carljings.top/minimind/?v=6.2>）。
- 当前版本：`/var/www/minimind/releases/20261206-2223-v6.2/`（保留 `20261206-2211-v6.1`、`20261206-2152-v6`、`20261206-2026-v5`、`20260909-1404-v4` 可回滚）。
- 新增 **`§20.5`（`#/read/n-20-5`）**：基于 2026-12-06 实时访问 `artificialanalysis.ai` 采集的 Intelligence Index `v5.0.2` 榜单，收录 Top 10 截图核验表、#11–20 亮点模型、闭源天花板参照（`Claude Fable 5.2 (Max) 65`、`GPT-6.2 Astra 62`、`Gemini 4 Neon 62`）与 5 条 2026-12 训练/架构共识（超稀疏 MoE 2.9–6.5% 激活、1M 混合/稀疏注意力、N-gram/Engram 内存表、后训练 RL Scaling 与 R3 vs GSPO 路由漂移、协议分层）；全站 `55 → 56 篇`，分组 `05` 更新为 `2026-12 前沿开源全景`（侧栏 `前沿 · 千问4`）。
- 新增 **`Lab 12 frontier`（`#/lab/frontier`）**：19 款开源模型交互式 SVG 气泡散点图（4 种 X 轴：`激活参数 / 总参数 / 混合单价 / 单任务耗时`、4 组筛选芯片、闭源参照虚线、双遍 SVG 渲染与 `.svg-lbl-halo` 文本光晕避遮挡、详情卡与右侧按钮排序明细表）；全站 `11 → 12 个`实验。
- 首页实验区改为 **3 张聚焦卡（`09`、`10`、`12`）+ 精确 `3×3` 紧凑网格（9 个实验）**；更新 `§20.1` `Qwen3.8-Flash-Next` 拆解（`~176B = 125B MoE 骨干 + ~51B N-gram 表，~6B 激活`）；为 `§9`、`§10` 增加非侵入式新鲜度跳转提示条（直达 `§20.5` / `Lab 12`）；原 `学习笔记.md` 保持只读未改动。
- 98 个文件服务器 `sha256sum -c` 全量核验通过，`index.html` 哈希 `271b28af9b77d46fbb86493adf234d2274f2c111d2a323746d5c9cdbb4141302`；Nginx 未改动。本地 Playwright 13/13 项回归（含 390px 19 路由零横向溢出）与标签避让优化后公网严格 CSP Playwright 复检均零报错通过，公网 `Lab 12` 浅色截图视觉复核通过。

## 2026-12-06 V6.1 全站 55 篇章节评审勘误

- 当前版本：`/var/www/minimind/releases/20261206-2211-v6.1/`（保留 `20261206-2152-v6`、`20261206-2026-v5`、`20260909-1404-v4` 可回滚）。
- 修正 4 处参数/口径不精确：`§19.1` LoRA 默认 `lora_rank=16`、Agentic RL 默认 `G=4`、PPO 精确默认超参（`ε=0.2, γ=1.0, λ=0.95, kl=0.02`）、`§19.5` LoRA 维度改写为无歧义 `in_features → rank → out_features`、`Lab 07` DPO 预设 `1e-8 → 4e-8`、`§20.2` 复用 `§18.2` 实测 `Qwen3.8-27B` 参数（`27.78B` / `64 层` / `5,120` / `248,320` / `48 GatedDeltaNet + 16 完整 Gated Attn`）。
- 保持原 `学习笔记.md` 只读，为 `§12`、`§15.5`、`§15.6`、`§15.9`、`§15.10` 增加非侵入式 `.sync-diff-note` 上游同步/口径提示条，并区分非千问分组的 `.historical-note` 文案。
- 98 个文件服务器 `sha256sum -c` 全量核验通过，`index.html` 哈希 `e1eb310f7a07a7427386e45e0c5416c2ffd8f91efb105824a496fa604ccbadb7`；Nginx 未改动。

## 2026-12-06 V6 RLHF 全家桶、Qwen4 训练全景与 Colab 真实四阶段实训

- 地址：<https://carljings.top/minimind/>（强刷可用 <https://carljings.top/minimind/?v=6>）。
- 当前版本：`/var/www/minimind/releases/20261206-2152-v6/`；上一版 `20261206-2026-v5` 与 `20260909-1404-v4` 完整保留可随时一键回滚。
- **原稿只读 + 12 篇新增深度章节（43 → 55 篇）**：`学习笔记.md` 与 `trainer/train_tokenizer.py` 153 行中文注释零改动；通过 `extra-chapters/{rlhf,qwen4,colab}.md` 在构建期合入：
  - `§19.1–§19.6` RLHF 与后训练全家桶（SFT 天花板、4 模型 PPO/GAE/k3 KL/DDP 防死锁、DPO 推导与 `#829`、GRPO vs CISPO 与 `#886`、知识蒸馏/On-Policy/LoRA、Agentic RL 多轮 Observation Mask 与 `#952`）；
  - `§20.1–§20.4` Qwen3.8 → Qwen4 训练全景（`Qwen4-Max` 2.4T 与开源 `Qwen4-35B-A3B` 3:1 混合注意力、256 专家 top-8、Layer-2 `~20.5B` Engram 表、MTP、4 路 HyperConnection、Qwen 自研序列级 GSPO `arXiv:2507.18071`）；
  - `§21.1–§21.2` Google Colab GPU 实训指南与四阶段实测复盘。
- **首屏 4 态 3D WebGL 与全站交互重构**：同一 WebGL 实例实时切换 `Pretrain` / `SFT 掩码` / `RLHF · GRPO`（6 路分叉采样光束 + KL 环） / `Qwen4 3:1`（12 层混合栈 + L2 Engram 环），浅/深换肤零重建；首页升级为 6 节点全链路导航带、3×2 主路径卡、RL/Qwen4 双聚焦卡与自动水合的 Colab 实训横幅。
- **新增 4 个交互工作台（7 → 11 个实验）**：`08 dpo`（DPO 偏好拉推与 `#829` 开关）、`09 rl-algo`（`G=6` 组内优势 + Token 级 vs GSPO 序列级比率对比）、`10 qwen4`（40 层混合栈、256 专家 Top-8 路由、1M 上下文显存缩放与 `reasoning_effort`）、`11 colab-run` / `#/training`（真实 GPU 曲线动态回放与生成 Diff）。
- **Google Colab 真实四阶段训练回填**（`Tesla T4 · 14.56 GiB · PyTorch 2.14.1+cu130 · FP16`，真实触发 `#925 resolve_dtype` 回退；纯训练 `899.5s / 15.0 min`，会话窗口 `2026-12-06T13:26:35Z–13:48:08Z / 21.6 min`，按 `2.17 CU/h` **估算 ≈0.78 CU** 待面板核实；已 `colab stop` 确认 0 残留）：
  - Pretrain（从零，180 步 / 133.0s / 3.04 GiB）：Loss `8.8976 → 5.7859`（`8,915 tok/s`）；
  - Full SFT（基于 `pretrain_768.pth`，120 步 / 72.1s / 2.56 GiB）：Loss `5.5758 → 1.5690`；
  - DPO（基于 `full_sft_768.pth` 双模型，100 步 / 54.9s / 3.76 GiB）：Loss `0.6931 → 0.6660`，Margin `+0.0771`，滑动胜率 `63.4%`；
  - RLVR / Agentic RL（CISPO 零 RM，24 步 / 288 条 rollout / 584.0s / 9.20 GiB）：前 1/4 → 后 1/4 均分 `0.1404 → 1.2746`；同批次 Token 级 `|r_tok−1|_max` 峰值 `3.1317` vs Qwen GSPO 序列级 `|s_i−1|_max` 峰值 `0.2407`（**平滑 `13.0×`**）。
- **发布校验**：98 个构建文件通过 `COPYFILE_DISABLE=1 tar --no-xattrs` 上传（`root:root`，`755/644`），服务器 `sha256sum -c` 全量核验后以 `mv -Tf` 原子切换，Nginx 未修改。公网 `index.html`（`a7152348483abbcb35b737a0a19e70f30acc5a46eb10ce94fb117b522362c050`）与 `data/training-run.json`（`97ac2b447a52bd2c5b3d55e902aa20ef36bc866d31f3b516d07abbd7ef4f04e5`）与本机一致；`/` 与 `/earthcore/` 发布前后哈希一致。

## 2026-12-06 V5 上游源码同步、源码浏览器与实验扩展

- 地址：<https://carljings.top/minimind/>（强制刷新可用 <https://carljings.top/minimind/?v=5>）。
- 当前版本：`/var/www/minimind/releases/20261206-2026-v5/`；上一版 `20260909-1404-v4` 完整保留可随时回滚。
- 同步 `jingyaogong/minimind@96de892`（2026-11-26）20 个核心文件；完整保留本机 `trainer/train_tokenizer.py`（153 行中文逐行注释，阅读器内标注上游 `#860` 差异）、`学习笔记.md` 原文及无广告 `README.md` / `README_en.md`。
- 新增 `#/source` 站内源码浏览器（收录 21 个非空 `.py` 文件共 6,324 行、9 项 `MiniMindConfig` 真实规格卡、12 条上游演进记录、模块筛选与 `?line=N` 语法高亮定位）。
- 新增 2 个交互实验（共 7 个）：`06 sampling`（对照 `model_minimind.py:262`，含 `#912` greedy 跳过 temperature/top-k/top-p 与 `repetition_penalty`，标注教学 logit）与 `07 lr`（对照 `trainer_utils.py:57`，含 `#866/#960` 1-based warmup 对齐与双主题 SVG 曲线）；同步丰富 `01 tokens`（实测 `model/tokenizer.json` 词表 ID）与 `02 training`（`#868` 残余梯度更新与可点击源码锚点）。
- 首页在保留 4 张主路径卡前提下补齐 `05 拓展阅读` 紧凑条与 2 列快捷实验区；精简顶栏至 60px；阅读器新增 `#read-meter` 进度条、TOC 滚动高亮、`.py` 自动转站内源码链接、跨组上下篇翻页与 `/` 搜索快捷键。
- 95 个构建文件通过 `COPYFILE_DISABLE=1 tar --no-xattrs` 打包上传（`root:root`，目录 `755` / 文件 `644`），服务器 `sha256sum -c` 全量核验通过后以临时软链 + `mv -Tf` 原子切换；Nginx 配置未修改。
- 公网 `index.html`（`a28d54819dfc44ecebf375ea6d6b817f96a57752881461c1915eb449cac7f734`）与 `source/model/model_minimind.py`（`333fd29bf3b25009542fad58a304b00a214fbadc0a379b669e1130e68d1cae53`）SHA-256 与本机 `dist/` 一致；域名原首页与 `/earthcore/` 发布前后哈希一致。
- 公网严格 CSP（`script-src 'self'; connect-src 'self'`）下 Playwright 18/18 项回归全部通过：双主题换肤保留 WebGL、21 个源码文件及高亮定位、7 个实验、43 篇笔记、SVG 与 5 张 Mermaid 原位换肤、`/` 快捷键及 390px 移动端 12 路由零横向溢出，零脚本错误、零控制台报错、零失败请求。

## 2026-09-09 V4 明暗皮肤与动效优化

- 地址：<https://carljings.top/minimind/?v=4>。
- 当前版本：`/var/www/minimind/releases/20260909-1404-v4/`；上一版 `20260908-234921-v3` 完整保留可回滚。
- 首访默认白色皮肤，顶部浅色 / 深色按钮切换并使用 `minimind-theme` 记住选择。同步适配首页、三维材质、阅读器、代码、五个实验、Mermaid 与三张教学 SVG；原笔记不变。
- 参考 Magic UI 的 MIT 主题切换组件，改为原生 View Transitions 圆形扩散；集成 `motion@13.2.0` 的 `motion/mini` 提供短入场动画，未引入 React。实际引用的两份许可证随站发布。其他 Skill 的筛选与安全审阅见 `OPEN_SOURCE_RESOURCES.md`。
- 换肤不重建 WebGL 实例，保留演示阶段、进度、展开与暂停；减少动态效果时直接换肤，不支持 View Transitions / WebGL 时仍可使用普通切换 / Canvas。
- 本地完整回归、双主题专项与真实画面动效验收均通过。白色主题输入 / 中段 / 输出的变化像素约 11.2% / 12.5%；暂停冻结、拖拽旋转、展开与手机主动播放均通过，见 `artifacts/v4-motion/motion-qa.json`。
- 六张桌面 / 手机 / 实验截图独立视觉复核通过；非阻断观察：未进入输出阶段时输出卡透明度较低，保留原有阶段提示行为。
- 公网完整回归通过：43 篇笔记、5 个实验、搜索、进度、移动端导航正常；双主题专项覆盖真实圆形裁剪动画、持久化、WebGL 状态保留、SVG 与 5 张 Mermaid 原位换肤、390px 无横向溢出、低动态与降级模式。正文浅色对比度约 8.39:1。两套测试均零未捕获错误、零站内资源错误，见 `artifacts/v4-live/qa.json` 与 `artifacts/v4-theme-live/theme-qa.json`。
- 85 个构建文件通过服务器 SHA-256 核验后原子切换；公网首页哈希与本机 `dist/index.html` 一致。Nginx 未修改，域名原首页和 `/earthcore/` 发布前后哈希一致。包与校验清单在 `artifacts/v4/`。

## 2026-09-08 V3 明显动效与沉浸首页

- 地址：<https://carljings.top/minimind/?v=3>。
- V3 版本：`/var/www/minimind/releases/20260908-234921-v3/`；上一版 `20260908-224444-v2` 完整保留可回滚。
- 用户认为 V2 动效不够明显，V3 重点改为真实 WebGL 三维框体、504 个节点与 150 条粒子/光轨；首页全宽显示，目录折叠到左上按钮，阅读页布局保留。
- 首次约 6 秒自动演示输入映射、八层展开、层间穿行与输出；支持重播、暂停、展开/收拢与拖动旋转。读者主动点击可以在低动态偏好下开始演示，默认尊重该偏好。
- GPU 不可用时，Canvas 降级保留时序与操作；离屏、后台或组件退出会停帧/释放资源。
- `scripts/motion-qa.mjs` 验证真实 WebGL、多帧画面差异、暂停冻结、展开、拖拽、低动态手机与强制 Canvas 降级。输入/中段/输出比较的变化像素占比约 11.9% / 13.3%，不使用可能为空的 WebGL `toDataURL` 判断动效。
- 独立复核发现手机输出卡遮挡模型，已移到画面上方并重新验证。
- 录屏与帧证据在 `artifacts/v3-motion/`，含 `actual-website-demo.mp4` 和 GIF；教学示意不代表加载真实模型进行推理。
- 79 个构建文件在服务器全部通过 SHA-256 后原子切换；Nginx 配置与域名其他站点不变。
- 公网完整回归已通过（`artifacts/v3-live/qa.json`）：43 篇笔记、五个实验、阶段/暂停、搜索/进度和手机导航全部正常，零运行错误、零站内资源错误。域名原首页和 `/earthcore/` 的校验值保持一致；内置浏览器已打开 V3 并触发推理演示。

## 2026-09-08 V2 视觉重做

- 地址保持 <https://carljings.top/minimind/>，刷新即可查看。
- V2 版本：`/var/www/minimind/releases/20260908-224444-v2/`。
- 可回滚初版：`/var/www/minimind/releases/20260908-190903/`。
- 79 个构建文件完整 SHA-256 核验后，通过 `current` 软链接原子发布；本次未改 Nginx 配置。
- 从浅色手册改为深色模型观测站：增加 Canvas 透视八层信号、三阶段切换、暂停/恢复、鼠标微视差；低动态偏好和离屏停帧均生效。
- 首页学习路线、五个实验工作台、阅读器、Mermaid 和教学 SVG 网页副本统一深色；原笔记及浅色 SVG 文件保留。
- 新增本地 Noto Sans SC 与 Chakra Petch 字体，随站提供 OFL 许可证。
- 本地构建和 43 篇 / 5 实验 / 搜索进度 / 390px 手机验收通过，独立视觉评审结论为 ship；本地结果与截图见 `artifacts/v2/`。
- 公网同一套功能验收全部通过，包含立体主视觉三阶段/暂停、43篇正文与 Mermaid、五个实验、手机目录与阅读进度；运行时错误和站内资源错误均为零，见 `artifacts/v2-live/qa.json`。首次慢网络检查触发超时后，等待目标章节就绪并放宽图表首次加载时限，再次核验通过。
- 在线首页 SHA-256 与构建一致；原域名首页及 `/earthcore/` 的发布前后校验值相同。
- 设计规范存于 `DESIGN.md` 与 `.impeccable/design.json`，便于后续小讲保持一致。

## 2026-09-08 首次上线

- 网站：<https://carljings.top/minimind/>
- 服务器 SSH alias：`ymq`，使用现有凭证，不在项目中保存凭证。
- 初版版本：`/var/www/minimind/releases/20260908-190903/`。
- 生效入口：`/var/www/minimind/current` 软链接。
- Nginx 配置：`/etc/nginx/conf.d/ymq-carljings.top.conf`。
- 首次发布前配置备份：`/etc/nginx/conf.d-archive/ymq-carljings.top.before-minimind-20260908-190355.conf`。
- 原域名首页、`/earthcore/` 与其他既有路由未修改。

本站使用 `/minimind/` 基路径与 Hash 路由，例如 `#/lab/cache`、`#/read/n-17-3`。静态资源可长期缓存，HTML、笔记和图像按请求验证缓存。Google Fonts 字体已下载至站内并保留 OFL 许可证，读者不需要访问外部字体服务。

## 验证证据

- `npm run build` 成功；构建时解析完整笔记为 43 篇小讲、5 个分组。
- 新增 3 张教学 SVG，XML 解析与实际截图检查通过。
- 75 个发布文件在服务器上全部通过 SHA-256 比对。
- 公网首页、三张 SVG、两份字体与 Markdown 笔记的内容哈希和本机构建一致。
- 浏览器实际访问公网：43 篇均能阅读，原有 Mermaid 图可渲染；五个实验、播放/暂停/单步、搜索、阅读进度正常。
- 390px 移动端：目录可展开和关闭，五个实验无页面级横向溢出；宽表格可在自身区域左右滚动。
- 键盘“跳到正文”和移动端同页导航可用；更新后使用同样的静态源码构建再次发布。
- SFT 实验验证 `logits[8] → labels[9]`；因果 Attention 的未来位置为零，可见权重之和为 1。
- KV 实验：第一个 Decode 步，有缓存累计 5 个前向位置，无缓存累计 9 个；MiniMind 的 32768 Token、4 KV Head、16 bit Cache 约 384 MiB。
- 公网验收没有未捕获脚本异常或站内资源 HTTP 错误，结果位于本机 `artifacts/qa.json`。
- 原域名首页及 `/earthcore/` 的 HTML 在发布前后 SHA-256 一致。

## 后续更新

1. 编辑上级 `学习笔记.md` 或 `notes_images/`；不要手工编辑 `src/content.json`。
2. 在本站目录执行 `npm ci`、`npm run build`。
3. 如需浏览器验收，先启动 `npm run dev`，另一个终端运行 `npm run qa`。首次安装 Playwright 后运行 `npx playwright install chromium`。
4. 使用新时间版本目录上传 `dist/`。macOS 打包时使用 `COPYFILE_DISABLE=1 tar --no-xattrs`，避免发布 AppleDouble 元数据。
5. 核验文件校验和后，为 `current` 创建临时软链接，再用 `mv -Tf` 原子替换。本站静态目录版本切换无需重载 Nginx。
6. 访问公网首页、阅读页和交互实验。可以通过 `SITE_URL=https://carljings.top/minimind/ npm run qa` 复用验收脚本。

## 回滚

后续版本发生问题时，把 `current` 原子切回上一个已经验证的 release 即可，旧版本先保留。

若需要撤销第一次添加的整个网站路由，应先确认原站 Nginx 配置没有其他后续改动，再恢复上述首次发布前备份；运行 `nginx -t` 成功后平滑 reload。不要直接覆盖他人后来增加的路由。

## 内容与隐私边界

发布包仅包含本学习站、教学图片、字体、公开笔记及笔记引用的 Python 源码；不包含训练 JSONL、大模型权重、SSH 配置或环境凭证。模型调研和机器环境保留历史时间说明。阅读进度保存在本浏览器，不上报服务器。
