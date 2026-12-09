// 全站 23 台交互实验的白话导读与「训练 / 优化前后效果对比」数据表
// 统一注入每个实验室动画下方（含独立页 #/lab/<id> 与章节正文 :::lab 内嵌）
export const LAB_OUTCOMES = {
  tokens: {
    badge: '分词后的效果',
    title: '把文字切成“编号积木”，模型才能开始算数学',
    glossary: 'Token = 模型眼里的最小文字单元（可能是半个汉字、一个词或一个标点），BPE 会把常见词合并成 1 块以省长度。',
    input: '「你好，世界！」或生僻汉字',
    before: '直接喂原始文本字符串 → 神经网络只能算数字，根本读不懂；若按单个 UTF-8 字节喂，一句话会变长 3 倍。',
    after: '切成紧凑整数 ID 序列（如 #1968, #294），既能 100% 无损还原任何生僻字/代码，又大幅节省上下文长度。',
  },
  transformer: {
    badge: '架构设计效果',
    title: '让模型同时看懂长距离关系，且深层训练不崩溃',
    glossary: 'Pre-Norm = 先归一化再计算，防止梯度爆炸；RoPE = 用旋转角度编码词与词的相对距离；自回归 = 一次猜一个词拼回去继续猜。',
    input: '长句中相隔几十个词的主语和代词',
    before: '老式 RNN 只能逐字串行记笔记，句子一长前面就忘光；Post-Norm 层数一深容易训练发散。',
    after: '整句并行看上下文、8 层/40 层残差直通稳定收敛，且凭 RoPE 能感知“相隔 3 个词”的相对位置关系。',
  },
  qkv: {
    badge: '注意力计算效果',
    title: '让每个词自己决定“该重点参考前面哪个词”',
    glossary: 'Q（我在找什么）· K（我是什么标签）算出相关性，÷√d_k 防止分数过大导致 Softmax 僵死，再按权重汇总 V（实际内容）。',
    input: '「小猫 吃 苹果」（当前词：吃）',
    before: '若直接算 x·xᵀ（不区分 Q/K/V），每个词最像自己，抓不住动宾关系；不除 √d_k 时 Softmax 会变“非 0 即 1”失去梯度。',
    after: '「吃」能精准把高权重分配给「小猫 / 苹果」，汇总出带语境的新向量，让模型理解“谁在吃什么”。',
  },
  'mha-gqa': {
    badge: '多头与 GQA 效果',
    title: '多角度同时理解句子，同时把 KV 显存砍掉一半',
    glossary: 'MHA = 每个头独享一套 K/V 笔记；GQA = 多个提问头共享同一份 K/V 笔记（MiniMind-3 为 8Q 共享 4KV）。',
    input: '「我把杯子放桌上，它摔碎了」（理解“它”指谁）',
    before: '单头注意力只能盯一种关系；标准 MHA 虽然多角度，但 32K 长文下 KV 显存翻倍（768 MiB）。',
    after: '8 个头分工看指代、语法、语义，且 GQA 共享 K/V 后几乎不掉效果，32K 显存直接从 768 MiB 压到 384 MiB。',
  },
  attention: {
    badge: '因果掩码效果',
    title: '训练时蒙住“未来答案”，防止模型作弊抄题',
    glossary: '因果掩码（Causal Mask）= 把矩阵右上角填成 −∞，让每个词只能看自己和左边，绝不能偷看右边。',
    input: '「中国的首都是北京」',
    before: '如果不加掩码，算“是”的时候模型已经偷看到后面的“北京”，训练 Loss 假装很低，真到聊天时完全不会猜。',
    after: '一次前向就能安全并行训练 6 道“根据前文猜下一词”的题，线上逐字生成时表现与训练完全一致。',
  },
  training: {
    badge: '预训练 Pretrain 后的效果',
    title: '让随机乱码的权重，真正学会语言规律与续写',
    glossary: '前向 = 猜下一词并算猜错多少（Loss）；反向 = 追责每个参数该往哪调（梯度）；优化器 = 按步长改权重。',
    input: '输入：「中国的首都是」',
    before: '训练前（随机初始化）：输出完全乱码（如「走啊#水了」），Loss ≈ ln(6400) ≈ 8.76。',
    after: '预训练后（Pretrain）：能顺畅接下文「北京，历史悠久…」，掌握语法和常识，但还分不清“提问 vs 回答”。',
  },
  lr: {
    badge: '学习率调度效果',
    title: '起步稳、中期快、后期精细打磨，避免半路训炸',
    glossary: 'Warmup = 前期慢慢加大步子防震荡；余弦退火 = 后期按 cos 曲线平滑缩小步子，稳稳落进低 Loss 谷底。',
    input: '全周期预训练 / 微调过程',
    before: '一开始步子太大 → 梯度爆炸、Loss 飙成 NaN；全程固定步子 → 后期在谷底来回晃，精度提不上去。',
    after: '前期平稳热身，中期高速下降，尾声微调收敛，同等算力下最终验证集 Loss 明显更低更稳。',
  },
  'vram-budget': {
    badge: '显存规划效果',
    title: '开跑前一眼算出“会不会 OOM 爆显存”，选对精度和卡',
    glossary: '训练显存远不止模型权重：还要加上梯度、AdamW 两份状态和前向激活值（常是权重的 4–8 倍）。',
    input: '在 16GB T4 / 24GB 4090 上决定能否训练或部署',
    before: '盲目拉大 batch 或用 FP32 全参训练 → 跑两步直接 CUDA Out of Memory 报错中断。',
    after: '精准搭配 BF16/FP16、LoRA、梯度检查点或 INT4 量化，把显存压在红线以内，顺畅跑完训练或推理。',
  },
  'chat-template': {
    badge: '对话模板效果',
    title: '给“系统 / 用户 / 助手 / 工具”贴清边界标签',
    glossary: 'ChatML 控制符（如 <|im_start|> / <|im_end|>）就像剧本里的角色名和场记牌，告诉模型谁在说话、何时闭嘴。',
    input: '多轮对话 + 外部工具返回结果（JSON）',
    before: '把问题和答案硬拼成一段纯文本 → 模型分不清哪句是用户问的、哪句是工具查的，甚至自己替用户继续提问。',
    after: '模型清晰识别角色切换、知道什么时候该调工具、什么时候该输出 <|im_end|> 停笔，多轮对话不再串台。',
  },
  labels: {
    badge: '对话微调 SFT 后的效果',
    title: '只学“怎么回答”，不再像预训练那样僵硬续写',
    glossary: '−100 屏蔽线 = PyTorch 交叉熵遇到 label = −100 时直接跳过不扣分，提问照常读懂，但只对助手回答改权重。',
    input: '用户：「你好，介绍一下自己」',
    before: '不屏蔽提问 / 仅预训练：可能僵硬续写「？你叫什么名字？今年几岁？」——顺着问题继续编问题。',
    after: 'SFT 微调后：分清用户与自己，礼貌回答「你好！我是 MiniMind 助手…」，并在说完后主动停笔结束。',
  },
  lora: {
    badge: 'LoRA 微调后的效果',
    title: '只改约 1%–2% 的外挂小参数，低显存定制专属风格',
    glossary: '冻结庞大原权重 W，旁边挂一对细长的低秩矩阵 A×B 学增量；推理前把 A×B 加回 W，速度零损失。',
    input: '单张消费级显卡定制客服 / 代码 / 领域话术',
    before: '全量微调要存整套梯度和优化器状态，显存翻几倍，且容易“学了新任务忘了老常识”。',
    after: '显存大幅下降、训练快、一个底座可挂多套几 MB 的业务 LoRA；合并后推理延迟与原模型完全一致。',
  },
  dpo: {
    badge: 'DPO 对齐后的效果',
    title: '不用单独训奖励模型，直接把回答调得“更合人类心意”',
    glossary: '给同一问题配「好回答 y_w vs 差回答 y_l」，像拔河一样拉高好回答概率、压低差回答概率。',
    input: '同一提问的一对“高质量 vs 敷衍/胡说”回答',
    before: '仅 SFT 的模型：虽然会对话，但容易啰嗦、死板、编造事实，或者在敏感问题上把握不好分寸。',
    after: 'DPO 对齐后：语气更自然、重点更清晰、减少幻觉与拒答过头，且比传统 PPO 省掉一半显存和调参难度。',
  },
  'rl-algo': {
    badge: '强化学习 RLHF (RL) · 拉开差距的关键',
    title: '涌现真正「推理能力」，甚至顿悟出解决未知问题的“超级审美”',
    glossary: 'RL 是不同大模型拉开代差的关键阶段：GRPO 同题写 6 份草稿组内互比，GSPO 按整句几何平均防 MoE 震荡。喂给模型好的推理过程数据与严谨高质量的 Code 代码，能逼出内在判断力与“超级审美”，不再只会死背训练题。',
    input: '数学 / 逻辑 / 严谨 Code 编程题（含从未见过的新问题）',
    beforeLabel: 'RL 前（靠模仿、易蒙错）',
    before: '仅 SFT 的模型：偏重模仿见过的话术，遇到复杂题容易顺嘴蒙错（如误算 −257），很少主动拆解验算。',
    afterLabel: 'RL 后（强推理能力 + 泛化“超级审美”）',
    after: '会分步推演、反思纠错与调工具验算；从高质量推理链和优雅代码中沉淀出“超级审美”，能独立攻克没见过的新难题，且 MoE 训练更稳。',
  },
  sampling: {
    badge: '解码采样效果',
    title: '同一份模型权重，按场景自由切换“严谨准确”或“创意发散”',
    glossary: '温度 T 控制概率尖锐度；Top-K 只留前 K 名；Top-P 只留累计概率前 P 的候选词，砍掉离谱长尾词。',
    input: '模型刚算出的 6,400 个候选词分数',
    before: '永远只选第 1 名（贪心）→ 写文案死板且容易车轱辘重复；完全不截断高 T → 偶尔抽中胡言乱语。',
    after: '写代码/做数学用低 T（0.1–0.3）稳准狠；聊天写作配 T=0.7 + Top-P=0.9，既流畅自然又不跑偏。',
  },
  cache: {
    badge: '开启 KV Cache 后的效果',
    title: '每吐一个新字不再重读全文，推理速度提升数倍至数十倍',
    glossary: '历史词的 K/V 算一次就存进显存，下一轮只需算最新 1 个词的 Q 并直接复用旧笔记（O(n²) → O(n)）。',
    input: '生成 1,000 字长回答',
    before: '无缓存：吐第 1000 字时要把前面 999 字全部重新算一遍，越写越卡、算力暴涨。',
    after: '开 KV Cache：每步只算 1 个新词，首字后流式吐字丝滑恒速（代价是占用一定显存存历史 K/V）。',
  },
  'paged-attn': {
    badge: 'vLLM 分页后的效果',
    title: '像操作系统内存分页一样管显存，并发能力提升数倍',
    glossary: 'PagedAttention 把 KV 切成固定 64-tok 小块按需分配；相同系统提示词直接共享同一份物理块（Prefix Caching）。',
    input: '高并发多用户同时聊天（共享长系统提示词）',
    before: '传统连续预留：不管用户问几句话都先按最大长度占位，60%–80% 显存被白白浪费。',
    after: '碎片几乎清零，公共前缀零重复计算，同一张 GPU 能同时服务 2–5 倍以上的在线请求。',
  },
  qwen4: {
    badge: '前沿混合架构效果',
    title: '拥有 35B 的知识面，只花 ~3B 的计算量，还扛住 1M 长文',
    glossary: '每 4 层用 3 层轻量速读（定长状态）+ 1 层精读（QSA），再配合 256 选 8 稀疏专家分工（MoE）。',
    input: '一次性分析整本代码库 / 超长文档',
    before: '传统全稠密 + 全注意力：每个字唤醒 100% 参数且每层存满 KV，长文本瞬间爆显存、成本极高。',
    after: '仅 1/4 层需存 KV、每字仅激活约 8.5% 参数，在超长上下文和低成本推理间取得极佳平衡。',
  },
  'colab-run': {
    badge: '四阶段真实实训效果',
    title: '亲眼看到一块免费 T4 显卡如何把模型从乱码训成会推理',
    glossary: '100% 读取自真实 Colab Tesla T4 训练日志 JSON，横跨 Pretrain → SFT → DPO → RLVR 四个完整阶段。',
    input: '从零开始的 64M MiniMind-3 权重',
    before: '纸上谈兵只看公式，不知道真实 Loss 降多快、DPO 胜率怎么涨、RL 时为何不能只看 Policy Loss。',
    after: '对照真实曲线与阶段对话样例：Pretrain 降到通顺续写 → SFT 学会对话 → DPO 偏好胜率提升 → RLVR 算对题目。',
  },
  frontier: {
    badge: '选型决策效果',
    title: '一图看清 2026 全球开源模型“谁最聪明、谁最省钱”',
    glossary: 'Pareto 前沿线上的模型代表“同价位最聪明”或“同智能最便宜”，帮你避开性价比落后的型号。',
    input: '业务落地需要在 19 个热门模型里选底座',
    before: '只看厂商宣传榜单，容易花大价钱买到又贵又慢、激活参数过大的模型。',
    after: '结合智能分、单价与稀疏激活比快速锁定最优性价比底座，一眼分清旗舰推理 vs 轻量高并发场景。',
  },
  'flash-attn': {
    badge: 'FlashAttention 效果',
    title: '数学结果 100% 一致，但速度更快、超长文本不再 OOM',
    glossary: '把大矩阵拆成小块放进 GPU 超快片上 SRAM，边扫边用 Online Softmax 修正最大值，绝不把 N×N 巨矩阵写回 HBM。',
    input: '32K / 128K 长序列注意力计算',
    before: '朴素实现要物化 N×N 注意力矩阵：32K 序列单层就吃掉数十 GB 显存，且 90% 时间卡在搬运数据。',
    after: '显存从 O(N²) 降为 O(N)，HBM 读写大幅减少，长上下文训练和推理提速 2–4 倍且零精度损失。',
  },
  'parallel-3d': {
    badge: '分布式并行效果',
    title: '单卡装不下的百亿/千亿模型，拆给多张 GPU 协作训练',
    glossary: 'ZeRO/FSDP 切分优化器与权重省显存；TP 拆单层矩阵；PP 按层流水线；EP 把不同 MoE 专家分到不同卡。',
    input: '7B / 70B / 671B MoE 大模型多机多卡训练',
    before: '普通 DDP 每张卡存一份完整副本 → 超过单卡显存上限直接启动失败。',
    after: '按模型大小和互联带宽（NVLink / IB）合理组合切分，单卡显存压进安全线，千卡高效并行扩展。',
  },
  'scaling-law': {
    badge: '数据与配比规划效果',
    title: '同样一笔算力预算，算出“训多大参数 × 喂多少数据”最划算',
    glossary: 'Chinchilla 法则给出训练最优约 D ≈ 20N；若模型上线后要被调用几十亿次，则故意“小模型多喂数据”（过训）。',
    input: '固定一笔 GPU 预算与原始网页语料',
    before: '随便拍脑袋定模型大小、直接喂没清洗的重复脏数据 → 烧光预算却训出“又大又笨”的模型。',
    after: '经 7 级清洗去重 + 按 Chinchilla / 过训法则配比，同样花钱能训出更聪明、线上推理更便宜的模型。',
  },
  'spec-decode': {
    badge: '投机解码与 PD 分离效果',
    title: '不掉一点点质量，让大模型吐字提速 2–3 倍、延迟更稳',
    glossary: '小模型一次快猜多词，大模型一次并行验收（数学保证 100% 无损）；PD 分离把“读长题”和“逐字答”拆到不同机器。',
    input: '代码补全 / RAG 长文档高并发在线服务',
    before: '大模型逐字串行吐字吃不满算力；长 Prompt 一来，把正在流式聊天的老用户全卡顿住。',
    after: '代码/确定性任务吞吐提升 2–3× 且输出分布严格不变；PD 分离让首字延迟（TTFT）和吐字流畅度（ITL）互不打架。',
  },
};

