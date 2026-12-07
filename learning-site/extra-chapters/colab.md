### 21.1 用 Google Colab GPU 真实训练 MiniMind 全链路指南

很多教程停在画架构图，但**亲眼看着自己跑出来的 Loss 从 `ln(6400) ≈ 8.76` 一路往下掉、DPO 的 `margin` 由负转正、Agent 第一次成功调出 `calculate_math` 拿到 `+3.0` 满分**，理解深度完全不一样。

#### 1. 算力路线选择（对照 Google AI 算力文档）

- **Veo API（Google Cloud 路线 B）不能训练 PyTorch**：它是托管视频生成接口（`veo-3.1-fast-generate-001`），无法执行自定义神经网络训练。
- **Google Colab GPU（路线 A）完美胜任**：MiniMind-3 Dense 仅 ~64M 参数（FP16 权重 `137.7 MB`），在单张 Colab GPU 上几分钟就能跑通全套 4 阶段真实训练。

下表汇总自你本机 `2026-12-06` 同账号实测的 Colab 四卡面板费率与显存读数：

| Colab GPU | 实测显存 / 内存 | 面板费率 | 跑完本站 4 阶段闭环预估 | 推荐场景 |
| --- | :---: | :---: | :---: | --- |
| **L4**（首选） | `22.49 / 52.96 GiB` | **`2.73 CU/h`** | 约 10–18 分钟（**~0.5–0.9 CU**） | **性价比最高**，支持原生 BF16，轻松跑 64M 全链路 |
| **T4** | `15.0 / 50.99 GiB` | `2.17 CU/h` | 约 35–55 分钟（~1.3–2.0 CU） | 仅支持 FP16（`resolve_dtype` 自动回退），速度慢反而不省 CU |
| **G4 (Blackwell)** | `95.59 / 176.88 GiB` | `12.35 CU/h` | 约 5–8 分钟（~1.0–1.6 CU） | 跑完整 `1 epoch` 或 MoE 蒸馏 |
| **A100 80 GB** | `80.0 / 167.05 GiB` | `13.10 CU/h` | 约 5–9 分钟（~1.1–1.9 CU） | 大 batch 吞吐极快，适合完整复现 |

#### 2. 使用 `google-colab-cli` 的安全执行守则

1. **先查会话与余额**：每次开新机前先跑 `colab sessions` 与 `colab usage`，绝不误关其他正在跑任务的会话。
2. **先验实卡再开跑**：Colab 可能在资源紧张时改派其他 GPU，连上后先跑 `nvidia-smi` 核对实际型号与显存。
3. **优先流式拉取 mini 切片**：`pretrain_t2t_mini.jsonl`（1.24 GB）和 `sft_t2t_mini.jsonl`（1.74 GB）用脚本内置 `stream_head_jsonl()` 仅拉前 5,000–6,000 条（~45 MB），几秒就绪；`dpo.jsonl`（53.6 MB）与 `agent_rl_math.jsonl`（18.4 MB）完整下载。
4. **验收后立刻 `colab stop`**：空闲 VM 会持续扣 CU！

```bash
# 1. 首次在终端完成一次 Google OAuth 授权（会打印官方授权 URL）
colab --auth=oauth2 sessions

# 2. 申请 L4 命名会话并核验实卡
colab new -s minimind-v6 --gpu L4
colab exec -s minimind-v6 -c "import subprocess; print(subprocess.check_output(['nvidia-smi','-L'], text=True))"

# 3. 执行本站四阶段训练脚本（源码位于 scripts/colab_train_minimind.py）
colab exec -s minimind-v6 -f scripts/colab_train_minimind.py

# 4. 下载真实 JSON 报告并立刻释放会话
colab download -s minimind-v6 /content/minimind_v6_out/training-run.json ./learning-site/public/data/training-run.json
colab stop -s minimind-v6
colab sessions
```

