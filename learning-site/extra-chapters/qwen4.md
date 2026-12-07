### 20.1 从 Qwen3 到 Qwen3.8 / Qwen4：架构演进时间线

原笔记 §18 写于 2026 年 9 月，重点拆解了当时的稠密主力 `Qwen3.8-27B`。截至 **2026 年 12 月**，阿里 Qwen 团队已经完成了向 **Qwen4** 世代的跃迁——不仅在 2026-11-16 推出 2.4T 参数旗舰 `Qwen4-Max`，还在 **2026-12-04** 以 Apache 2.0 协议开源了新一代混合架构代表 **`Qwen4-35B-A3B`**。

把这两年的关键里程碑串成一条线，你会清楚看到开源大模型解决的始终是同一个核心矛盾：**怎样用极小的单 Token 推理算力与显存，撑起百万上下文与深度 Agent 推理？**

```mermaid
flowchart LR
  Q3["Qwen3 (2025)<br/>统一思考/非思考模式<br/>Thinking Budget"] --> GSPO["GSPO 论文 (2025-07)<br/>序列级策略优化<br/>解决 MoE RL 崩塌"]
  GSPO --> Q35["Qwen3.5 / 3.6 (2026初)<br/>原生多模态 MoE<br/>线性注意力初探 · Agent 编码"]
  Q35 --> Q38["Qwen3.8 (2026中)<br/>27B 稠密主力<br/>Flash-Next 125B 架构预览"]
  Q38 --> Q4M["Qwen4-Max (2026-11-16)<br/>2.4T MoE / ~71B 激活<br/>原生 1M · 闭源 API"]
  Q4M --> Q4O["Qwen4-35B-A3B (2026-12-04)<br/>Apache 2.0 开源<br/>3:1 混合注意力 + Engram + MTP"]
```

| 世代 / 代表模型 | 发布时间 | 开源状态 | 架构核心特征 | 代表意义 |
| --- | --- | --- | --- | --- |
| **Qwen3** | 2025 | 开源 | 稠密 + 标准 MoE、统一 `<think>` 开关 | 把推理模型与对话模型合二为一 |
| **Qwen3.5** | 2026 初 | 开源/托管 | 如 `397B-A17B`，原生图文视频多模态 + 混合注意力 | 告别外挂视觉桥接，转向原生多模态 |
| **Qwen3.6** | 2026 上半年 | 开源 | 27B 稠密 / 紧凑 MoE，强化软件工程与工具调用 | 面向长周期 Agentic Coding 优化 |
| **Qwen3.8** | 2026 中 | 开源/预览 | `Qwen3.8-27B`（稠密）、`Qwen3.8-Flash-Next`（**~176B 总参 = 125B MoE 主干 + ~51B N-gram 表**，~6B 激活） | 为 Qwen4 混合注意力与 N-gram 查表完成探路 |
| **Qwen4-Max** | 2026-11-16 | 闭源 API | **2.4T MoE**（~71B 激活/token）、原生全模态、1M 上下文 | Qwen4 旗舰上限与蒸馏教师源头 |
| **Qwen4-35B-A3B** | 2026-12-04 | **Apache 2.0** | 40 层 **3:1 混合注意力**、256 专家 top-8、**~20.5B Engram 表**、MTP | 24GB 内存 Mac/消费卡可跑的前沿开源新标杆 |

> **事实说明**：上表时间与 `Qwen4-35B-A3B` 参数均核对自 2026 年 12 月公开 Hugging Face 仓库、官方文档与技术报道；原笔记 §18 保留 2026 年 9 月的 `Qwen3.8-27B` 权重实测记录，两者可对照阅读。

---

### 20.2 解剖 Qwen4-35B-A3B：混合注意力、256 专家 MoE 与 Engram 表

为什么 `Qwen4-35B-A3B` 能把「接近 56B 总权重体积的知识容量」塞进「单 Token 仅激活约 3.8B 参数的极速骨架」里，还能原生支持 **1,048,576（1M）Token 上下文**？

