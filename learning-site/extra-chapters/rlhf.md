### 19.1 为什么 SFT 还不够？—— 从模仿到对齐

做完 SFT（监督微调）后，模型已经像一个「认真背过标准答案」的助手：能按 `<|im_start|>assistant` 格式说话、能用工具标签、也能给出礼貌回复。但在真实场景里，SFT 有三个结构性天花板：

1. **只有正样本，没有负反馈**：SFT 的交叉熵损失 `CrossEntropy` 只教模型「标准答案的下一个词概率要高」，却从未明确惩罚「编造事实」「啰嗦车轱辘」「看似合理却算错最后一步」的回答。
2. **曝光偏差（Exposure Bias）**：SFT 训练时每一步都喂标准前文（Teacher Forcing）；真正推理时模型要自己接自己说过的话，一旦第 10 个词跑偏，后面越圆越离谱。
3. **上限被标注员锁死**：面对复杂数学证明、多轮调试代码，人类写出完美过程既慢又贵；但**验证结果对不对**（跑单测、核对数值答案）却极快且客观。

于是大模型训练在 SFT 之后分化出两条核心后训练（Post-Training）路径：**RLHF**（靠人类偏好对齐）与 **RLVR**（靠可验证规则/执行结果做强化学习）。

```mermaid
flowchart LR
  PT["Pretrain 预训练<br/>学世界知识与语言规律"] --> SFT["SFT 监督微调<br/>学对话格式与示范模仿"]
  SFT --> DPO["DPO 离线偏好优化<br/>成对好/坏回答直接拉推"]
  SFT --> PPO["PPO 经典 RLHF<br/>4模型 · RM + Critic + GAE"]
  SFT --> GRPO["GRPO / CISPO<br/>去 Critic · 组内相对评分"]
  GRPO --> GSPO["GSPO (Qwen)<br/>序列级比率 · 稳训长链 MoE"]
  SFT --> DIST["知识蒸馏 / LoRA<br/>大模型能力压进小骨架"]
  GRPO --> AGENT["Agentic RL / RLVR<br/>多轮工具执行 + 客观验真"]
```

#### MiniMind-3 后训练脚本全景对照

仓库 `trainer/` 目录已经自带完整的工业级后训练算法家族，无需猜测概念，全部可以直接逐行对照：

| 阶段 / 算法 | 对应源码 | 显存驻留模型数 | 奖励来源 | 关键超参（默认值） | 核心直觉 |
| --- | --- | :---: | --- | --- | --- |
| **LoRA 微调** | `trainer/train_lora.py` | 1（主干冻结） | 标注对话 | `lora_rank=16, alpha` 缩放 | 只训低秩旁路增量（默认 `alpha=rank`） |
| **知识蒸馏** | `trainer/train_distillation.py` | 2（Student + Teacher） | 教师 Soft Logits | `α=0.5, T=1.5` | 模仿老师整条概率分布的「暗知识」 |
| **DPO** | `trainer/train_dpo.py` | 2（Policy + Ref） | 离线偏好对 `dpo.jsonl` | `β=0.15, lr=4e-8` | 直接拉高 `chosen`、压低 `rejected` |
| **PPO** | `trainer/train_ppo.py` | 4（Actor/Critic/Ref/RM） | RM + 格式规则 | `ε=0.2, γ=1.0, λ=0.95, kl=0.02` | 经典强化学习，Critic 逐 Token 估价值 |
| **GRPO / CISPO** | `trainer/train_grpo.py` | 3（Policy/Ref/RM） | RM + 格式规则 | `G=6, β=0.1, cispo` | 同一题采 6 份答案，靠组内均分做基线 |
| **Agentic RL** | `trainer/train_agent.py` | 2（Policy + Ref） | 工具执行 + 数值 GT | `max_turns=3, G=4, cispo` | 多轮调用工具，屏蔽环境返回 Token 的 loss |

> **一句话记住本质**：Pretrain 教模型「知道什么」，SFT 教模型「怎么说话」，**RLHF 教模型「什么是更好的回答」**，而 **RLVR 教模型「自己试错直到做对」**。

---

### 19.2 经典 PPO-RLHF：四模型协同、GAE 与 KL 护栏