> 配套代码：[colab_train_minimind.py](#/source/scripts/colab_train_minimind.py)（也可在 `#/training` 实训馆直接下载 `.py` 与 `.ipynb` 笔记本）。

---

### 21.2 四阶段实训复盘：Pretrain → SFT → DPO → RLVR

> **2026-12-06 实测总览（Google Colab `Tesla T4 · 14.56 GiB · PyTorch 2.14.1+cu130 · float16`）**：纯训练 `899.5s`（`15.0 min`），会话总时长 `21.6 min`（`13:26:35Z–13:48:08Z`，估算约 **`0.78 CU`**，待 Colab 面板核实），会话结束后已确认远端 0 残留。由于申请 `L4` 连续两次遇到 503 无即时余量，自动切至 `T4` 并**真实触发了上游 `#925 resolve_dtype` 的 BF16 → FP16 回退**。

| 阶段 | 起点 | 步数 / 耗时 | 峰值显存 | 核心实测指标 |
| --- | --- | :---: | :---: | --- |
| **1. Pretrain** | 随机初始化（63.91M） | 180 步 / `133.0s` | `3.04 GiB` | Loss **`8.8976 → 5.7859`**，`8,915 tok/s`，`1.19M tokens` |
| **2. Full SFT** | 官方 `pretrain_768.pth` | 120 步 / `72.1s` | `2.56 GiB` | Loss **`5.5758 → 1.5690`**，Assistant 监督占比 `83.6%` |
| **3. DPO** | 官方 `full_sft_768.pth`（双模型） | 100 步 / `54.9s` | `3.76 GiB` | Loss **`0.6931 → 0.6660`**，Margin **`+0.0771`**，胜率 **`63.4%`** |
| **4. RLVR / CISPO** | 官方 `full_sft_768.pth`（零 RM） | 24 步 / `584.0s` | `9.20 GiB` | 前 1/4 → 后 1/4 均分 **`0.140 → 1.275`**，288 条 rollout，**GSPO 峰值平滑 `13.0×`** |

打开专属的 [**Colab 真实训练实录工作台**](#/training)，你可以逐阶段回放曲线并对照训练前后的真实生成输出。本次实测最值得记住的 4 个真实发现：

1. **Pretrain 仅 180 步就从乱码写出中文**：第 0 步输出 `meric在使用velop...`，第 1 步 Loss `8.8976` 紧贴 `ln(6400)=8.764`；第 90 步已能组成中文短句，第 180 步 Loss 降至 `5.7859`。
2. **SFT 的格式觉醒极其立竿见影**：提问「用一句话解释什么是梯度下降」时，官方 `pretrain_768` 只会复读 `Attendance`；仅做 120 步 SFT（72 秒），就回答出「通过迭代学习来最小化损失函数，逐步提高准确性」。
3. **DPO 改偏好、不补知识（真实反例）**：第 1 步 Loss 精确命中 `ln(2)=0.6931`，100 步后偏好胜率升至 `63.4%`；但提问「对比 SFT 和 RLHF」时，64M 模型依然把 `SFT` 幻觉成 `Scalable Field Transform`——说明**后训练对齐不能凭空创造预训练阶段缺失的事实知识**。
4. **GSPO 序列级比率比 Token 级平滑 `13.0×`**：在 Stage 4 的 24 步真实 rollout（每 4 步同步策略）中，Token 级最大偏离 `|r_tok − 1|_max` 均值 `0.2448`、**峰值飙至 `3.1317`**（远超 GRPO `ε=0.2`）；同一批样本上计算的 Qwen GSPO 序列级 `|s_i − 1|_max` 均值仅 `0.0188`、**峰值仅 `0.2407`**！

以下是读懂每一张真实曲线的 4 个关键抓手：

#### 阶段 1 · Pretrain 从零预训练（看「语言诞生」）

- **起点验真**：词表大小 `V = 6,400`，一个完全随机初始化的模型对每个词猜的概率近似 `1 / 6400`，因此第 1 步交叉熵损失**理论上必然逼近 `ln(6400) = 8.764`**。如果你自己的训练第一步 Loss 远偏离这个数，先查 logits/label 对齐或初始化！
- **下降过程**：前 10% 步数线性 Warmup（PR `#960` 1-based 对齐），Loss 会先快速学会高频汉字与标点（`8.76 → ~6.0`），再逐步学会常见词组与短句结构（`~6.0 → ~4.x`）。

#### 阶段 2 · Full SFT 监督微调（看「格式与角色觉醒」）

- 基于官方预训练权重 `pretrain_768.pth`（137.7 MB）起步，对比 **SFT 前（把问题当文章继续乱续写）** vs **SFT 后（精准进入助手口吻作答）**。
- 重点留意 **`assistant_ratio`**：在真实 `sft_t2t_mini.jsonl` 中，并非所有 Token 都算 Loss——系统提示词与用户输入全部被 `generate_labels()` 填成了 `-100`，只有 Assistant 回答区域产生有效梯度。

#### 阶段 3 · DPO 直接偏好优化（看「Margin 拉开」）

- 基于官方 `full_sft_768.pth` 启动双模型（Policy + 冻结 Reference）。
- **第 1 步 Loss 必然精确等于 `ln(2) ≈ 0.6931`**：因为初始时刻 `π_θ == π_ref`，隐式奖励差 `margin = 0`，`-log σ(0) = ln(2)`！这是检验 DPO 代码无 bug 的黄金探针。
- 随着训练推进，观察 **`margin = r_chosen - r_rejected` 由 0 转正**、滑动 **`chosen_acc` 突破 50%**，同时检查 `chosen_reward` 没有和 `rejected_reward` 一起暴跌。

#### 阶段 4 · RLVR / Agentic RL（看「Reward 曲线与 GSPO 比率平滑」）

- 基于 `agent_rl_math.jsonl` + 确定性 `calculate_math` 工具与 `validate_gt_in_text()` 数值校验（零 1.8B RM 依赖），每步对 2 道题各采样 `G = 6` 条轨迹（共 12 条多轮 rollout）。
- 每 4 步才同步一次 `rollout_engine` 权重，让真实的 **Off-Policy 概率偏移** 暴露出来——在同一次反向传播中同时记录：
  - `|r_tok - 1|_max`：**Token 级**最大重要性比率偏离（GRPO 所面对的尖峰噪声）；
  - `|s_gspo - 1|_max`：**序列级几何平均**最大偏离（Qwen GSPO 所看到的平滑比率）。
- **核心提醒**：本阶段 **不要用 `Policy Loss` 下降判断好坏**，应盯紧 `Reward`、`GT 命中率`、`Tool 调用率` 与 `KL_ref` 四项指标！