把它和我们的教学模型 **MiniMind-3（64M）** 放在同一张手术台上逐项对照，每一处创新都一目了然：

| 维度 | MiniMind-3 Dense（本仓库） | MiniMind-3 MoE（本仓库） | Qwen3.8-27B（原笔记 §18.2 实测） | Qwen4-35B-A3B（2026-12 开源） |
| --- | --- | --- | --- | --- |
| **总参数 / Checkpoint** | `63.91M`（FP16 `137.7 MB`） | `~198.4M`（FP16 `406.7 MB`） | **`27.78B`**（BF16 `55.56 GB`） | **~56B 总计**（35B 主干 + ~20.5B Engram + ~2B MTP） |
| **单 Token 激活参数** | `63.91M`（100%） | `~64M` | **`27.78B`**（100% 稠密激活） | **~3.8B**（极低推理 FLOPs） |
| **Decoder 层数** | 8 层 | 8 层 | **64 层**（48 + 16） | **40 层**（30 + 10） |
| **隐藏维度 `hidden_size`** | 768 | 768 | **5,120** | **2,048** |
| **词表大小 `vocab_size`** | 6,400（共享头） | 6,400（共享头） | **248,320**（`tie_word_emb=false`） | **248,320**（约 MiniMind 的 38.8 倍） |
| **注意力机制** | 100% GQA（8Q / 4KV） | 100% GQA | **3:1 混合**：48 `GatedDeltaNet` + 16 完整 `Gated Attn` | **3:1 混合**：30 `GatedDeltaNet` + 10 稀疏 `QSA` |
| **MoE 专家布局** | 无 | 4 路由 `top-1` | 无（Dense；同代 Flash-Next 为 MoE） | **256 路由 `top-8` + 1 共享专家** |
| **残差连接** | 单路 Pre-RMSNorm | 单路 Pre-RMSNorm | 常规残差 | **HyperConnection** 多分支持久流（4 流） |
| **原生上下文长度** | 32,768（YaRN） | 32,768（YaRN） | 长上下文 | **1,048,576（1M tokens）** |
| **记忆 / 加速外挂** | 无 | 无 | 视觉语言 + MTP（Flash-Next 另含 N-gram 与 Muon 分组优化） | Layer 2 **~20.5B Engram N-gram 表** + **MTP 头** |

#### 四大核心设计，用大白话讲透

1. **3:1 混合注意力（30 层 GatedDeltaNet + 10 层 QSA）**
   - 传统全注意力（Full Attention / GQA）的痛点在于 **KV Cache 随上下文长度线性暴涨**，计算量随长度平方增长——读 100 万 Token 就像每次写一个字都要把整本百科全书重新翻一遍。
   - **GatedDeltaNet（线性注意力，占 75%）**：像「固定大小的滚动笔记本」，每读一个新 Token 就用门控 delta 规则更新定长状态矩阵 `S`，**显存占用 `O(1)` 不随长度增长**，擅长平滑压缩局部与中程语境。
   - **Qwen Sparse Attention / QSA（稀疏注意力，占 25%）**：每 3 层线性层之后放 1 层稀疏注意力，先用索引键（Index Keys）快速锁定最相关的几个历史 Token 块，再做精确「大海捞针」式回忆——兼顾 **低显存** 与 **高精度检索**。

2. **细粒度稀疏 MoE（256 选 8 + 1 共享专家）**
   - MiniMind MoE 是「4 个大专家选 1 个」；Qwen4 是把前馈网络（FFN）拆碎成 **256 个小而专的路由专家**，每个 Token 动态路由给 **8 个最擅长的专家**，外加 **1 个永远激活的共享专家** 处理通用语法与常识。
   - 好处：**知识组合空间呈指数级放大**（`C(256, 8)` 远超 `C(4, 1)`），而每个 Token 实际只动用约 3% 的路由专家计算！