OpenAI 在 InstructGPT / 早期 ChatGPT 时代把 **PPO-RLHF** 推成了行业标准。翻开 `trainer/train_ppo.py`，你会立刻明白它为什么既经典、又让小团队头疼——**显存里要同时住进四个模型**：

1. **Actor（策略模型，可训练）**：就是正在被优化的语言模型 `π_θ`，负责根据 Prompt 采样生成回答。
2. **Critic（价值模型，可训练）**：见 `trainer/train_ppo.py:30` 的 `CriticModel`，继承 `MiniMindForCausalLM`，把词表输出头换成一个 `nn.Linear(hidden_size, 1)`，为**每一个 Token 位置**预测「从这里往下说完，最终大概能拿多少分」。
3. **Reference（参考模型，冻结）**：一份拷贝自 SFT 的原始快照 `π_ref`，用来算 KL 散度惩罚，防止 Actor 为了骗高分把人话说坏（Reward Hacking）。
4. **Reward Model（奖励模型，冻结）**：例如 `internlm2-1_8b-reward`，在整条回答生成完毕后给出标量总分。

```text
Prompt x ──▶ Actor (π_θ) 采样生成回答 y = (y_1, y_2, ..., y_T)
                │
                ├──▶ Reward Model + 规则校验 ──▶ 末尾奖励 r_T
                ├──▶ Reference (π_ref)       ──▶ KL 惩罚（防跑偏）
                └──▶ Critic (V_φ)            ──▶ 每步预期分 V(s_t)
                                                      │
                                                      ▼
                                       GAE 反向递推算出每步优势 A_t
                                                      │
                                                      ▼
                                  更新 Actor (Clip 截断) + Critic (MSE 截断)
```

#### 1. MiniMind 的混合奖励设计

在 `trainer/train_ppo.py:45` 的 `calculate_rewards()` 中，总分并非只信 Reward Model，而是**规则护栏 + RM 打分**叠加：

- **总长度分**：有效回答在 20–800 字之间 `+0.5`，否则 `-0.5`；
- **思考过程分**：若含 `</think>`，思考段在 20–300 字 `+1.0`（否则 `-0.5`），且仅闭合一次 `+0.25`；
- **重复惩罚**：减去 `rep_penalty(answer)`（上游 `#810/#950` 已改为按中文逐字切分）；
- **语义偏好分**：加上 `reward_model.get_score(messages, answer)`。

#### 2. 只有结尾有分数，怎么归功给中间每个 Token？—— GAE

整句写完才拿到一个总分 `r_T`（见 `trainer/train_ppo.py:132`），但梯度要更新中间每个词。PPO 用 **GAE（广义优势估计）** 从后往前反向传递信用（`trainer/train_ppo.py:134`）：

```text
for t = T-1 down to 0:
    δ_t = r_t + γ · V(s_{t+1}) - V(s_t)          # 这一步比 Critic 预期多赚了多少
    A_t = δ_t + γ · λ · A_{t+1}                  # 把后面的惊喜按 γλ 折扣回传
returns_t = A_t + V(s_t)                         # Critic 的回归目标
```

**直觉例子**：假设 Critic 原本觉得这道题最终能拿 `0.4` 分；模型在第 5 步写出了关键辅助线，Critic 瞬间把预期抬高到 `0.9` 分（`δ_5 = +0.5`），哪怕最后总分还没结算，第 5 步也会立刻获得正优势 `A_5 > 0` 被重点强化。

#### 3. Schulman k3 无偏 KL 与 DDP 防死锁早停

源码里有两处非常地道的工程细节值得细看：

- **非负 KL 估计器**（`trainer/train_ppo.py:198`）：不用可能为负的简单差值 `log π - log π_ref`，而是采用 John Schulman 的 **k3 近似**：
  ```text
  k3_kl = exp(log π_ref - log π_θ) - (log π_ref - log π_θ) - 1   (恒 ≥ 0，方差更低)
  ```
- **DDP-safe 早停**（`trainer/train_ppo.py:189` 与 `:213`）：先用 `dist.all_reduce(..., AVG)` 同步所有 GPU 的 `approx_kl`；一旦超过 `early_stop_kl` 触发早停，**不能直接 `continue` 跳过 backward**（否则其他卡会卡死在梯度同步上），而是把 `loss = (...) * 0.0` 走完一次空反向传播！