const esc = s => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

export function renderOutcomeCardMarkup(info, variant = 'lab') {
  if (!info) return '';
  const isHero = variant === 'hero';
  return `<div class="inst-outcome-card ${isHero ? 'is-hero' : 'is-lab'}" role="region" aria-label="${esc(info.badge)}">
    <div class="inst-outcome-head">
      <span class="inst-outcome-badge">${esc(info.badge)}</span>
      <strong class="inst-outcome-title">${esc(info.title)}</strong>
    </div>
    ${info.glossary ? `<p class="inst-outcome-glossary"><b>白话解释：</b>${esc(info.glossary)}</p>` : ''}
    <div class="inst-outcome-grid">
      <div class="inst-outcome-cell is-input">
        <small>① 举个例子 / 场景</small>
        <p>${esc(info.input)}</p>
      </div>
      <div class="inst-outcome-cell is-before">
        <small>② ${esc(info.beforeLabel || '训练 / 优化前')}</small>
        <p>${esc(info.before)}</p>
      </div>
      <div class="inst-outcome-cell is-after">
        <small>③ ${esc(info.afterLabel || '训练 / 优化后效果')}</small>
        <p>${esc(info.after)}</p>
      </div>
    </div>
  </div>`;
}

export function injectLabOutcome(root, id) {
  const info = LAB_OUTCOMES[id];
  if (!root || !info) return;
  if (root.querySelector('.inst-outcome-card')) return;
  const tpl = document.createElement('template');
  tpl.innerHTML = renderOutcomeCardMarkup(info, 'lab').trim();
  const card = tpl.content.firstElementChild;
  const foot = root.querySelector('.inst-foot');
  if (foot && foot.parentElement) {
    foot.before(card);
  } else {
    const shell = root.querySelector('.inst-shell') || root;
    shell.append(card);
  }
}