3. **~20.5B 逐层 N-gram 嵌入表（Engram Table）**
   - 安放在第 2 层 Decoder 附近的超大 N-gram 查表记忆库。你可以把它理解为**把「死记硬背的静态事实、固定搭配、冷门术语」从昂贵的矩阵乘法里剥离出来，改成 `O(1)` 内存查表**！
   - **部署神技**：因为每次推理只查极少数条目，`llama.cpp` / Unsloth 等引擎可以把这 ~20.5B Engram 表直接卸载（offload）到 **主机内存（RAM）甚至 SSD**，让 35B 主干在量化后轻松跑进 24GB 内存电脑。

4. **Multi-Token Prediction（MTP，~2B）与 HyperConnection**
   - **MTP**：训练时不只预测 `t+1` 一个词，还顺带预测后续多个词，逼模型提前规划句子结构；推理时这个自带小头直接当**原生投机采样（Speculative Decoding）草稿器**，白嫖 1.5–2× 生成加速。
   - **HyperConnection**：把传统「单车道」残差流扩展为 **4 条可学习互联的持久流**，改善深层混合架构的梯度传播与特征分工。

> 强烈推荐打开 [Qwen4 混合架构与 256 专家路由可视化](#/lab/qwen4)，亲手点击 40 层堆叠、观察不同 Token 激活的 Top-8 专家，并对比 4K → 1M 的 KV Cache 显存曲线！

---

### 20.3 Qwen 自研 GSPO：为什么长思维链 MoE 需要序列级策略优化

很多人以为开源旗舰做推理强化学习全都在跑原生 GRPO。其实早在 **2025 年 7 月 27 日**，Qwen 团队就公开了论文 ***Group Sequence Policy Optimization*（arXiv:2507.18071）**，揭示了原生 GRPO 在大规模 **长思维链 + MoE** 训练中的一个致命痛点：

> **原生 GRPO 存在「粒度错配」**：奖励 `r_i` 是给**整条回答（Sequence）**打的，但重要性比率 `r_{i,t}(θ) = π_θ(y_{i,t}) / π_old(y_{i,t})` 和裁剪却是按**单个 Token** 算的！

#### 1. 在 MoE + 长 CoT 上，Token 级比率为什么会崩？

1. **高方差噪声累积**：一次长思考动辄 8,000–32,000 Token，单步微小概率抖动会在成千上万个 Token 上制造极端 `r_{i,t}`，梯度信噪比急剧恶化，严重时引发**不可逆的模型崩塌（Model Collapse）**。
2. **MoE 专家路由抖动（Routing Volatility）**：策略权重微调 0.01% 后，同一个 Token 在第 27 层可能从「专家 #42」切去「专家 #108」，导致单 Token 对数概率突变！传统 GRPO 不得不靠复杂的工程补丁 **Routing Replay**（把旧策略选过的专家编号全存下来强行重放）才能勉强训稳。

#### 2. GSPO 的解法：序列级几何平均重要性比率

GSPO 把重要性比率与 PPO 裁剪**全部统一到序列级**，核心公式只有两条（与 arXiv:2507.18071 一致）：

```text
① 长度归一化的序列级重要性比率（几何平均）：
   s_i(θ) = ( π_θ(y_i | x) / π_old(y_i | x) ) ^ (1 / |y_i|)
          = exp( (1 / |y_i|) · Σ_{t=1}^{|y_i|} [ log π_θ(y_{i,t} | x, y_{i,<t}) - log π_old(y_{i,t} | x, y_{i,<t}) ] )

② GSPO 策略目标：
   J_GSPO(θ) = E[ (1/G) · Σ_{i=1}^{G} min( s_i(θ) · A_i ,  clip( s_i(θ), 1 - ε, 1 + ε ) · A_i ) ]
   其中组内优势 A_i = (r_i - mean(r)) / std(r)  （同样无需 Critic 模型！）
```

- **为什么要取 `1 / |y_i|` 次幂（长度归一化）？** 如果直接连乘概率比，一条 10,000 字的回答哪怕每个词只偏 `0.1%`，连乘结果也会炸到 `e^10 ≈ 22,000` 或归零！取几何平均后，无论回答是 20 字还是 20,000 字，`s_i(θ)` 都稳稳落在 `1.0` 附近，可以用统一的裁剪阈值 `ε`！
- **为什么 GSPO 的 `ε` 比 GRPO 小三个数量级？** GRPO 典型 `ε = 0.2`；而 GSPO 对整条序列取了平均，方差骤降，典型 `ε` 只需 **`3×10⁻⁴ ~ 4×10⁻⁴`**！
- **工程红利**：单个 Token 偶发的专家切换被整句几何平均平滑吸收，**彻底取消 Routing Replay 补丁**，且对 BF16/FP8 推理-训练精度差异天然更鲁棒。

#### 3. 四代 RL 后训练算法终极对照

| 维度 | PPO | GRPO | CISPO（MiniMind-3 默认） | GSPO（Qwen 自研） |
| --- | --- | --- | --- | --- |
| **需要 Critic 模型？** | 需要（`V_φ`） | 不需要 | 不需要 | 不需要 |
| **优势基线 `A`** | GAE 逐 Token 估计 | 组内相对均分（整句） | 组内相对均分（整句） | 组内相对均分（整句） |
| **比率 `ratio` 粒度** | Token 级 | Token 级 | Token 级 | **Sequence 级（长度归一化）** |
| **裁剪方式** | 截断目标（超界梯度=0） | 截断目标（超界梯度=0） | **截断并 detach 权重**（保留梯度） | 截断序列级目标 |
| **典型 `ε` 范围** | `0.1 – 0.2` | `0.2` | `ε_high = 5.0` | **`3e-4 – 4e-4`** |
| **大规模 MoE 稳定性** | 中（受 Critic 漂移影响） | 易崩（常需 Routing Replay） | 较好（保住低概率反思词） | **极佳（原生抗路由抖动）** |

> 在本站的 [Colab 真实训练实录](#/training) 里，我们会在**同一批真实 MiniMind rollout** 上同时打印 `|r_tok - 1|_max`（Token 级最大偏离）与 `|s_gspo - 1|_max`（GSPO 序列级最大偏离），用真实数字验证长度归一化的平滑威力！

---

### 20.4 现代开源旗舰如何炼成：Qwen4 端到端训练配方

把前面 20 章学到的全部积木——Tokenizer、Pretrain、混合注意力、MoE、SFT、蒸馏、RLHF/RLVR、GSPO、Agentic RL——拼起来，就是一座 2026 年现代开源旗舰（如 Qwen3.8 / Qwen4 系列）的完整「炼丹工厂」：

```mermaid
flowchart TB
  S1["阶段 1 · 多模态基座预训练<br/>海量文本 + 代码 + 图文/视频交错<br/>联合优化 Next-Token + MTP + Engram 表"] --> S2["阶段 2 · 长上下文退火与扩展<br/>逐步拉长序列至原生 1M<br/>高质量 STEM / 代码 / 仓库级数据退火"]
  S2 --> S3["阶段 3 · 强冷启动 SFT<br/>打包长对话 (128K+) + 多轮工具轨迹<br/>统一可控 reasoning_effort (off/low/high/xhigh)"]
  S3 --> S4["阶段 4 · 分领域专家 RL (RLVR / GSPO)<br/>数学 · 代码单测 · 视觉推理 · 多轮沙箱 Agent<br/>各自训出最强 Specialist Teacher"]
  S4 --> S5["阶段 5 · 专家合并与 On-Policy 蒸馏<br/>将多领域教师能力统一蒸馏回目标 Dense / MoE 学生<br/>如 2.4T 旗舰经验 → 35B-A3B 开源权重"]
  S5 --> S6["阶段 6 · 通用对齐 RL (RLHF + 安全护栏)<br/>GSPO 联合偏好奖励 + 安全性 + 风格校准<br/>输出最终开源权重 + FP8 / GGUF / MLX 量化"]
```

#### 从 MiniMind 视角看清「变」与「不变」

学完 Qwen4 后最容易产生的错觉是「MiniMind 太小，离前沿太远」。其实拆到数学与代码层，你会发现：

- **完全不变的骨架（MiniMind 100% 覆盖）**：
  - UTF-8 + ByteLevel BPE 词表切分（只是词表从 `6,400` 扩到 `248,320`）；
  - 自回归 `Next-Token Prediction` 与 `shift_labels` 交叉熵损失；
  - `RMSNorm`、`SwiGLU`、`RoPE`、`GQA` 与 `MoE` 路由负载均衡 `aux_loss`；
  - SFT 的 `Chat Template` + 只训 Assistant 的 `loss_mask = -100`；
  - 后训练的 `DPO` 偏好拉推、`GRPO / CISPO` 组内相对优势、多轮 Agent 的 `Observation Mask`、以及 `KL` 防跑偏护栏。
- **真正拉大代差的 5 个缩放维度**：
  1. **数据工程**：从 10GB 公开文本到数十万亿 Token 的高配比代码、STEM、多模态交错与合成推理数据；
  2. **长程算子**：用 `GatedDeltaNet + QSA` 替换全量 GQA，把 1M 上下文的显存与延迟打下来；
  3. **记忆-算力解耦**：用 `256 选 8` 细粒度 MoE + `20.5B Engram` 查表把「记知识」和「做计算」拆开；
  4. **RL 基础设施与算法**：用 `GSPO` + 异步分布式 Rollout 集群 + 真实代码/终端沙箱做百万级可验证试错；
  5. **On-Policy 蒸馏与可控思考**：用超大教师通过 On-Policy 蒸馏反哺轻量开源模型，并训练出 `reasoning_effort`（`off / low / high / xhigh`）连续思考预算旋钮。

> **事实边界声明（重要）**：本节所述的架构参数与算法框架均基于 Qwen 官方公开仓库（`Qwen/Qwen4-35B-A3B`）、官方技术报告及 GSPO 论文（arXiv:2507.18071）。**阿里 Qwen 团队未对外公开的具体内部数据清洗配比、各阶段精确 Token 数与训练集群总 GPU 卡时，本文刻意不作猜测或编造。**

---

### 20.5 2026 年 12 月全球开源模型全景（Artificial Analysis v5.0.2）

原笔记 §9 / §10 写于 2026 年 8 月底（当时对比的是 `Qwen3.5-4B`、`GLM-5`、`Step-3.7-Flash`、`MiniMax-M2.5`）。短短三个多月后，截至 **2026 年 12 月 6 日**，打开 [Artificial Analysis Intelligence Index v5.0.2](https://artificialanalysis.ai/#intelligence)（涵盖 `AA-Briefcase v1.1`、`Terminal-Bench 4.1`、`FrontierCode-AA 2.0`、`HLE-Diamond`、`CritPt v2` 等 9 项高难评测，最新评测至 2026-12-05），全球开放权重（Open Weights）梯队已经全面换代。

> **闭源天花板参照（同口径 v5.0.2）**：`Claude Fable 5.2 (Max)` **65** · `GPT-6.2 Astra (Max)` **62** · `Gemini 4 Neon (Xhigh)` **62** · `Gemini 4 Carbon (High)` **60** · `Claude Opus 5.5 (Max)` **59**（均 1M 上下文）。

#### 1. Top 10 开放权重模型（已逐行核对页面截图）

| 排名 | 模型 | 机构 | 智能指数 | 总参 / 激活 | 激活比 | 上下文 | 混合单价（USD/1M） | 单任务耗时 | 许可状态 |
| :---: | --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| 1 | **Kimi K3.1 Pro** | Kimi | **47** | 2.8T / 104B | 3.7% | 1M | 1.54 | 38.6 min | 开放权重（商用受限） |
| 2 | **Amazon Ergo** | Amazon | **38** | 1.1T / 55B | 5.0% | 1M | 0.52 | 7.2 min | 开放权重（商用受限） |
| 3 | **Tencent Hy4** | Tencent | **35** | 774B / 50.2B | 6.5% | 1M | 0.45 | 13.6 min | 开放权重（商用受限） |
| 4 | **DeepSeek V4.1 Flash 1017** | DeepSeek | **32** | 552B / 16B | **2.9%** | 1M | 0.18 | 12.6 min | 开放权重 |
| 5 | **GLM-5.3 (Max)** | Z AI | **32** | 753B / 40B | 5.3% | 1M | 0.90 | 24.0 min | 开放权重（历史预览） |
| 6 | **ERNIE 5.5 Flash Preview** | Baidu | **31** | 280B / 14B | 5.0% | 1M | 0.19 | 14.1 min | 开放权重 |
| 7 | **Inkling 2 Small** | Thinking Machines | **31** | 594B / 17B | **2.9%** | 1M | 0.18 | 21.9 min | 开放权重 |
| 8 | **MiMo-V2.6-Pro** | Xiaomi | **30** | 1T / 42B | 4.2% | 1M | 0.18 | 36.1 min | 宽松开源 (Open) |
| 9 | **Ling 3.1 Flash 1019** | InclusionAI | **30** | 560B / 25B | 4.5% | 1M | 0.19 | — | 宽松开源 (Open) |
| 10 | **MiniMax-M3.1-Flash** | MiniMax | **29** | 428B / 23B | 5.4% | 1M | 0.10 | 17.5 min | 宽松开源 (Open) |

同榜值得重点关注的 **第 11–20 名**（来源：Artificial Analysis 同日同页列表）：
- **`Qwen3.8-Flash-Next`**（Alibaba，**28** 分，176B 总参 = 125B 主干 + ~51B N-gram 表 / 6B 激活，256k，0.0882 USD/1M）；
- **`GLM-5.3-Flash (Max)`**（Z AI，**28** 分，320B / 18B，1M，0.10 USD/1M）；
- **`MiMo-V2.6-Flash`**（Xiaomi，**27** 分，309B / 15B，1M，0.058 USD/1M）；
- **`Mistral Large 4 (High)`**（Mistral，**26** 分，1.1T / 52B，1M，商用受限）；
- **`Muse Spark Open (Xhigh)`**（Meta，**25** 分，816B / 42B，1M，209 tok/s）；
- **`Qwen4-35B-A3B (Xhigh)`**（Alibaba，**25** 分，主干 35B / ~3–3.8B 激活，984k–1M，**230 tok/s**，**0.0501 USD/1M**，Apache 2.0）；
- **`Tencent Hy4 Flash`**（Tencent，**24** 分，220B / 12B，1M，0.0442 USD/1M）；
- **`Ling-3.2-air`**（InclusionAI，**23** 分，124B / 5.5B，1M）；
- **`DeepSeek V4 Pro 0813`**（DeepSeek，**23** 分，1.6T / 49B，1M）；
- 对比上一代稠密代表：**`Qwen3.8-27B (Xhigh)`**（**20** 分，27B 全激活，256k）。

#### 2. 从榜单看透 2026 年底五大架构与训练共识

1. **超稀疏 MoE 全面统治（激活比跌破 5%）**
   Top 20 开放权重模型**无一例外全部是稀疏 MoE**。单 Token 激活比例已从早年的 20–25% 压到 **2.9%–6.5%**（`DeepSeek V4.1 Flash` 与 `Inkling 2 Small` 仅激活 **2.9%**，`Kimi K3.1 Pro` 2.8T 仅激活 **3.7%**）。对比之下，MiniMind MoE 的 `4 选 1`（25% 激活）只是最小教学起点。

2. **1M 上下文成为默认底线，混合/稀疏注意力百花齐放**
   - **Kimi K3.1 Pro**：`Kimi Delta Attention` + Attention Residuals + 原生全模态；
   - **Tencent Hy4**：78 层（1 Dense + 77 MoE，256 选路由 + 1 共享）+ `Gated DeepSeek Sparse Attention (Gated DSA)` + `IndexCache` + `iHC` 恒等超连接 + `DFly2` MTP 投机解码；
   - **DeepSeek V4.1**：`MLA`（多头潜在注意力）+ 非对称激活路由 + 超连接 + `Engram` 条件记忆块；
   - **Qwen4-35B-A3B**：3:1 混合（30 层 `GatedDeltaNet` + 10 层 `QSA`）+ 4 路 `HyperConnection`。

3. **记忆与算力解耦：超大 N-gram / Engram 表成新标配**
   `Qwen3.8-Flash-Next`（~51B N-gram 表）、`Qwen4-35B-A3B`（~20.5B Engram 表）与 `DeepSeek V4.1`（Engram 条件记忆）共同验证了一条新规律：**把静态事实查表剥离出矩阵乘法**，既能撑大知识容量，又能在本地部署时把表卸载到内存/SSD。

4. **后训练算力缩放（Post-Training Scaling）与 MoE RL 稳定性**
   - **`GLM-5.3`** 是「不换基座、只扩后训练 RL」的经典样本：在复用 `GLM-5.2` 基座权重的前提下，靠海量可执行、多步骤长周期工程沙箱环境与 `slime` / `IndexShare` 异步 RL 基础设施拉出大幅跃迁；`Kimi K3.1 Pro` 与 `MiMo-V2.6-Pro` 同样重仓跨数百个真实工具环境的联合 RL。
   - **MoE RL 训推路由分歧（Training-Inference Routing Divergence）**：工业界把 Rollout 推理引擎（`vLLM / SGLang`）与训练引擎（`Megatron`）拆分后，微小数值误差会导致同一个 Token 选到不同专家，从而引发 RL 崩塌。2026 年两大主流解法是：
     - **Rollout Routing Replay（R3）**：推理时把每个 Token 实际走过的专家编号记录下来，反向传播时强制重放同一路径；
     - **Qwen GSPO（§20.3）**：直接把重要性比率升维到序列级几何平均，从目标函数层面吸收偶发路由抖动。

5. **许可分层与「小激活逆袭」**
   - **商用前必查许可证**：榜单前三（`Kimi K3.1 Pro`、`Amazon Ergo`、`Tencent Hy4`）与 `Mistral Large 4` 在 Artificial Analysis 上均标注**商用受限（Commercial Use Restricted）**；若需要宽松商用，应关注 `MiMo-V2.6-Pro`、`MiniMax-M3.1-Flash`、`Qwen4-35B-A3B`（Apache 2.0）等。
   - **单卡效率之王**：`Qwen4-35B-A3B` 仅用约 **3–3.8B 激活参数** 就拿到 **25 分**（`230 tok/s`、`0.0501 USD/1M`），不仅大幅超越三个月前全激活 `27B` 的 `Qwen3.8-27B`（**20 分**），还追平了 `816B` 的 `Muse Spark Open`、反超 `1.6T` 的 `DeepSeek V4 Pro 0813`（**23 分**）——这正是 **架构代差 + 后训练蒸馏/RL 进步** 最直观的证据。

> 打开全新交互工作台 [**2026-12 开源模型前沿图谱**](#/lab/frontier)，自由切换 X 轴（激活参数 / 总参数 / 单价 / 耗时）与许可筛选，一眼找到帕累托前沿！