> **为什么 PPO 后来逐渐被 DPO / GRPO / GSPO 替代？** 不是它原理错了，而是维护 4 个模型（尤其还要训准一个和 Actor 一样大的 Critic）显存翻倍、调参脆弱、吞吐吃紧。

---

### 19.3 DPO 直接偏好优化：去掉 Reward Model 的数学魔法

2023 年 Rafailov 等人提出 **DPO（Direct Preference Optimization）**：既然 PPO 既要单独训练 Reward Model、又要在线采样 rollout，能不能**直接拿成对的「好回答 `y_w` vs 坏回答 `y_l`」一步优化策略模型？**

打开 `trainer/train_dpo.py:34`，整个核心损失函数居然只有 **16 行代码**：

```python
pi_logratios  = chosen_policy_log_probs - reject_policy_log_probs
ref_logratios = chosen_ref_log_probs    - reject_ref_log_probs
logits = pi_logratios - ref_logratios
loss = -F.logsigmoid(beta * logits).mean()
```

#### 1. 这 4 行代码背后的直觉推导

在传统 KL 约束 RLHF 里，最优策略 `π*` 和真实奖励函数 `r(x, y)` 存在一个**解析闭式关系**——把 `r(x, y)` 反解出来，会发现它正比于策略相对参考模型的对数概率比：

```text
隐式奖励： r_θ(x, y) = β · [ log π_θ(y|x) - log π_ref(y|x) ] + β · log Z(x)
```

神奇的事情发生在把它代入 **Bradley-Terry 偏好胜率模型** `P(y_w ≻ y_l | x) = σ(r(x, y_w) - r(x, y_l))` 的瞬间——那个根本算不出来的归一化常数 `log Z(x)` **在相减时精确抵消掉了**！

```text
奖励差 margin = r_θ(x, y_w) - r_θ(x, y_l)
              = β · [ (log π_θ(y_w|x) - log π_ref(y_w|x)) - (log π_θ(y_l|x) - log π_ref(y_l|x)) ]

DPO Loss = -log σ( margin )
```

#### 2. 对梯度求导，看懂 DPO 到底怎么「拉推」

```text
∇_θ L_DPO = -β · σ(-margin) · [ ∇_θ log π_θ(y_w|x) - ∇_θ log π_θ(y_l|x) ]
                 ^^^^^^^^^^     ^^^^^^^^^^^^^^^^^^^   ^^^^^^^^^^^^^^^^^^^
                 错得越狠权重越大     拉高好回答概率          压低坏回答概率
```

- **动态加权 `σ(-margin)`**：当模型已经把 `y_w` 排在 `y_l` 前面很远（`margin ≫ 0`）时，权重趋近 0，不再过度修改；当模型**判断反了**（`margin < 0`）时，权重逼近 1，猛烈纠偏。
- **为什么 `trainer/train_dpo.py:128` 强调学习率 `≤ 5e-8`？** DPO 是**同时压低 `y_l` 概率**的对比损失。一旦学习率过大，容易出现「`chosen` 和 `rejected` 概率一起暴跌、只是 `rejected` 跌得更快」的退化（margin 看似变大，实际生成质量崩坏）。
- **单次合并前向**（`trainer/train_dpo.py:63`）：代码把 `[x_chosen, x_rejected]` 在 batch 维拼在一起做一次 forward，前半切片是 `chosen`，后半切片是 `rejected`，充分利用 GPU 并行。

#### 3. 一个极易踩坑的真实 Bug（上游 PR `#829`）

在 `dataset/lm_dataset.py:149`，`DPODataset` 会以 80% 概率移除空的 `<think>\n\n</think>\n\n` 标签。早期如果对 `chosen` 和 `rejected` **各自独立掷硬币**，模型就会偷懒学到「有空标签 = 坏回答」的伪捷径！PR `#829` 修正为**成对共享同一个 `remove_empty_think` 布尔值**，彻底消除了格式偏差。

> 想亲手拖动 `β` 与 `Δlog π` 看拉推力、loss 曲线和梯度权重怎么跳动？立即打开 [DPO 偏好拉推工作台](#/lab/dpo)。

---

### 19.4 GRPO 与 CISPO：去掉 Critic、组内相对评分

DPO 虽然简单，但它是**离线（Off-Policy）**的：数据集里的好坏回答早已写死，模型无法针对自己「当下新犯的错」在线试错。而 **GRPO（Group Relative Policy Optimization，DeepSeekMath / DeepSeek-R1 普及）** 用一个极其优雅的思路甩掉了 PPO 最重的 Critic 模型：

> **同一道题，让当前模型一口气写 `G` 份回答（MiniMind 默认 `G=6`），谁比这 6 份的平均分高，谁就得正优势；谁比平均分低，谁就得负优势。**

#### 1. 组内相对优势（4 行源码 + 数值演示）

见 `trainer/train_grpo.py:115`：

```python
grouped_rewards = rewards.view(-1, args.num_generations)                # [B, G]
mean_r = grouped_rewards.mean(dim=1).repeat_interleave(args.num_generations)
std_r  = grouped_rewards.std(dim=1, unbiased=False).repeat_interleave(args.num_generations)
advantages = (rewards - mean_r) / (std_r + 1e-4)                        # 零均值、单位方差
```

假设同一道题采出 `G=6` 条回答，得分 `[2.2, 1.8, 0.5, 0.4, -0.3, -1.0]`：
- 组均值 `μ = 0.60`，标准差 `σ ≈ 1.12`；
- 最优回答 `2.2` 的优势 `A = (2.2 - 0.60) / 1.12 = +1.43`（强力强化整条路径）；
- 最差回答 `-1.0` 的优势 `A = (-1.0 - 0.60) / 1.12 = -1.43`（抑制错误路径）；
- **边界情况**：如果 6 条全对或全错（`std_r = 0`），`advantages` 全为 `0`，该题不提供无效梯度！

#### 2. 为什么 MiniMind-3 默认选 `CISPO` 而不是原生 `GRPO`？

对比 `trainer/train_grpo.py:129` 的两个分支：

```python
ratio = torch.exp(per_token_logps - old_per_token_logps)
if args.loss_type == "cispo":
    # 只截断「重要性权重」并 detach，保留 log_prob 的梯度通道！
    clamped_ratio = torch.clamp(ratio, max=args.epsilon_high).detach()   # 默认 5.0
    per_token_loss = -(clamped_ratio * advantages.unsqueeze(1) * per_token_logps - args.beta * per_token_kl)
else:
    # 原生 GRPO：token 级 PPO clip，一旦超界梯度直接归零
    clipped_ratio = torch.clamp(ratio, 1 - args.epsilon, 1 + args.epsilon)
    per_token_loss = -(torch.min(ratio * A, clipped_ratio * A) - args.beta * per_token_kl)
```

**关键洞察（MiniMax-M1 论文指出）**：
在长思维链推理里，真正决定解题成败的往往是极少数**低概率转折 Token**（例如 `"Wait"`、`"等等"`、`"换个思路"`、`"验证一下"`）。策略稍微更新后，这些低概率词的 `ratio = π_θ / π_old` 最容易飙出 `[0.8, 1.2]` 区间：
- **原生 GRPO**：`min(ratio·A, clip(ratio)·A)` 把梯度**整项截断成 0**，导致关键反思词学不动；
- **CISPO**：把 `clamp(ratio, max=5.0)` `.detach()` 当成纯权重系数，**所有 Token 的 `∇ log π_θ(y_t)` 始终畅通**，既防权重爆炸，又保住反思能力！

#### 3. 看 RL 日志的经典误区（上游 PR `#886`）

**千万不要像看 Pretrain/SFT 那样盯着 `Policy Loss` 盼它一路下降！**
因为每一轮 rollout 采样到的 `advantages` 均值恒为 `0`，且策略不断变化，`Actor Loss` 在 `0` 附近震荡甚至小幅抬升都是完全正常的。判断 RL 是否真正在变强，应该看：
1. **`Reward` 均值**是否稳步爬升（配合验证集 GT 命中率防 Reward Hacking）；
2. **`KL_ref`** 是否温和增长而非突然飙升（飙升往往意味着语言崩坏）；
3. **`Avg Response Len`** 是否出现异常暴涨（刷字数）或骤降（敷衍拒答）；
4. **`Adv Std`** 是否长期掉成 `0`（题目太简单或太难，丧失区分度）。

> 建议立刻体验 [PPO · GRPO · CISPO · GSPO 算法对照实验室](#/lab/rl-algo)，直观对比不同算法的截断与稳定性。

---

### 19.5 知识蒸馏与 LoRA：把大模型能力装进小骨架

工业界开源小模型（例如 Qwen 系列里的 0.6B–4B、或用 MoE 教师压出的 Dense 小模型）之所以强得不像小模型，靠的往往不是自己死啃海量 SFT，而是**知识蒸馏（Knowledge Distillation）**；而个人或业务团队低成本定制模型，最常用的是 **LoRA**。

#### 1. 知识蒸馏：为什么软概率比 One-Hot 标注香得多？

普通 SFT 的标签是冷冰冰的 One-Hot：`"北京"` 概率 `1.0`，其余 `6399` 个词全是 `0`。
但教师模型在预测 `"中国的首都是__"` 时，给出的软分布里藏着丰富的**暗知识（Dark Knowledge）**：`北京 0.86`、`南京 0.05`（历史古都）、`上海 0.03`（常见大城市）、`香蕉 0.000001`。

看 `trainer/train_distillation.py:25` 的白盒 Logits 蒸馏实现：

```python
teacher_probs     = F.softmax(teacher_logits / T, dim=-1).detach()
student_log_probs = F.log_softmax(student_logits / T, dim=-1)
kl = F.kl_div(student_log_probs, teacher_probs, reduction='batchmean')
return (T ** 2) * kl
```

- **为什么要除以温度 `T`（默认 `1.5`）？** `T > 1` 把教师尖锐的分布「烫平」，让次高概率的相似词信息显露出来。
- **为什么最后要乘回 `T ** 2`？** 因为 `softmax(z / T)` 对 logits `z` 求导会多出一个 `1 / T` 因子，KL 散度两侧叠加使梯度缩小了 `1 / T²`，乘回 `T²` 才能保证和旁边 `ce_loss` 的梯度量级匹配！
- **混合总损失**（`trainer/train_distillation.py:93`）：`loss = α · ce_loss + (1 - α) · distill_loss`（默认 `α = 0.5`），既听老师的软分布，也不忘标准答案兜底。
- **空 batch 防护（上游 PR `#909`）**：若当前 batch 被 mask 后没有任何有效监督 token（`size(0) == 0`），`F.kl_div(..., reduction='batchmean')` 会除以 `0` 变 `NaN`；第 26 行显式返回 `student_logits.sum() * 0.0` 保持图连通且有限。

#### 2. 离线蒸馏 vs On-Policy 蒸馏（现代旗舰标配）

| 类型 | 采样来源 | 典型代表 | 优缺点 |
| --- | --- | --- | --- |
| **黑盒数据蒸馏** | 教师生成文本 → 学生做 SFT | DeepSeek-R1 蒸馏语料、MiniMind `sft_t2t` | 跨词表/跨架构通用，最易上手；但丢失次优词分布 |
| **白盒 Off-Policy 蒸馏** | 固定数据集上对齐师生 Logits | `trainer/train_distillation.py`（如 MoE→Dense） | 要求同词表；信息密度远高于 SFT |
| **On-Policy 蒸馏** | **学生自己生成轨迹**，教师逐 Token 打分/给 KL | Qwen3 / Qwen3.5 / Qwen4 专家合并与小模型蒸馏 | 消除曝光偏差！学生走偏时老师当场纠偏，数据效率极高 |

#### 3. LoRA：用不到 1% 的参数撬动大模型

见 `model/model_lora.py:6`，冻结原线性层 `in_features → out_features`，旁路挂两层无偏置低秩投影 `A: in_features → rank` 与 `B: rank → out_features`（默认 `rank = 16`，`r ≪ min(in, out)`）：

```text
h = linear(x) + (alpha / rank) · B(A(x))   # A 高斯初始化，B 零初始化 → 第 0 步输出完全等于原模型
```

上游 PR **`#899 / #919`** 做了两项关键加固：
1. 补齐 `alpha / rank` 缩放因子（调整 `rank` 时学习率更稳定）并兼容旧版 checkpoint；
2. 合并回基础权重时**先升到 FP32 累加再转回 FP16**，避免低秩小增量在半精度下被舍入吞掉。

---

### 19.6 Agentic RL 与 RLVR：多轮工具调用与 Observation Mask

2025–2026 年大模型最惊艳的跃迁，来自 **RLVR（可验证奖励强化学习）** 与 **Agentic RL（多轮环境交互强化学习）**——模型不再只写一段话交差，而是像工程师一样 **「思考 → 调工具 → 看返回结果 → 再思考 → 修正 → 交出答案」**。

MiniMind-3 在 `trainer/train_agent.py` 里用不到 500 行代码完整实现了一套多轮 Tool-Use RL 闭环（内置 6 个确定性工具：`calculate_math`、`unit_converter`、`get_current_weather`、`get_current_time`、`get_exchange_rate`、`translate_text`）。

```mermaid
flowchart LR
  U["User 提问<br/>mask = 0"] --> T1["Turn 1: 模型思考 + tool_call<br/>mask = 1 (算梯度)"]
  T1 --> O1["Env 工具返回 JSON<br/>mask = 0 (屏蔽!)"]
  O1 --> T2["Turn 2: 依据结果再推理/回答<br/>mask = 1 (算梯度)"]
  T2 --> R["规则验真 Reward<br/>工具对齐 + GT 数值校验"]
  R --> UP["CISPO / GRPO 更新策略"]
```

#### 1. 最容易写错的细节：Observation Mask（屏蔽工具返回）

在多轮轨迹里，`<tool_response>{"result": "1024"}</tool_response>` 是**外部环境**吐出来的，不是模型自己决定的。如果忘掉把它 mask 成 `0`，RL 会试图「惩罚或奖励」工具返回的数字，直接污染策略梯度！

`trainer/train_agent.py:140` 用了一个非常巧妙的**临时边界标记技巧**：
1. 把本轮 `assistant_message["content"]` 末尾临时拼上唯一 marker `<|agent_observation_{id}_{len}|>`；
2. 调一次 `tokenizer.apply_chat_template(...)` 生成完整多轮文本；
3. 立刻还原 `assistant_message["content"]`，按 marker 精确 `partition` 出「环境新增的 Observation 文本片段」；
4. 对这段 `obs_delta` 的全部 token 写入 **`response_mask.extend([0] * len(obs_delta))`**（第 152 行）！

#### 2. 确定性 RLVR 奖励拆解（`trainer/train_agent.py:221`）

当样本带有工具与标准答案 `gt`（例如 `agent_rl_math.jsonl`）时，**完全不需要加载 1.8B Reward Model**，直接用客观规则打分（总分截断到 `[-3.0, +3.0]`）：

| 评分项 | 计算规则 | 目的 |
| --- | --- | --- |
| **标签闭合** | `-0.5 × |count(<tool_call>) - count(</tool_call>)|` | 杜绝半截 XML 标签 |
| **工具对齐分** | 合法调用次数与 `len(gt)` 一致 `+0.5`，否则 `-0.5 × gap` | 防止瞎调工具或少调工具 |
| **GT 数值验真** | `validate_gt_in_text()` 容差 `1e-6`，命中率 `× 2.5` | 核心结果奖励（支持千分位逗号清洗） |
| **未完成惩罚** | 跑满 `max_turns=3` 仍在调工具未给出终答 `-0.5` | 逼模型学会及时收尾 |
| **重复惩罚** | `-rep_penalty(final_text)`（中文逐字切分） | 防止复读刷分 |

上游 PR **`#952`** 进一步细化了 `execute_tool()`（`trainer/train_agent.py:85`），明确区分「未知工具」「当前样本未提供工具」「参数无效」「执行异常」四类报错返回 JSON，让模型在多轮 RL 中真正学会**读懂报错并自我修正**。

> 本站的 [Colab 真实训练实录](#/training) 第 4 阶段，正是直接运行 `agent_rl_math.jsonl` + 这套零 RM 确定性 RLVR 闭环！
