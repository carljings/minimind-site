// V8.1 交互实验室套件（Labs 01–07）— 瑞士科学铜版全景 SVG 交互仪器
// 所有动画共享 src/svg-plate.js 的双线框、十字准星、45° 斜纹与 getPointAtLength rAF 脉冲。
// 诚实声明：Token ID 与 UTF-8 字节 100% 实测自 model/tokenizer.json（6,400 词表）；
//          形状、采样规则与学习率公式对齐项目真实源码；教学注意力分数与 Logit 明确标注。

import {
  nextPlateUid, esc, clamp, reduceMotion,
  plateDefs, plateChrome, plateWrap, crosshair, createPulseRunner,
} from './svg-plate.js';
import { mountDpoLab, mountRlAlgoLab, mountQwen4Lab, mountFrontierLab } from './labs-v6.js';
import { mountTransformerLab, mountQkvLab, mountMhaGqaLab } from './labs-transformer.js';
import { mountChatTemplateLab, mountLoraLab, mountPagedAttnLab, mountVramBudgetLab } from './labs-v9.js';
import { mountFlashAttnLab, mountParallel3dLab, mountScalingLawLab, mountSpecDecodeLab } from './labs-v10.js';
import { mountTrainingView } from './training-view.js';

export const labStages = [
  { id: 'core',       roman: 'I',   title: '分词与 Transformer 核心', sub: 'PART 01–02 · 从字节编码到 QKV、多头与 RoPE' },
  { id: 'pretrain',   roman: 'II',  title: '预训练闭环与显存',        sub: 'PART 02 · 前向反向、学习率退火与显存账本' },
  { id: 'sft',        roman: 'III', title: '对话微调与高效适配',      sub: 'PART 03–04 · ChatML 协议、−100 掩码与 LoRA' },
  { id: 'align',      roman: 'IV',  title: '偏好对齐与强化学习',      sub: 'PART 04 · DPO 偏好拉推与 GRPO/CISPO/GSPO' },
  { id: 'inference',  roman: 'V',   title: '推理引擎、实训与前沿',    sub: 'PART 05–06 · 采样、KV 分页、Qwen4 与真实 T4 曲线' },
  { id: 'industrial', roman: 'VI',  title: '工业系统与扩展定律',      sub: 'PART 07 · FlashAttention、3D/EP 并行、Scaling Law 与投机解码' },
];

// 按真实教学先后顺序排列（保留原 no 编号与 id 路由，确保全站跨章引用零断链）
export const experiments = [
  // Stage I · 分词与 Transformer 核心 (5)
  { id: 'tokens',        stage: 'core',      no: '01', title: '一个汉字，几个 Token？', short: 'Token 拆解', tag: 'UTF-8 / BPE', description: '把词句拆到字节与特殊标记，再沿铜版连线亲手拼回去。', lesson: 'c-01-2' },
  { id: 'transformer',   stage: 'core',      no: '13', title: 'Transformer 架构全景与 RoPE 旋转', short: 'Block 与 RoPE', tag: 'DECODER / PRE-NORM / ROPE', description: '解剖单层 Block、对比 Pre/Post-Norm 与三大家族，拖动 m/n 验证 RoPE 相对旋转。', lesson: 'c-02-0' },
  { id: 'qkv',           stage: 'core',      no: '14', title: 'Q / K / V 矩阵投影与缩放点积手算', short: 'QKV 点积手算', tag: 'QKV / SOFTMAX / √d_k', description: '4 维精确小数逐步演算 Q·Kᵀ → ÷√d_k → Softmax → ×V，对比不缩放饱和与 x·xᵀ。', lesson: 'c-02-0' },
  { id: 'mha-gqa',       stage: 'core',      no: '15', title: '多头注意力：MHA · GQA · MQA', short: '多头与 GQA', tag: 'MHA / GQA / MQA / W_O', description: '切换 8Q:8KV / 8Q:4KV / 8Q:1KV，看 768d 切片、repeat_kv、8 头弧线与 W_o 融合。', lesson: 'c-02-0' },
  { id: 'attention',     stage: 'core',      no: '03', title: '当前位置，能看见谁？', short: '因果注意力', tag: 'CAUSAL ATTENTION', description: '联动下三角掩码矩阵与贝塞尔因果弧，实时调节 √d_k 锐度。', lesson: 'c-02-2' },
  // Stage II · 预训练闭环与显存 (3)
  { id: 'training',      stage: 'pretrain',  no: '02', title: '一次预测，怎样变成学习', short: '训练闭环', tag: 'FORWARD / BACKWARD', description: '沿前向与反向双轨闭环，观察张量形状、梯度回传与参数更新。', lesson: 'c-02-4' },
  { id: 'lr',            stage: 'pretrain',  no: '07', title: 'Warmup 与余弦退火，学习率怎么走？', short: '学习率调度', tag: 'WARMUP / COSINE', description: '对照上游 get_lr()，联动余弦退火曲线与实时 cos(θ) 相位圆。', lesson: 'c-02-5' },
  { id: 'vram-budget',   stage: 'pretrain',  no: '19', isNew: true, title: '训练与推理显存账本堆积仪', short: '显存账本', tag: 'VRAM / ADAMW / OOM', description: '对比 MiniMind 至 Qwen4 在不同精度与 GPU 下的显存堆积塔与 OOM 红线。', lesson: 'c-02-6' },
  // Stage III · 对话微调与高效适配 (3)
  { id: 'chat-template', stage: 'sft',       no: '16', isNew: true, title: 'Chat Template & Tool Call 拼装器', short: '对话模板', tag: 'CHATML / #1–#26 / OBS', description: '实时看 JSON 对话编译成真实控制符流，并标注 tool_response 的 −100 掩码。', lesson: 'c-03-2' },
  { id: 'labels',        stage: 'sft',       no: '04', title: '题目不评分，答案才评分', short: 'SFT 评分区域', tag: 'LABELS / LOSS', description: '沿错位 1 格对角走廊，观察 −100 梯度闸门如何挡住题目反传。', lesson: 'c-03-3' },
  { id: 'lora',          stage: 'sft',       no: '17', isNew: true, title: 'LoRA 低秩旁路与参数压缩仪', short: 'LoRA 低秩', tag: 'LOW-RANK / MERGE', description: '拖动秩 r 与 α 看冻结主干与 A/B 瓶颈动态缩放，一键切换推理期零延迟合并。', lesson: 'c-04-5' },
  // Stage IV · 偏好对齐与强化学习 (2)
  { id: 'dpo',           stage: 'align',     no: '08', title: 'DPO 怎样拉高好回答、压低坏回答？', short: 'DPO 偏好拉推', tag: 'RLHF / BRADLEY-TERRY', description: '偏好拔河拓扑联动损失/梯度双曲线，演示双降退化与 #829 掩码。', lesson: 'c-04-3' },
  { id: 'rl-algo',       stage: 'align',     no: '09', title: 'PPO · GRPO · CISPO · GSPO 算法对照', short: 'RL 算法稳定性', tag: 'GRPO / CISPO / GSPO', description: 'G=6 实时优势桑基联动比率示波器，对比 Token 裁剪与序列几何平均。', lesson: 'c-04-4' },
  // Stage V · 推理引擎、实训与前沿 (6)
  { id: 'sampling',      stage: 'inference', no: '06', title: '温度与核采样，怎样选下一个字？', short: '采样解码', tag: 'TEMP / TOP-K / TOP-P', description: '五段式过滤漏斗：惩罚重排、Top-K 闸门、Top-P 核柱与随机抽样。', lesson: 'c-02-3' },
  { id: 'cache',         stage: 'inference', no: '05', title: '每写一个字，都重读全文？', short: 'KV Cache', tag: 'PREFILL / DECODE', description: '对比逐词复用与全量重算，实时追踪 O(n) vs O(n²) 与显存标尺。', lesson: 'c-05-5' },
  { id: 'paged-attn',    stage: 'inference', no: '18', isNew: true, title: 'vLLM PagedAttention 显存分页', short: 'KV 分页', tag: '64-TOK BLOCK / PREFIX', description: '对比传统连续预留碎片浪费 vs vLLM 块表映射与 Prefix Caching 前缀共享。', lesson: 'c-05-5' },
  { id: 'qwen4',         stage: 'inference', no: '10', title: 'Qwen4-35B-A3B 混合架构与 256 专家路由', short: 'Qwen4 混合架构', tag: '3:1 HYBRID / 256E MOE', description: '可点击 40 层 3:1 全脊柱、256→8 扇形路由与 1M 显存缩放双曲线。', lesson: 'c-06-4' },
  { id: 'colab-run',     stage: 'inference', no: '11', title: 'Colab 四阶段真实训练曲线回放', short: 'Colab 实训回放', tag: 'REAL GPU TELEMETRY', description: '回放 Pretrain → SFT → DPO → RLVR 真实 GPU 指标、比率偏差与生成对比。', lesson: 'c-06-2' },
  { id: 'frontier',      stage: 'inference',  no: '12', title: '2026-12 全球开源模型前沿图谱', short: '开源前沿图谱', tag: 'AA INDEX v5.0.2', description: '全景散点 + Pareto 效率前沿 + 右侧标本卡，对比 19 个前沿开源模型。', lesson: 'c-06-5' },
  // Stage VI · 工业系统与扩展定律 (4)
  { id: 'flash-attn',    stage: 'industrial', no: '20', isNew: true, title: 'GPU Roofline 与 FlashAttention 分块仪', short: 'FlashAttn / Roofline', tag: 'SRAM TILING / ONLINE SOFTMAX', description: '推演 4×4 SRAM 分块与 Online Softmax 重标定，切换 H100/A100/4090/T4 屋顶线。', lesson: 'c-07-1' },
  { id: 'parallel-3d',   stage: 'industrial', no: '21', isNew: true, title: 'ZeRO / FSDP 与 3D / EP 分布式切分仪', short: '3D / EP 并行', tag: 'ZERO-3 / TP / PP / EP', description: '切换 7B–671B MoE 与 4–64 卡，对比单卡静态显存分片与集合通信脉冲。', lesson: 'c-07-2' },
  { id: 'scaling-law',   stage: 'industrial', no: '22', isNew: true, title: 'Chinchilla Scaling Law 与数据配比仪', short: 'Scaling Law', tag: 'ISOFLOPS / DATA FUNNEL', description: '拖动算力预算 C 与 D/N 比例，观察最优解、推理过训与 7 级数据清洗漏斗。', lesson: 'c-07-3' },
  { id: 'spec-decode',   stage: 'industrial', no: '23', isNew: true, title: '投机解码与 PD 分离调度仪', short: '投机解码 / PD', tag: 'DRAFT+VERIFY / PD SPLIT', description: '模拟无损 Draft+Verify 接受率加速比，对比 Static / Continuous / PD 分离甘特图。', lesson: 'c-07-4' },
];

// =========================================================================
// 实测数据常量
// =========================================================================

// Lab 01: 全部 Token ID 与 UTF-8 字节经 model/tokenizer.json（6,400 词表）实测校验
const TOKEN_SAMPLES = {
  '顾川': {
    unit: '2 个汉字',
    chars: [
      { ch: '顾', range: [0, 3] },
      { ch: '川', range: [3, 6] },
    ],
    bytes: ['e9', 'a1', 'be', 'e5', 'b7', '9d'],
    parts: [
      { id: 3087, text: '顾', raw: 'é¡¾', bytes: 'e9 a1 be', range: [0, 3] },
      { id: 427,  text: '字节片段', raw: 'å·', bytes: 'e5 b7', range: [3, 5] },
      { id: 287,  text: '字节片段', raw: 'Ŀ', bytes: '9d', range: [5, 6] },
    ],
    note1: 'UTF-8 把“顾川”编码为 6 个字节（每个汉字占 3 字节），ByteLevel 为每个字节分配可打印字符。',
    note2: 'BPE 按词表频次贪心合并。“川”的 3 个字节在 6,400 小词表里被拆到 #427 与 #287 两个 Token。',
  },
  '你好': {
    unit: '2 个汉字',
    chars: [
      { ch: '你', range: [0, 3] },
      { ch: '好', range: [3, 6] },
    ],
    bytes: ['e4', 'bd', 'a0', 'e5', 'a5', 'bd'],
    parts: [
      { id: 1968, text: '你好', raw: 'ä½łå¥½', bytes: 'e4 bd a0 e5 a5 bd', range: [0, 6] },
    ],
    note1: 'UTF-8 把“你好”编码为 6 个字节，再送入 ByteLevel 与 BPE 合并器。',
    note2: '高频双字词“你好”的 6 个字节被一次性压成单个 Token #1968 —— 两字一码。',
  },
  '大模型': {
    unit: '3 个汉字',
    chars: [
      { ch: '大', range: [0, 3] },
      { ch: '模', range: [3, 6] },
      { ch: '型', range: [6, 9] },
    ],
    bytes: ['e5', 'a4', 'a7', 'e6', 'a8', 'a1', 'e5', '9e', '8b'],
    parts: [
      { id: 565,  text: '大', raw: 'å¤§', bytes: 'e5 a4 a7', range: [0, 3] },
      { id: 1135, text: '模型', raw: 'æ¨¡åŀĭ', bytes: 'e6 a8 a1 e5 9e 8b', range: [3, 9] },
    ],
    note1: '“大模型”3 个常用汉字共 9 个 UTF-8 字节（每字 3 字节）。',
    note2: '高频词“模型”合并为 1 个 Token（#1135），“大”单独占 1 个 Token（#565）。',
  },
  '深度学习': {
    unit: '4 个汉字',
    chars: [
      { ch: '深', range: [0, 3] },
      { ch: '度', range: [3, 6] },
      { ch: '学', range: [6, 9] },
      { ch: '习', range: [9, 12] },
    ],
    bytes: ['e6', 'b7', 'b1', 'e5', 'ba', 'a6', 'e5', 'ad', 'a6', 'e4', 'b9', 'a0'],
    parts: [
      { id: 3508, text: '深度学习', raw: 'æ·±åº¦åŃ¦ä¹ł', bytes: 'e6 b7 b1 e5 ba a6 e5 ad a6 e4 b9 a0', range: [0, 12] },
    ],
    note1: '4 个汉字对应 12 个 UTF-8 字节。',
    note2: '在中文技术语料中极高频，12 个字节被压成 1 个 Token（#3508）—— 四字一码，压缩率 12 B/tok。',
  },
  'MiniMind': {
    unit: '8 个 ASCII 字符',
    chars: [
      { ch: 'M', range: [0, 1] }, { ch: 'i', range: [1, 2] }, { ch: 'n', range: [2, 3] }, { ch: 'i', range: [3, 4] },
      { ch: 'M', range: [4, 5] }, { ch: 'i', range: [5, 6] }, { ch: 'n', range: [6, 7] }, { ch: 'd', range: [7, 8] },
    ],
    bytes: ['4d', '69', '6e', '69', '4d', '69', '6e', '64'],
    parts: [
      { id: 80,  text: 'M', raw: 'M', bytes: '4d', range: [0, 1] },
      { id: 301, text: 'in', raw: 'in', bytes: '69 6e', range: [1, 3] },
      { id: 108, text: 'i', raw: 'i', bytes: '69', range: [3, 4] },
      { id: 80,  text: 'M', raw: 'M', bytes: '4d', range: [4, 5] },
      { id: 916, text: 'ind', raw: 'ind', bytes: '69 6e 64', range: [5, 8] },
    ],
    note1: 'ASCII 字符每个仅占 1 字节，共 8 个字节。',
    note2: '6,400 小词表优先覆盖高频中文与常见英文子词，专有名词 MiniMind 被切为 5 个子词片段。',
  },
  '<think>': {
    unit: 'Special Token',
    special: true,
    chars: [{ ch: '<think>', range: [0, 7] }],
    bytes: ['3c', '74', '68', '69', '6e', '6b', '3e'],
    parts: [
      { id: 25, text: '特殊标记（原子 ID）', raw: '<think>', bytes: '3c 74 68 69 6e 6b 3e', range: [0, 7] },
    ],
    note1: '若按普通文本会拆出 7 个 UTF-8 字节，但 <think> 注册在 added_tokens 特殊词表中。',
    note2: '顶部直通弧跳过 BPE 拆分，直接映射为预留原子编号 #25，用于开启思考链。',
  },
  '<tool_call>': {
    unit: 'Special Token',
    special: true,
    chars: [{ ch: '<tool_call>', range: [0, 11] }],
    bytes: ['3c', '74', '6f', '6f', '6c', '5f', '63', '61', '6c', '6c', '3e'],
    parts: [
      { id: 21, text: '特殊标记（原子 ID）', raw: '<tool_call>', bytes: '3c 74 6f 6f 6c 5f 63 61 6c 6c 3e', range: [0, 11] },
    ],
    note1: 'MiniMind-3 在词表前 36 位预留了对话、思考、工具与多模态控制标记。',
    note2: '直通弧直接映射为原子 Token #21，不会和正文里普通尖括号混淆。',
  },
};

// Lab 02: 8 步训练闭环（对齐项目真实源码）
const PIPELINE = [
  { name: '读入文本', shape: 'JSONL · str', glyph: 'jsonl', text: '从 text 字段读取原文。下一 Token 的监督答案就藏在原文错开一位的位置里。', code: 'sample = self.samples[index]', file: 'dataset/lm_dataset.py', line: 51 },
  { name: 'Token 化', shape: '[32, 340]', glyph: 'ids', text: '文字变成 Token ID，加入 BOS / EOS，再把同一批样本用 PAD 补齐到相同长度。', code: 'input_ids = tokens + [pad_id] * padding', file: 'dataset/lm_dataset.py', line: 54 },
  { name: 'Embedding', shape: '[32, 340, 768]', glyph: 'emb', text: '按 ID 查表。每个 Token 从单个整数编号变成 768 维稠密语义向量。', code: 'hidden_states = self.embed_tokens(input_ids)', file: 'model/model_minimind.py', line: 219 },
  { name: '8×Block', shape: '[32, 340, 768]', glyph: 'spine', text: '因果 GQA 注意力读取前文，SwiGLU MLP 加工特征。经过 8 层后形状不变，语义不断提纯。', code: 'hidden_states, _ = layer(hidden_states, ...)', file: 'model/model_minimind.py', line: 226 },
  { name: '候选打分', shape: '[32, 340, 6400]', glyph: 'logits', text: 'LM Head（与词嵌入共享权重）为 6,400 个词表项打原始分 Logits，此时还不是概率。', code: 'logits = self.lm_head(hidden_states)', file: 'model/model_minimind.py', line: 253 },
  { name: '计算 Loss', shape: 'scalar ℒ', glyph: 'loss', text: '位置 i 预测位置 i+1。PAD (ignore_index=−100) 不评分，正确答案概率越高交叉熵越低。', code: 'x = logits[..., :-1, :]\ny = labels[..., 1:]', file: 'model/model_minimind.py', line: 256 },
  { name: '反向传播', shape: 'param.grad', glyph: 'bwd', text: '沿计算图反向求导并除以 accumulation_steps 累积梯度到各层权重。此时尚未改动参数。', code: '(loss / accumulation_steps).backward()', file: 'trainer/train_pretrain.py', line: 38 },
  { name: 'AdamW 更新', shape: 'accum=8 → step', glyph: 'opt', text: '每累积 8 个 micro-batch 或在 epoch 末尾（step == iters，上游 #868 修复）裁剪梯度并更新参数，等效 Batch 256。', code: 'if step % args.accumulation_steps == 0 or step == iters:\n    scaler.step(optimizer)\n    optimizer.zero_grad(set_to_none=True)', file: 'trainer/train_pretrain.py', line: 40 },
];

// Lab 03: 因果注意力双预设
const ATTN_PRESETS = {
  story: {
    label: '教学短句：小明把苹果放进冰箱。',
    badge: '词块示意 · 教学分数（非实测权重）',
    tokens: ['小明', '把', '苹果', '放进', '冰箱', '。'],
    ids: ['', '', '', '', '', ''],
    base: [0.45, 0.10, 1.55, 0.80, 1.15, 0.20],
  },
  bpe: {
    label: '实测词元：中国 / 的 / 首 / 都是',
    badge: 'Token ID 实测自 tokenizer.json · 权重为教学标定',
    tokens: ['中国', '的', '首', '都是'],
    ids: ['#1405', '#296', '#1408', '#2462'],
    base: [1.35, 0.15, 1.10, 0.72],
  },
};

// Lab 06: 采样候选（标明 6,400 词表单词 ID 或双词说明，严守数据诚实）
const SAMPLE_CANDIDATES = [
  { token: '北京', logit: 4.8, seen: false, note: '#5412' },
  { token: '首都', logit: 3.9, seen: true,  note: '2 tok' },
  { token: '中国', logit: 3.2, seen: true,  note: '#1405' },
  { token: '上海', logit: 2.6, seen: false, note: '2 tok' },
  { token: '一个', logit: 2.0, seen: false, note: '#466' },
  { token: '南京', logit: 1.4, seen: false, note: '2 tok' },
  { token: '历史', logit: 0.7, seen: false, note: '#1874' },
  { token: '天气', logit: -0.4, seen: false, note: '#3660' },
];

// Lab 07: 上游 trainer_utils.py get_lr() 预设
const LR_PRESETS = [
  { id: 'pretrain', label: 'Pretrain · 5e-4', lr: 5e-4 },
  { id: 'sft',      label: 'SFT · 1e-5',      lr: 1e-5 },
  { id: 'lora',     label: 'LoRA · 1e-4',     lr: 1e-4 },
  { id: 'dpo',      label: 'DPO · 4e-8',      lr: 4e-8 },
];

function computeMiniMindLr(currentStep, totalSteps, lr, warmupRatio) {
  const warmup = warmupRatio > 0 ? Math.max(1, Math.floor(warmupRatio * totalSteps)) : 0;
  if (warmup > 0 && currentStep <= warmup) {
    return { value: lr * currentStep / warmup, phase: 'warmup', warmup, theta: 0 };
  }
  const theta = Math.PI * (currentStep - warmup) / Math.max(1, totalSteps - warmup);
  return { value: lr * (0.1 + 0.45 * (1 + Math.cos(theta))), phase: 'cosine', warmup, theta };
}

function fmtLr(v) {
  if (v === 0) return '0';
  return v >= 1e-4 ? v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '') : v.toExponential(2);
}

// =========================================================================
// LAB 01 · FIG. L01 — UTF-8 / BPE Token 拆解铜版仪器
// =========================================================================
function mountTokensLab(root) {
  const uid = nextPlateUid('tok');
  let sampleKey = '顾川';
  let step = 2; // 默认落在 BPE 合并态，首屏一眼看到字节→Token 的核心拓扑
  let playing = false;
  let timer = 0;
  let pausedPulse = reduceMotion();
  let hoverPart = null;

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="tokens">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="选择 Token 示例">
        ${Object.keys(TOKEN_SAMPLES).map(k => `<button type="button" role="tab" data-sample="${esc(k)}" aria-selected="${k === sampleKey}">${esc(k)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">6,400 TOKENS · 实测词表</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 410" data-plate-svg role="img" aria-label="UTF-8 与 BPE Token 拆解全景图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 播放四步</button>
        <button type="button" class="lp-btn" data-act="prev" aria-label="上一步">←</button>
        <button type="button" class="lp-btn" data-act="next" aria-label="下一步">→</button>
        <button type="button" class="lp-btn is-ghost" data-act="reset">重置</button>
        <code class="lp-step-code" data-step-code>03 / 04</code>
      </div>
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
    </div>
    <div class="lp-sub-sheet">
      <div class="lp-sheet-head">
        <span>TOKEN 明细账本 · <code data-ledger-meta></code></span>
        <small>悬停上方任意 Token 块可联动高亮源字符与对应 UTF-8 字节</small>
      </div>
      <div class="table-scroll"><table class="lp-table" data-token-table></table></div>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">100% 实测自本仓库 <code>model/tokenizer.json</code>（ByteLevel BPE · 6,400 词表，前 36 位为特殊控制标记）。</span>
      <span class="inst-foot-links"><a href="#/source/dataset/lm_dataset.py?line=51">lm_dataset.py:51 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const captionEl = root.querySelector('[data-caption]');
  const stepCodeEl = root.querySelector('[data-step-code]');
  const playBtn = root.querySelector('[data-act="play"]');
  const prevBtn = root.querySelector('[data-act="prev"]');
  const nextBtn = root.querySelector('[data-act="next"]');
  const tableEl = root.querySelector('[data-token-table]');
  const ledgerMeta = root.querySelector('[data-ledger-meta]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function draw() {
    const W = 1200, H = 410;
    const s = TOKEN_SAMPLES[sampleKey];
    const isSpec = Boolean(s.special);
    const colOp = idx => (hoverPart !== null ? 1 : (idx <= step ? 1 : 0.42));

    // Character Y positions in Col 01 (x: 44..220)
    const chN = s.chars.length;
    const chTop = 98, chBot = 344;
    const chH = chN === 1 ? 68 : clamp(Math.floor((chBot - chTop - (chN - 1) * 8) / chN), 22, 62);
    const chGap = chN > 1 ? Math.min(18, Math.floor((chBot - chTop - chN * chH) / (chN - 1))) : 0;
    const chBlockH = chN * chH + Math.max(0, chN - 1) * chGap;
    const chStartY = chTop + (chBot - chTop - chBlockH) / 2;
    const chNodes = s.chars.map((c, i) => ({
      ...c,
      idx: i,
      y: chStartY + i * (chH + chGap),
      h: chH,
      cy: chStartY + i * (chH + chGap) + chH / 2,
      warm: i % 2 === 1 && !isSpec,
    }));

    // Byte Y positions in Col 02 (x: 312..502)
    const bN = s.bytes.length;
    const bTop = isSpec ? 116 : 92, bBot = 352;
    const bGap = bN >= 11 ? 3 : bN >= 8 ? 5 : 8;
    const bH = clamp(Math.floor((bBot - bTop - (bN - 1) * bGap) / bN), 17, 34);
    const bBlockH = bN * bH + (bN - 1) * bGap;
    const bStartY = bTop + (bBot - bTop - bBlockH) / 2;
    const byteNodes = s.bytes.map((hex, i) => {
      const owner = chNodes.findIndex(c => i >= c.range[0] && i < c.range[1]);
      return {
        hex,
        idx: i,
        owner: Math.max(0, owner),
        warm: owner % 2 === 1 && !isSpec,
        y: bStartY + i * (bH + bGap),
        h: bH,
        cy: bStartY + i * (bH + bGap) + bH / 2,
      };
    });

    // Token part Y positions in Col 03 (x: 618..886)
    const pN = s.parts.length;
    const pTop = isSpec ? 128 : 102, pBot = 342;
    const pH = pN === 1 ? 82 : clamp(Math.floor((pBot - pTop - (pN - 1) * 10) / pN), 38, 66);
    const pGap = pN > 1 ? Math.min(20, Math.floor((pBot - pTop - pN * pH) / (pN - 1))) : 0;
    const pBlockH = pN * pH + Math.max(0, pN - 1) * pGap;
    const pStartY = pTop + (pBot - pTop - pBlockH) / 2;
    const partNodes = s.parts.map((p, i) => ({
      ...p,
      idx: i,
      y: pStartY + i * (pH + pGap),
      h: pH,
      cy: pStartY + i * (pH + pGap) + pH / 2,
      isFrag: p.text === '字节片段',
    }));

    const activeRange = hoverPart !== null && partNodes[hoverPart] ? partNodes[hoverPart].range : null;
    const byteHit = bi => !activeRange || (bi >= activeRange[0] && bi < activeRange[1]);
    const charHit = c => !activeRange || (c.range[0] < activeRange[1] && c.range[1] > activeRange[0]);

    // Wires: Char -> Byte (Col 01 -> Col 02)
    const w12 = byteNodes.map(b => {
      const c = chNodes[b.owner] || chNodes[0];
      const hit = byteHit(b.idx);
      const d = `M 218 ${c.cy.toFixed(1)} C 258 ${c.cy.toFixed(1)}, 270 ${b.cy.toFixed(1)}, 312 ${b.cy.toFixed(1)}`;
      const tone = isSpec ? 'muted' : (b.warm ? 'warm' : 'accent');
      const pulse = !isSpec && hit && (step === 1 || step === 3) && b.idx % (bN > 8 ? 2 : 1) === 0
        ? `data-pulse="${tone}" data-p-speed="0.44" data-p-r="2.4" data-p-phase="${((b.idx * 0.13) % 1).toFixed(2)}"`
        : '';
      return `<path d="${d}" fill="none" class="lp-wire-${tone}" stroke-width="${hit ? (isSpec ? 0.9 : 1.35) : 0.7}" opacity="${hit ? (isSpec ? 0.32 : (step >= 1 ? 0.72 : 0.25)) : 0.12}" ${isSpec ? 'stroke-dasharray="3 3"' : ''} ${pulse} />`;
    }).join('');

    // Wires: Byte -> Token (Col 02 -> Col 03)
    const w23 = isSpec ? '' : partNodes.map(p => {
      const hit = hoverPart === null || hoverPart === p.idx;
      const lines = [];
      for (let bi = p.range[0]; bi < p.range[1]; bi += 1) {
        const b = byteNodes[bi];
        const d = `M 502 ${b.cy.toFixed(1)} C 548 ${b.cy.toFixed(1)}, 572 ${p.cy.toFixed(1)}, 618 ${p.cy.toFixed(1)}`;
        const tone = p.isFrag ? 'warm' : 'ok';
        const showPulse = hit && (step === 2 || step === 3) && ((bi - p.range[0]) % (p.range[1] - p.range[0] > 4 ? 2 : 1) === 0);
        const pulse = showPulse
          ? `data-pulse="${tone}" data-p-speed="0.40" data-p-r="2.5" data-p-phase="${((bi * 0.17) % 1).toFixed(2)}"`
          : '';
        lines.push(`<path d="${d}" fill="none" class="lp-wire-${tone}" stroke-width="${hit ? 1.5 : 0.7}" opacity="${hit ? (step >= 2 ? 0.78 : 0.22) : 0.10}" ${pulse} />`);
      }
      return lines.join('');
    }).join('');

    // Special token bypass arc skipping Col 02 directly into Col 03
    const bypassArc = isSpec ? (() => {
      const c = chNodes[0], p = partNodes[0];
      const d = `M 131 ${c.y.toFixed(1)} C 131 68, 752 68, 752 ${p.y.toFixed(1)}`;
      const pulse = step >= 1 ? `data-pulse="ok" data-p-count="2" data-p-speed="0.30" data-p-r="3.2"` : '';
      return `<path d="${d}" fill="none" stroke="var(--accent-ok)" stroke-width="2.1" stroke-dasharray="6 4" marker-end="url(#${uid}-arr-ok)" ${pulse} />
        <rect x="330" y="64" width="234" height="22" rx="11" class="inst-pill-bg" />
        <text x="447" y="79" text-anchor="middle" class="inst-micro-ok">added_tokens 原子直通 · 跳过 BPE</text>`;
    })() : '';

    // Wires: Token -> Restored Die (Col 03 -> Col 04)
    const dstCy = 216;
    const w34 = partNodes.map(p => {
      const hit = hoverPart === null || hoverPart === p.idx;
      const d = `M 886 ${p.cy.toFixed(1)} C 918 ${p.cy.toFixed(1)}, 930 ${dstCy}, 958 ${dstCy}`;
      const pulse = hit && step === 3
        ? `data-pulse="ok" data-p-speed="0.42" data-p-r="2.8" data-p-phase="${((p.idx * 0.23) % 1).toFixed(2)}"`
        : '';
      return `<path d="${d}" fill="none" class="lp-wire-ok" stroke-width="${hit ? 1.8 : 0.75}" opacity="${hit ? (step >= 3 ? 0.88 : 0.28) : 0.12}" marker-end="${step >= 3 && hit ? `url(#${uid}-arr-ok)` : ''}" ${pulse} />`;
    }).join('');

    // Stage top pill indicators
    const stageHeaders = [
      { no: '01', title: '活字原文', sub: s.unit, x: 34 },
      { no: '02', title: 'UTF-8 字节流', sub: `${bN} B`, x: 282 },
      { no: '03', title: isSpec ? '特殊标记直通' : 'BPE 贪心合并', sub: `${pN} tok`, x: 586 },
      { no: '04', title: '整段 UTF-8 解码', sub: '无损还原', x: 938 },
    ].map((sh, i) => `
      <g class="lp-stage-hdr ${step === i ? 'is-cur' : ''}" data-jump-step="${i}" role="button" tabindex="0">
        <text x="${sh.x}" y="54" class="inst-col-no">${sh.no}</text>
        <text x="${sh.x + 20}" y="54" class="inst-col-title">${esc(sh.title)} <tspan class="inst-col-sub">· ${esc(sh.sub)}</tspan></text>
        ${step === i ? `<line x1="${sh.x}" y1="60" x2="${sh.x + 150}" y2="60" stroke="var(--accent)" stroke-width="2" />` : ''}
      </g>`).join('');

    // Render Col 01 char dies
    const chMarkup = chNodes.map(c => {
      const hit = charHit(c);
      const fontSize = isSpec ? (c.ch.length > 8 ? 16 : 20) : (chN >= 6 ? 13 : 22);
      const byteCnt = c.range[1] - c.range[0];
      return `<g opacity="${hit ? colOp(0) : 0.22}">
        <rect x="44" y="${c.y.toFixed(1)}" width="174" height="${c.h.toFixed(1)}" rx="3" class="${c.warm ? 'lp-die-warm' : 'inst-tok-box'} ${step === 0 ? 'lp-is-active' : ''}" />
        <text x="${chN >= 6 ? 102 : 112}" y="${(c.cy + fontSize * 0.34).toFixed(1)}" text-anchor="middle" class="inst-tok-glyph" font-size="${fontSize}">${esc(c.ch)}</text>
        ${!isSpec ? `<text x="206" y="${(c.cy + 3.5).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${byteCnt}B</text>` : ''}
      </g>`;
    }).join('');

    // Render Col 02 byte tiles
    const bMarkup = byteNodes.map(b => {
      const hit = byteHit(b.idx);
      const fz = bH <= 19 ? 9.5 : 10.5;
      return `<g opacity="${hit ? (isSpec ? 0.42 : colOp(1)) : 0.18}">
        <rect x="312" y="${b.y.toFixed(1)}" width="190" height="${b.h.toFixed(1)}" rx="2.5" fill="${isSpec ? `url(#${uid}-hatch)` : (b.warm ? 'var(--accent-warm-soft)' : 'var(--accent-soft)')}" stroke="${isSpec ? 'var(--rule-strong)' : (b.warm ? 'var(--accent-warm-border)' : 'var(--accent-border)')}" stroke-width="${step === 1 && !isSpec ? 1.3 : 0.9}" />
        <text x="326" y="${(b.cy + fz * 0.35).toFixed(1)}" class="inst-micro-muted" font-size="${fz - 1}">B${String(b.idx).padStart(2, '0')}</text>
        <text x="407" y="${(b.cy + fz * 0.35).toFixed(1)}" text-anchor="middle" class="${b.warm ? 'inst-micro-warm-bold' : 'inst-micro-accent'}" font-size="${fz}">0x${b.hex.toUpperCase()}</text>
        <text x="490" y="${(b.cy + fz * 0.35).toFixed(1)}" text-anchor="end" class="inst-micro-muted" font-size="${fz - 1}">${parseInt(b.hex, 16)}</text>
      </g>`;
    }).join('');

    // Render Col 03 token dies
    const pMarkup = partNodes.map(p => {
      const hit = hoverPart === null || hoverPart === p.idx;
      const isHov = hoverPart === p.idx;
      const boxCls = p.isFrag ? 'lp-die-warm' : 'lp-die-ok';
      const titleY = p.h >= 54 ? p.cy - 5 : p.cy + 4;
      return `<g class="inst-clickable" data-part-idx="${p.idx}" opacity="${hit ? colOp(2) : 0.24}">
        <rect x="618" y="${p.y.toFixed(1)}" width="268" height="${p.h.toFixed(1)}" rx="3.5" class="${boxCls} ${isHov || step === 2 ? 'lp-is-active' : ''}" />
        <rect x="626" y="${(p.y + (p.h - 22) / 2).toFixed(1)}" width="58" height="22" rx="2.5" fill="${p.isFrag ? 'var(--accent-warm)' : 'var(--accent-ok)'}" />
        <text x="655" y="${(p.cy + 4).toFixed(1)}" text-anchor="middle" class="lp-badge-ink">#${p.id}</text>
        <text x="698" y="${titleY.toFixed(1)}" class="inst-tok-glyph" font-size="${p.isFrag ? 12.5 : (p.text.length > 5 ? 12 : 15)}">${esc(p.text)}</text>
        ${p.h >= 54 ? `<text x="698" y="${(p.cy + 14).toFixed(1)}" class="inst-micro-muted">raw: ${esc(p.raw.slice(0, 14))} · ${p.range[1] - p.range[0]}B</text>` : `<text x="876" y="${(p.cy + 3.5).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${p.range[1] - p.range[0]}B</text>`}
      </g>`;
    }).join('');

    // Col 04 restored specimen die
    const dispSize = sampleKey.length > 8 ? 17 : sampleKey.length >= 4 ? 22 : 30;
    const restoredMarkup = `<g opacity="${colOp(3)}">
      <rect x="958" y="152" width="198" height="128" rx="4" class="inst-die-outer ${step === 3 ? 'lp-is-active-ok' : ''}" />
      <rect x="963" y="157" width="188" height="118" rx="2.5" class="inst-die-inner" />
      <text x="1057" y="179" text-anchor="middle" class="inst-micro-ok">DECODE('UTF-8')</text>
      <text x="1057" y="${(220 + dispSize * 0.25).toFixed(1)}" text-anchor="middle" class="inst-die-glyph" font-size="${dispSize}">${esc(sampleKey)}</text>
      <text x="1057" y="261" text-anchor="middle" class="inst-micro-ok-bold">✓ 完整无损还原</text>
      <text x="1057" y="302" text-anchor="middle" class="inst-micro-muted">${isSpec ? '原子 ID 直接查 added_tokens' : `先拼接 ${bN} 字节，再整段解码`}</text>
      ${s.parts.some(p => p.text === '字节片段') ? `<text x="1057" y="320" text-anchor="middle" class="inst-micro-warm">⚠ 单解 #427/#287 会出现 </text>` : ''}
    </g>`;

    const ratio = (bN / pN).toFixed(1);
    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L01', 'UTF-8 / BYTELEVEL BPE · V=6,400 REAL TOKENIZER', { dividers: [262, 566, 918], divTop: 68, divBot: 368, rightTag: `${bN} B → ${pN} TOK (${ratio} B/TOK)` })}
      ${stageHeaders}
      ${w12}${w23}${bypassArc}${w34}
      ${chMarkup}${bMarkup}${pMarkup}${restoredMarkup}
      <text x="34" y="387" class="inst-micro-muted">压缩统计：${esc(s.unit)} · ${bN} UTF-8 字节 → ${pN} 个 Token（平均 ${ratio} 字节 / Token）</text>
      <text x="1166" y="387" text-anchor="end" class="inst-micro-muted">点击顶部 01–04 阶段或悬停 Token 块联动高亮</text>`;

    const captions = [
      `原文「${sampleKey}」（${s.unit}）。汉字数、UTF-8 字节数与 Token 数之间没有固定 1:1 关系。`,
      s.note1,
      s.note2,
      isSpec ? '特殊标记按原子 ID 直接还原为控制标签，避免与正文尖括号冲突。' : `先顺序拼接全部 ${pN} 个 Token 的 ${bN} 个字节，再整段 UTF-8 解码，半字碎片自动合拢还原。`,
    ];
    captionEl.textContent = captions[step];
    stepCodeEl.textContent = `${String(step + 1).padStart(2, '0')} / 04`;
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 播放四步';
    prevBtn.disabled = step === 0;
    nextBtn.disabled = step === 3;
    root.querySelectorAll('[data-sample]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.sample === sampleKey)));

    ledgerMeta.textContent = `${sampleKey} · ${bN} 字节 → ${pN} Token`;
    tableEl.innerHTML = `<thead><tr><th>Token ID</th><th>ByteLevel 内部表示</th><th>UTF-8 十六进制字节</th><th>单独解码结果</th></tr></thead>
      <tbody>${s.parts.map((p, i) => `<tr class="${hoverPart === i ? 'is-sel' : ''}" data-part-idx="${i}">
        <td><code>#${p.id}</code></td>
        <td><code>${esc(p.raw)}</code></td>
        <td><code>${esc(p.bytes)}</code></td>
        <td class="${p.text === '字节片段' ? 'lp-txt-warm' : 'lp-txt-ok'}">${esc(p.text)}</td>
      </tr>`).join('')}</tbody>`;

    runner.sync();
  }

  function onClick(e) {
    const sb = e.target.closest('[data-sample]');
    if (sb) { sampleKey = sb.dataset.sample; hoverPart = null; stopPlay(); step = 2; draw(); return; }
    const jp = e.target.closest('[data-jump-step]');
    if (jp) { stopPlay(); step = Number(jp.dataset.jumpStep); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'play') {
      if (playing) stopPlay();
      else {
        if (step === 3) step = 0;
        playing = true;
        timer = setInterval(() => { if (step >= 3) stopPlay(); else step += 1; draw(); }, reduceMotion() ? 2200 : 1650);
      }
    } else if (act === 'prev') { stopPlay(); step = Math.max(0, step - 1); }
    else if (act === 'next') { stopPlay(); step = Math.min(3, step + 1); }
    else if (act === 'reset') { stopPlay(); step = 0; hoverPart = null; }
    draw();
  }

  function onPointerOver(e) {
    const el = e.target.closest('[data-part-idx]');
    const next = el ? Number(el.dataset.partIdx) : null;
    if (next !== hoverPart) { hoverPart = next; draw(); }
  }
  function onPointerLeave() {
    if (hoverPart !== null) { hoverPart = null; draw(); }
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  root.addEventListener('click', onClick);
  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('pointerover', onPointerOver);
    root.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 02 · FIG. L02 — 8 步前向/反向训练闭环铜版仪器
// =========================================================================
function miniTensorGlyph(kind, x, y) {
  if (kind === 'jsonl') {
    return `<line x1="${x}" y1="${y + 4}" x2="${x + 48}" y2="${y + 4}" stroke="var(--accent)" stroke-width="1.6" />
      <line x1="${x}" y1="${y + 11}" x2="${x + 62}" y2="${y + 11}" stroke="var(--muted-soft)" stroke-width="1.3" />
      <line x1="${x}" y1="${y + 18}" x2="${x + 38}" y2="${y + 18}" stroke="var(--muted-soft)" stroke-width="1.3" />`;
  }
  if (kind === 'ids') {
    return [0, 1, 2, 3, 4].map(i => `<rect x="${x + i * 13}" y="${y + 3}" width="10" height="15" rx="1.5" fill="var(--accent-soft)" stroke="var(--accent-border)" stroke-width="0.8" />`).join('');
  }
  if (kind === 'emb') {
    return [0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${x + i * 9}" y="${y + 2}" width="6.5" height="17" rx="1" fill="var(--accent)" opacity="${(0.28 + ((i * 37) % 10) * 0.065).toFixed(2)}" />`).join('');
  }
  if (kind === 'spine') {
    return `<line x1="${x}" y1="${y + 11}" x2="${x + 64}" y2="${y + 11}" stroke="var(--accent-ok)" stroke-width="2" />`
      + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${x + 4 + i * 8}" y1="${y + 3}" x2="${x + 4 + i * 8}" y2="${y + 19}" stroke="${i % 2 ? 'var(--accent-warm)' : 'var(--accent)'}" stroke-width="1.2" opacity="0.8" />`).join('');
  }
  if (kind === 'logits') {
    const hs = [18, 11, 7, 14, 5, 8, 4, 6];
    return hs.map((h, i) => `<rect x="${x + i * 8}" y="${y + 21 - h}" width="5.5" height="${h}" rx="1" fill="${i === 0 ? 'var(--accent-ok)' : 'var(--accent)'}" opacity="${i === 0 ? 0.95 : 0.52}" />`).join('');
  }
  return `<circle cx="${x + 14}" cy="${y + 11}" r="8" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.3" />
    <text x="${x + 14}" y="${y + 14.5}" text-anchor="middle" class="inst-micro-warm-bold">ℒ</text>
    <text x="${x + 28}" y="${y + 14}" class="inst-micro-muted">CE</text>`;
}

function mountTrainingLab(root) {
  const uid = nextPlateUid('trn');
  let step = 0;
  let playing = false;
  let timer = 0;
  let pausedPulse = reduceMotion();

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="training">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="group" aria-label="快捷阶段">
        <button type="button" data-stage="0" aria-selected="true">前向 · 数据与词表</button>
        <button type="button" data-stage="3" aria-selected="false">前向 · 8×Block</button>
        <button type="button" data-stage="5" aria-selected="false">前向 · 移位 Loss</button>
        <button type="button" data-stage="6" aria-selected="false">反向 · 梯度累积</button>
        <button type="button" data-stage="7" aria-selected="false">优化器 · AdamW</button>
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">32 条/批 × 8 累积 = 等效 256 · 340 tok</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 410" data-plate-svg role="img" aria-label="MiniMind 8 步训练前向反向闭环图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 播放闭环</button>
        <button type="button" class="lp-btn" data-act="prev" aria-label="上一步">←</button>
        <button type="button" class="lp-btn" data-act="next" aria-label="下一步">→</button>
        <button type="button" class="lp-btn is-ghost" data-act="reset">重置</button>
        <code class="lp-step-code" data-step-code>01 / 08</code>
      </div>
      <span class="inst-micro-note">点击图中任意节点即可跳转并对照 PyTorch 源码</span>
    </div>
    <div class="lp-detail-split" data-detail aria-live="polite"></div>
    <div class="inst-foot">
      <span class="inst-honesty">张量形状与梯度累积逻辑（含上游 #868 epoch 末尾补更修复）严格对齐本仓库默认配置（<code>batch=32, max_seq_len=340, d=768, V=6400</code>）。</span>
      <span class="inst-foot-links"><a href="#/source/trainer/train_pretrain.py?line=38">train_pretrain.py:38 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const detailEl = root.querySelector('[data-detail]');
  const stepCodeEl = root.querySelector('[data-step-code]');
  const playBtn = root.querySelector('[data-act="play"]');
  const prevBtn = root.querySelector('[data-act="prev"]');
  const nextBtn = root.querySelector('[data-act="next"]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function draw() {
    const W = 1200, H = 410;
    const nw = 158, nh = 104, gap = 28, x0 = 56, fwdY = 92;
    const fwdNodes = PIPELINE.slice(0, 6).map((p, i) => ({
      ...p,
      idx: i,
      x: x0 + i * (nw + gap),
      y: fwdY,
      cx: x0 + i * (nw + gap) + nw / 2,
      cy: fwdY + nh / 2,
    }));

    // Forward inter-node connectors
    const fwdLinks = fwdNodes.slice(0, 5).map((n, i) => {
      const nxt = fwdNodes[i + 1];
      const active = i < step && step <= 5;
      const cur = i === step - 1 || (step === i && i < 5);
      const d = `M ${n.x + nw} ${n.cy} L ${nxt.x} ${nxt.cy}`;
      const pulse = (step <= 5 && i <= step) ? `data-pulse="accent" data-p-speed="0.85" data-p-r="2.6" data-p-phase="${(i * 0.16).toFixed(2)}"` : '';
      return `<path d="${d}" fill="none" stroke="${cur || active ? 'var(--accent)' : 'var(--rule-strong)'}" stroke-width="${cur ? 2.2 : 1.4}" marker-end="url(#${uid}-arr-${cur || active ? 'accent' : 'muted'})" ${pulse} />`;
    }).join('');

    // U-turn from 06 Loss (x=1065, y=196) -> 07 Backward (x=926, y=296)
    const lossN = fwdNodes[5];
    const bwdOn = step >= 6;
    const uturnD = `M ${lossN.cx} ${fwdY + nh} C ${lossN.cx} 296, ${lossN.cx} 296, 932 296`;
    const uturn = `<path d="${uturnD}" fill="none" stroke="${bwdOn ? 'var(--accent-warm)' : 'var(--rule-strong)'}" stroke-width="${bwdOn ? 2.3 : 1.25}" ${bwdOn ? '' : 'stroke-dasharray="4 4"'} marker-end="url(#${uid}-arr-${bwdOn ? 'warm' : 'muted'})" ${bwdOn ? `data-pulse="warm" data-p-count="2" data-p-speed="0.45" data-p-r="2.9"` : ''} />`;

    // 07 -> 08 connector
    const bwdLinkD = `M 622 296 L 528 296`;
    const bwdLink = `<path d="${bwdLinkD}" fill="none" stroke="${step === 7 ? 'var(--accent-ok)' : bwdOn ? 'var(--accent-warm)' : 'var(--rule-strong)'}" stroke-width="${step >= 6 ? 2.2 : 1.2}" marker-end="url(#${uid}-arr-${step === 7 ? 'ok' : bwdOn ? 'warm' : 'muted'})" ${step >= 6 ? `data-pulse="${step === 7 ? 'ok' : 'warm'}" data-p-speed="0.72" data-p-r="2.8"` : ''} />`;

    // Return loop from 08 AdamW (x=206, y=296) -> 01 Input (x=135, y=196)
    const inN = fwdNodes[0];
    const loopD = `M 206 296 C ${inN.cx} 296, ${inN.cx} 296, ${inN.cx} ${fwdY + nh}`;
    const loopLink = `<path d="${loopD}" fill="none" stroke="${step === 7 ? 'var(--accent-ok)' : 'var(--rule-strong)'}" stroke-width="${step === 7 ? 2.1 : 1.15}" stroke-dasharray="5 4" marker-end="url(#${uid}-arr-${step === 7 ? 'ok' : 'muted'})" ${step === 7 ? `data-pulse="ok" data-p-count="2" data-p-speed="0.38" data-p-r="2.8"` : ''} />`;

    // Gradient feedback stubs into Embed (2), 8xBlock (3), LM Head (4)
    const gradStubs = [2, 3, 4].map((ni, k) => {
      const target = fwdNodes[ni];
      const stubD = `M ${target.cx} 248 L ${target.cx} ${fwdY + nh + 2}`;
      const isGrad = step === 6;
      const isOpt = step === 7;
      const col = isOpt ? 'ok' : isGrad ? 'warm' : 'muted';
      const pulse = (isGrad || isOpt) ? `data-pulse="${col}" data-p-speed="0.85" data-p-r="2.4" data-p-phase="${(k * 0.25).toFixed(2)}"` : '';
      return `<path d="${stubD}" fill="none" stroke="var(--${col === 'muted' ? 'rule-strong' : col === 'ok' ? 'accent-ok' : 'accent-warm'})" stroke-width="${isGrad || isOpt ? 1.7 : 0.9}" stroke-dasharray="3 3" marker-end="url(#${uid}-arr-${col})" ${pulse} />
        <text x="${target.cx + 6}" y="228" class="${isOpt ? 'inst-micro-ok' : isGrad ? 'inst-micro-warm' : 'inst-micro-muted'}">${isOpt ? 'W←W−ηm̂' : '∂ℒ/∂W'}</text>`;
    }).join('');

    // Horizontal collector bus linking 07 backward box left to Embed cx
    const gradBus = `<line x1="${fwdNodes[2].cx}" y1="248" x2="${fwdNodes[4].cx}" y2="248" stroke="${step === 7 ? 'var(--accent-ok)' : step === 6 ? 'var(--accent-warm)' : 'var(--rule)'}" stroke-width="${step >= 6 ? 1.5 : 0.9}" stroke-dasharray="3 3" />`;

    // Top Forward Dies (01..06)
    const fwdMarkup = fwdNodes.map(n => {
      const isCur = step === n.idx;
      const isDone = n.idx < step;
      const boxCls = isCur ? 'lp-die-accent lp-is-active' : isDone ? 'lp-die-done' : 'inst-tok-box';
      return `<g class="inst-clickable" data-stage="${n.idx}" role="button" tabindex="0">
        <rect x="${n.x}" y="${n.y}" width="${nw}" height="${nh}" rx="3.5" class="${boxCls}" />
        <text x="${n.x + 12}" y="${n.y + 20}" class="${isCur ? 'inst-col-no' : isDone ? 'inst-micro-ok-bold' : 'inst-micro-muted-bold'}">${isDone ? '✓' : String(n.idx + 1).padStart(2, '0')}</text>
        <text x="${n.x + nw - 10}" y="${n.y + 20}" text-anchor="end" class="inst-micro-muted">${n.idx === 5 ? 'LOSS' : 'FWD'}</text>
        <text x="${n.x + 12}" y="${n.y + 42}" class="inst-tok-glyph" font-size="14.5">${esc(n.name)}</text>
        ${miniTensorGlyph(n.glyph, n.x + 12, n.y + 52)}
        <rect x="${n.x + 10}" y="${n.y + nh - 22}" width="${nw - 20}" height="15" rx="2" fill="var(--surface-subtle)" />
        <text x="${n.cx}" y="${n.y + nh - 11.5}" text-anchor="middle" class="inst-micro-muted" font-size="8.5">${esc(n.shape)}</text>
      </g>`;
    }).join('');

    // 07 Backward Box (x: 622..932, y: 256..340)
    const is07 = step === 6;
    const is07Done = step > 6;
    const box07 = `<g class="inst-clickable" data-stage="6" role="button" tabindex="0">
      <rect x="622" y="256" width="310" height="84" rx="3.5" class="${is07 ? 'lp-die-warm lp-is-active' : is07Done ? 'lp-die-done' : 'inst-tok-box'}" />
      <text x="638" y="276" class="${is07 ? 'inst-micro-warm-bold' : 'inst-micro-muted-bold'}">${is07Done ? '✓' : '07'} · BACKWARD PASS</text>
      <text x="916" y="276" text-anchor="end" class="inst-micro-warm">param.grad += …</text>
      <text x="638" y="301" class="inst-tok-glyph" font-size="15.5">反向传播与梯度累积</text>
      <text x="638" y="324" class="inst-micro-muted">(loss / 8).backward() · 仅累积方向，尚未改写权重</text>
    </g>`;

    // 08 AdamW Box (x: 206..528, y: 256..340) with 8-slot accum meter
    const is08 = step === 7;
    const accumSlots = Array.from({ length: 8 }, (_, k) => {
      const filled = is08 || (step === 6 && k < 7) || (step < 6 && k <= step);
      return `<rect x="${222 + k * 35}" y="314" width="30" height="12" rx="1.5" fill="${is08 ? 'var(--accent-ok)' : filled ? 'var(--accent-warm-soft)' : 'var(--surface-subtle)'}" stroke="${is08 ? 'var(--accent-ok)' : filled ? 'var(--accent-warm-border)' : 'var(--rule)'}" stroke-width="0.9" />
        <text x="${237 + k * 35}" y="323" text-anchor="middle" font-family="var(--mono)" font-size="7.5" fill="${is08 ? 'var(--accent-ink)' : 'var(--muted)'}">${k + 1}</text>`;
    }).join('');
    const box08 = `<g class="inst-clickable" data-stage="7" role="button" tabindex="0">
      <rect x="206" y="256" width="322" height="84" rx="3.5" class="${is08 ? 'lp-die-ok lp-is-active-ok' : 'inst-tok-box'}" />
      <text x="222" y="276" class="${is08 ? 'inst-micro-ok-bold' : 'inst-micro-muted-bold'}">08 · OPTIMIZER STEP</text>
      <text x="512" y="276" text-anchor="end" class="inst-micro-ok">#868 末批补更</text>
      <text x="222" y="299" class="inst-tok-glyph" font-size="15.5">AdamW 梯度裁剪与更新</text>
      ${accumSlots}
    </g>`;

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L02', 'CLOSED-LOOP TRAINING CIRCUIT · FORWARD (01→06) · BACKWARD (07→08)', { rightTag: `STEP ${String(step + 1).padStart(2, '0')} / 08` })}
      <text x="56" y="68" class="inst-col-no">FORWARD TRACK · 前向传播（计算预测与交叉熵损失）</text>
      <text x="1144" y="68" text-anchor="end" class="inst-micro-muted">Batch = 32 · Seq = 340 · D = 768</text>
      <line x1="56" y1="76" x2="1144" y2="76" stroke="var(--rule)" stroke-dasharray="2 3" />
      ${fwdLinks}${uturn}${bwdLink}${loopLink}${gradBus}${gradStubs}
      ${fwdMarkup}${box07}${box08}
      <text x="72" y="326" class="inst-micro-muted">下一批</text>
      <text x="1082" y="264" text-anchor="middle" class="inst-micro-warm">ℒ 回传</text>
      <text x="56" y="384" class="inst-micro-muted">8 个微批累积槽（32 × 8 = 256 等效 Batch）· 满 8 步或 step == iters 触发 scaler.step(optimizer)</text>
      <text x="1144" y="384" text-anchor="end" class="inst-micro-muted">实线青 = 前向张量 · 陶土 = 梯度 ∂ℒ/∂W · 翠绿 = 参数更新</text>`;

    const p = PIPELINE[step];
    stepCodeEl.textContent = `${String(step + 1).padStart(2, '0')} / 08`;
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 播放闭环';
    prevBtn.disabled = step === 0;
    nextBtn.disabled = step === 7;
    const grp = step <= 2 ? 0 : step <= 4 ? 3 : step;
    root.querySelectorAll('.inst-tabs [data-stage]').forEach(b => b.setAttribute('aria-selected', String(Number(b.dataset.stage) === grp)));

    detailEl.innerHTML = `
      <div class="lp-detail-copy">
        <span class="lp-detail-tag">STEP ${String(step + 1).padStart(2, '0')} · ${esc(p.shape)}</span>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.text)}</p>
      </div>
      <div class="lp-detail-code">
        <div class="lp-code-head">
          <span>PYTORCH 源码节选</span>
          <a href="#/source/${encodeURI(p.file)}?line=${p.line}">${esc(p.file)}:${p.line} →</a>
        </div>
        <pre><code>${esc(p.code)}</code></pre>
      </div>`;

    runner.sync();
  }

  function onClick(e) {
    const st = e.target.closest('[data-stage]');
    if (st) { stopPlay(); step = Number(st.dataset.stage); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'play') {
      if (playing) stopPlay();
      else {
        if (step === 7) step = 0;
        playing = true;
        timer = setInterval(() => { if (step >= 7) stopPlay(); else step += 1; draw(); }, reduceMotion() ? 2200 : 1550);
      }
    } else if (act === 'prev') { stopPlay(); step = Math.max(0, step - 1); }
    else if (act === 'next') { stopPlay(); step = Math.min(7, step + 1); }
    else if (act === 'reset') { stopPlay(); step = 0; }
    draw();
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  root.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    root.removeEventListener('click', onClick);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 03 · FIG. L03 — 因果注意力（下三角掩码 × 贝塞尔弧 × Softmax 联动）
// =========================================================================
function mountAttentionLab(root) {
  const uid = nextPlateUid('att');
  let presetKey = 'story';
  let selected = 3;
  let scaleT = 1.0;
  let playing = false;
  let timer = 0;
  let pausedPulse = reduceMotion();

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="attention">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="选择句例">
        ${Object.entries(ATTN_PRESETS).map(([k, v]) => `<button type="button" role="tab" data-preset="${k}" aria-selected="${k === presetKey}">${esc(v.label)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="因果注意力掩码矩阵与贝塞尔弧视场图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 扫描视野</button>
        <button type="button" class="lp-btn" data-act="prev" aria-label="上一位置">←</button>
        <button type="button" class="lp-btn" data-act="next" aria-label="下一位置">→</button>
        <code class="lp-step-code" data-step-code>Q4 / 6</code>
      </div>
      <label class="inst-temp-ctrl">
        <span>缩放锐度 τ（模拟 √d_k）</span>
        <input type="range" data-scale min="0.4" max="2.0" step="0.05" value="${scaleT}" aria-label="缩放锐度" />
        <strong data-scale-val>1.00</strong>
        <small data-entropy-val></small>
      </label>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty" data-honesty></span>
      <span class="inst-foot-links"><a href="#/source/model/model_minimind.py?line=128">model_minimind.py:128 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const stepCodeEl = root.querySelector('[data-step-code]');
  const playBtn = root.querySelector('[data-act="play"]');
  const prevBtn = root.querySelector('[data-act="prev"]');
  const nextBtn = root.querySelector('[data-act="next"]');
  const scaleVal = root.querySelector('[data-scale-val]');
  const entropyVal = root.querySelector('[data-entropy-val]');
  const honestyEl = root.querySelector('[data-honesty]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function rowProbs(pr, r) {
    const raw = pr.base.map((s, c) => (c <= r ? Math.exp((s + (c === r ? 0.55 : 0)) / scaleT) : 0));
    const sum = raw.reduce((a, b) => a + b, 0);
    return raw.map(v => v / sum);
  }

  function draw() {
    const W = 1200, H = 420;
    const pr = ATTN_PRESETS[presetKey];
    const N = pr.tokens.length;
    selected = clamp(selected, 0, N - 1);
    const activeP = rowProbs(pr, selected);
    let entropy = 0;
    for (const v of activeP) if (v > 1e-9) entropy -= v * Math.log2(v);

    // Col 01: Lower-triangular heatmap (x: 34..420)
    const cell = N === 6 ? 46 : 64;
    const gap = 4;
    const gridW = N * cell + (N - 1) * gap;
    const gx = 104 + (296 - gridW) / 2;
    const gy = 104 + (266 - gridW) / 2;

    const colHdrs = pr.tokens.map((t, c) => {
      const cx = gx + c * (cell + gap) + cell / 2;
      const vis = c <= selected;
      return `<text x="${cx.toFixed(1)}" y="${(gy - 10).toFixed(1)}" text-anchor="middle" class="${vis ? 'inst-micro-accent' : 'inst-micro-muted'}" font-size="${N === 6 ? 10.5 : 11.5}">${esc(t)}</text>`;
    }).join('');

    const matrixRows = pr.tokens.map((t, r) => {
      const ry = gy + r * (cell + gap);
      const isSel = r === selected;
      const ps = rowProbs(pr, r);
      const cells = ps.map((v, c) => {
        const cx = gx + c * (cell + gap);
        const masked = c > r;
        if (masked) {
          return `<g class="inst-clickable" data-q="${r}">
            <rect x="${cx.toFixed(1)}" y="${ry.toFixed(1)}" width="${cell}" height="${cell}" rx="2.5" fill="url(#${uid}-hatch)" stroke="var(--rule)" stroke-width="0.7" opacity="${isSel ? 0.9 : 0.6}" />
            <text x="${(cx + cell / 2).toFixed(1)}" y="${(ry + cell / 2 + 3.5).toFixed(1)}" text-anchor="middle" class="inst-micro-muted" font-size="9">−∞</text>
          </g>`;
        }
        const pct = Math.round(v * 100);
        const fillOp = clamp(0.10 + v * 0.88, 0.12, 0.95).toFixed(2);
        const heavy = v >= 0.42;
        return `<g class="inst-clickable" data-q="${r}">
          <rect x="${cx.toFixed(1)}" y="${ry.toFixed(1)}" width="${cell}" height="${cell}" rx="2.5" fill="var(--accent)" opacity="${fillOp}" />
          <rect x="${cx.toFixed(1)}" y="${ry.toFixed(1)}" width="${cell}" height="${cell}" rx="2.5" fill="none" stroke="${isSel ? 'var(--accent)' : 'var(--rule)'}" stroke-width="${isSel ? 1.1 : 0.6}" />
          <text x="${(cx + cell / 2).toFixed(1)}" y="${(ry + cell / 2 + 3.5).toFixed(1)}" text-anchor="middle" font-family="var(--mono)" font-size="${N === 6 ? 9.5 : 11}" font-weight="${isSel || heavy ? 700 : 500}" fill="${heavy ? 'var(--accent-ink)' : 'var(--ink)'}">${pct}%</text>
        </g>`;
      }).join('');
      return `<g class="inst-clickable" data-q="${r}">
        <text x="${(gx - 10).toFixed(1)}" y="${(ry + cell / 2 + 4).toFixed(1)}" text-anchor="end" class="${isSel ? 'inst-micro-warm-bold' : 'inst-col-title'}" font-size="${N === 6 ? 11.5 : 12.5}">${esc(t)}</text>
        ${cells}
        ${isSel ? `<rect x="${(gx - 3).toFixed(1)}" y="${(ry - 3).toFixed(1)}" width="${(gridW + 6).toFixed(1)}" height="${(cell + 6).toFixed(1)}" rx="4" fill="none" stroke="var(--accent-warm)" stroke-width="1.8" />` : ''}
      </g>`;
    }).join('');

    // Col 02: Vertical Token Rail & Sweeping Causal Bezier Arcs (x: 454..818)
    const railX = 576;
    const tTop = 104, tBot = 344;
    const tokH = N === 6 ? 32 : 44;
    const tokGap = (tBot - tTop - N * tokH) / Math.max(1, N - 1);
    const ys = pr.tokens.map((_, i) => tTop + i * (tokH + tokGap) + tokH / 2);
    const yq = ys[selected];

    const arcs = pr.tokens.map((_, j) => {
      const yj = ys[j];
      if (j > selected) {
        return `<line x1="${railX + 6}" y1="${yj.toFixed(1)}" x2="${railX + 128}" y2="${yj.toFixed(1)}" class="inst-mask-dash" stroke-dasharray="3 4" />
          <text x="${railX + 136}" y="${(yj + 3).toFixed(1)}" class="inst-micro-muted">× −∞ 未来不可见</text>`;
      }
      const w = activeP[j];
      const sw = (1.1 + w * 5.6).toFixed(2);
      const isSelf = j === selected;
      const dist = selected - j;
      const bow = isSelf ? 56 : 58 + dist * 34;
      const d = isSelf
        ? `M ${railX} ${(yj - 8).toFixed(1)} C ${railX + bow} ${(yj - 24).toFixed(1)}, ${railX + bow} ${(yj + 24).toFixed(1)}, ${railX} ${(yj + 8).toFixed(1)}`
        : `M ${railX} ${yj.toFixed(1)} C ${railX + bow} ${yj.toFixed(1)}, ${railX + bow} ${yq.toFixed(1)}, ${railX} ${yq.toFixed(1)}`;
      const lblX = isSelf ? railX + bow * 0.80 : railX + bow * 0.76;
      const lblY = isSelf ? yj - 12 : (yj + yq) / 2 + (dist === 1 ? -4 : 3);
      const pulse = w >= 0.08 ? `data-pulse="${isSelf ? 'warm' : 'accent'}" data-p-speed="${(0.30 + w * 0.36).toFixed(2)}" data-p-r="${(2.1 + w * 1.9).toFixed(1)}" data-p-phase="${((j * 0.21) % 1).toFixed(2)}"` : '';
      return `<path d="${d}" fill="none" stroke="${isSelf ? 'var(--accent-warm)' : 'var(--accent)'}" stroke-width="${sw}" opacity="${clamp(0.28 + w * 0.9, 0.3, 0.94).toFixed(2)}" stroke-linecap="round" ${pulse} />
        <text x="${lblX.toFixed(1)}" y="${lblY.toFixed(1)}" text-anchor="middle" class="inst-attn-lbl">${Math.round(w * 100)}%</text>`;
    }).join('');

    const railTokens = pr.tokens.map((t, i) => {
      const yc = ys[i];
      const isQ = i === selected;
      const isMask = i > selected;
      return `<g class="inst-tok-node ${isQ ? 'is-focus' : ''}" data-q="${i}">
        <rect x="462" y="${(yc - tokH / 2).toFixed(1)}" width="100" height="${tokH}" rx="3" class="${isQ ? 'lp-die-warm lp-is-active' : isMask ? 'lp-die-muted' : 'inst-tok-box'}" />
        <text x="${pr.ids[i] ? 498 : 512}" y="${(yc + 4.5).toFixed(1)}" text-anchor="middle" class="inst-tok-glyph" font-size="13" opacity="${isMask ? 0.45 : 1}">${esc(t)}</text>
        ${pr.ids[i] ? `<text x="554" y="${(yc + 3.5).toFixed(1)}" text-anchor="end" class="inst-tok-id" font-size="8.5">${pr.ids[i]}</text>` : ''}
        <line x1="562" y1="${yc.toFixed(1)}" x2="${railX}" y2="${yc.toFixed(1)}" class="inst-tok-wire ${isQ ? 'is-focus' : ''}" />
        <circle cx="${railX}" cy="${yc.toFixed(1)}" r="${isQ ? 5.2 : 3.6}" class="${isQ ? 'inst-dot-q' : isMask ? 'inst-dot-mask' : 'inst-dot-k'}" />
      </g>`;
    }).join('');

    // Col 03: Softmax Distribution Bars (x: 858..1166)
    const barMaxW = 166;
    const barRows = pr.tokens.map((t, i) => {
      const y = 136 + i * (N === 6 ? 34 : 46);
      const v = activeP[i];
      const masked = i > selected;
      const bw = masked ? 0 : Math.max(4, v * barMaxW);
      return `<g class="inst-clickable" data-q="${i}" opacity="${masked ? 0.45 : 1}">
        <text x="908" y="${y + 4}" text-anchor="end" class="${i === selected ? 'inst-micro-warm-bold' : 'inst-col-title'}" font-size="12">${esc(t)}</text>
        <rect x="920" y="${y - 8}" width="${barMaxW}" height="16" rx="2" fill="${masked ? `url(#${uid}-hatch)` : 'var(--surface-subtle)'}" stroke="${masked ? 'var(--rule)' : 'none'}" />
        ${!masked ? `<rect x="920" y="${y - 8}" width="${bw.toFixed(1)}" height="16" rx="2" fill="${i === selected ? 'var(--accent-warm)' : 'var(--accent)'}" opacity="${(0.55 + v * 0.45).toFixed(2)}" />` : ''}
        <text x="1158" y="${y + 4}" text-anchor="end" class="${masked ? 'inst-micro-muted' : i === selected ? 'inst-micro-warm-bold' : 'inst-cand-pct'}">${masked ? '遮罩' : `${(v * 100).toFixed(1)}%`}</text>
      </g>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L03', 'CAUSAL SELF-ATTENTION · LOWER-TRIANGULAR MASK & BEZIER FIELD', { dividers: [436, 836], divTop: 68, divBot: 374, rightTag: `Q = 「${pr.tokens[selected]}」 · ${selected + 1}/${N} 可见` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">下三角因果矩阵 <tspan class="inst-col-sub">(Q↓ / K→ · 点击任意行)</tspan></text>
      <text x="456" y="54" class="inst-col-no">02</text><text x="476" y="54" class="inst-col-title">贝塞尔因果弧视场 <tspan class="inst-col-sub">(脉冲：Key → Query)</tspan></text>
      <text x="856" y="54" class="inst-col-no">03</text><text x="876" y="54" class="inst-col-title">Softmax 权重分布 <tspan class="inst-col-sub">(τ=${scaleT.toFixed(2)})</tspan></text>
      <text x="${(gx - 10).toFixed(1)}" y="${(gy - 10).toFixed(1)}" text-anchor="end" class="inst-micro-muted">Q↓ K→</text>
      ${colHdrs}${matrixRows}
      <line x1="${railX}" y1="${(ys[0] - 10).toFixed(1)}" x2="${railX}" y2="${(ys[N - 1] + 10).toFixed(1)}" class="inst-attn-rail" />
      ${arcs}${railTokens}
      <rect x="858" y="80" width="302" height="32" rx="3" fill="var(--accent-warm-soft)" stroke="var(--accent-warm-border)" />
      <text x="872" y="100" class="inst-micro-warm-bold">QUERY · 「${esc(pr.tokens[selected])}」</text>
      <text x="1146" y="100" text-anchor="end" class="inst-micro-muted">可见前 ${selected + 1} 格 · 遮罩 ${N - selected - 1} 格</text>
      ${barRows}
      <line x1="858" y1="342" x2="1160" y2="342" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="858" y="362" class="inst-micro-ok-bold">Σ α = 1.000</text>
      <text x="1160" y="362" text-anchor="end" class="inst-micro-muted">熵 H = ${entropy.toFixed(2)} / ${Math.log2(Math.max(1, selected + 1)).toFixed(2)} bit</text>
      <text x="34" y="394" class="inst-micro-muted">斜纹上三角 = mask 设为 −∞，经 softmax 后精确归零 · 训练时整段并行输入，仍严格禁止偷看后文</text>
      <text x="1166" y="394" text-anchor="end" class="inst-micro-muted">τ 越小越聚焦单词 · τ 越大越接近平均分配</text>`;

    stepCodeEl.textContent = `Q${selected + 1} / ${N}`;
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 扫描视野';
    prevBtn.disabled = selected === 0;
    nextBtn.disabled = selected === N - 1;
    scaleVal.textContent = scaleT.toFixed(2);
    entropyVal.textContent = `H=${entropy.toFixed(2)} bit`;
    honestyEl.textContent = `${pr.badge} · 真实 MiniMind-3 使用 8Q / 4KV 分组查询注意力（GQA）与 QK-Norm。`;
    root.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.preset === presetKey)));

    runner.sync();
  }

  function onClick(e) {
    const q = e.target.closest('[data-q]');
    if (q) { stopPlay(); selected = Number(q.dataset.q); draw(); return; }
    const pb = e.target.closest('[data-preset]');
    if (pb) { stopPlay(); presetKey = pb.dataset.preset; selected = Math.min(selected, ATTN_PRESETS[presetKey].tokens.length - 1); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    const maxQ = ATTN_PRESETS[presetKey].tokens.length - 1;
    if (act === 'play') {
      if (playing) stopPlay();
      else {
        if (selected >= maxQ) selected = 0;
        playing = true;
        timer = setInterval(() => { if (selected >= ATTN_PRESETS[presetKey].tokens.length - 1) stopPlay(); else selected += 1; draw(); }, reduceMotion() ? 2000 : 1350);
      }
      draw();
    } else if (act === 'prev') { stopPlay(); selected = Math.max(0, selected - 1); draw(); }
    else if (act === 'next') { stopPlay(); selected = Math.min(maxQ, selected + 1); draw(); }
  }
  function onInput(e) {
    if (e.target.matches('[data-scale]')) { scaleT = Number(e.target.value); draw(); }
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onInput);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 04 · FIG. L04 — SFT 评分区域与错位 1 格 −100 梯度闸门
// =========================================================================
function mountLabelsLab(root) {
  const uid = nextPlateUid('lbl');
  const units = ['<s>', 'user', '\\n', '中国首都?', '</s>', '\\n', '<s>', 'asst', '\\n', '北京', '</s>', '\\n', 'PAD', 'PAD'];
  const fullTips = ['〈start〉', 'user', '换行', '中国首都？', '〈end〉', '换行', '〈start〉', 'assistant', '换行', '北京', '〈end〉', '换行', 'PAD', 'PAD'];
  let mode = 'sft';
  let step = 8; // 默认直接落在 换行 → 北京（首个计入 Loss 的交界点！）
  let playing = false;
  let timer = 0;
  let pausedPulse = reduceMotion();

  const isValid = i => (mode === 'sft' ? (i >= 9 && i <= 11) : (i >= 1 && i <= 11));

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="labels">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="训练目标模式">
        <button type="button" role="tab" data-mode="sft" aria-selected="true">SFT · 仅答案计分</button>
        <button type="button" role="tab" data-mode="pretrain" aria-selected="false">预训练 · 有效全文计分</button>
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">x[..., :-1, :] → y[..., 1:]</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 415" data-plate-svg role="img" aria-label="输入与标签错位一位与 -100 梯度闸门图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 逐位推演</button>
        <button type="button" class="lp-btn" data-act="prev" aria-label="上一位置">←</button>
        <button type="button" class="lp-btn" data-act="next" aria-label="下一位置">→</button>
        <button type="button" class="lp-btn is-ghost" data-act="reset">重置</button>
        <code class="lp-step-code" data-step-code>09 / 13</code>
      </div>
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">词块示意（非实际分词）。MiniMind 将移位后的整个 Batch 一起算交叉熵：单条全为 −100 不会必然 NaN，整个 Batch 无有效目标才会。</span>
      <span class="inst-foot-links"><a href="#/source/dataset/lm_dataset.py?line=90">lm_dataset.py:90 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const captionEl = root.querySelector('[data-caption]');
  const stepCodeEl = root.querySelector('[data-step-code]');
  const playBtn = root.querySelector('[data-act="play"]');
  const prevBtn = root.querySelector('[data-act="prev"]');
  const nextBtn = root.querySelector('[data-act="next"]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function draw() {
    const W = 1200, H = 415;
    const x0 = 104, cellW = 70, gap = 5, stride = cellW + gap; // 104 + 14*75 - 5 = 1149
    const cx = i => x0 + i * stride + cellW / 2;
    const inY = 112, inH = 44;
    const lblY = 224, lblH = 44;
    const gateIdx = mode === 'sft' ? 9 : 1;
    const gateX = x0 + gateIdx * stride - gap / 2;
    const padGateX = x0 + 12 * stride - gap / 2;
    const scoredCnt = units.reduce((acc, _, i) => acc + (isValid(i) ? 1 : 0), 0);
    const activeScored = isValid(step + 1);

    // Zone fills behind labels
    const maskZoneW = gateX - x0;
    const ansZoneW = padGateX - gateX;
    const padZoneW = (x0 + 14 * stride - gap) - padGateX;

    // Forward rail (spans all non-PAD 0..11)
    const fwdRailD = `M ${cx(0)} 86 L ${cx(11)} 86`;
    // Backward rail (runs right-to-left from pos 11 to gateX + 4)
    const bwdRailD = `M ${cx(11)} 296 L ${(gateX + 5).toFixed(1)} 296`;
    const deadRailD = `M ${(gateX - 6).toFixed(1)} 296 L ${cx(0)} 296`;

    // Faint diagonal shift-by-1 guide lines
    const guides = Array.from({ length: 13 }, (_, i) => {
      if (i === step) return '';
      const ok = isValid(i + 1);
      return `<line x1="${cx(i)}" y1="${inY + inH}" x2="${cx(i + 1)}" y2="${lblY}" stroke="${ok ? 'var(--accent-ok)' : 'var(--rule)'}" stroke-width="0.9" stroke-dasharray="${ok ? '2 2' : '2 4'}" opacity="${ok ? 0.55 : 0.45}" />`;
    }).join('');

    // Bold active shift-by-1 curved connector
    const sx = cx(step), tx = cx(step + 1);
    const shiftD = `M ${sx} ${inY + inH} C ${sx} ${inY + inH + 26}, ${tx} ${lblY - 26}, ${tx} ${lblY - 1}`;
    const pillX = clamp((sx + tx) / 2 - 78, 108, 990);

    // Cells
    const inCells = units.map((u, i) => {
      const x = x0 + i * stride;
      const isCur = i === step;
      const isPad = i >= 12;
      const isAns = i >= 9 && i <= 11;
      return `<g class="inst-clickable" data-pos="${Math.min(i, 12)}">
        <text x="${cx(i)}" y="104" text-anchor="middle" class="${isCur ? 'inst-col-no' : 'inst-micro-muted'}" font-size="8.5">${i}</text>
        <rect x="${x}" y="${inY}" width="${cellW}" height="${inH}" rx="2.5" class="${isCur ? 'lp-die-accent lp-is-active' : isPad ? 'lp-die-muted' : isAns ? 'lp-die-ok' : 'inst-tok-box'}" />
        <text x="${cx(i)}" y="${inY + 26}" text-anchor="middle" class="inst-sft-glyph" font-size="${u.length > 4 ? 10 : 11.5}" opacity="${isPad ? 0.45 : 1}">${esc(u)}</text>
      </g>`;
    }).join('');

    const lblCells = units.map((u, i) => {
      const x = x0 + i * stride;
      const ok = isValid(i);
      const isTgt = i === step + 1;
      return `<g class="inst-clickable" data-pos="${Math.max(0, Math.min(i - 1, 12))}">
        <rect x="${x}" y="${lblY}" width="${cellW}" height="${lblH}" rx="2.5" fill="${ok ? 'var(--accent-ok-soft)' : `url(#${uid}-hatch-warm)`}" stroke="${isTgt ? (ok ? 'var(--accent-ok)' : 'var(--accent-warm)') : (ok ? 'var(--accent-ok-border)' : 'var(--rule-strong)')}" stroke-width="${isTgt ? 2 : 0.9}" />
        <text x="${cx(i)}" y="${lblY + 26}" text-anchor="middle" class="${ok ? 'inst-micro-ok-bold' : 'inst-micro-muted'}" font-size="${ok && u.length > 4 ? 9.5 : 10.5}">${ok ? esc(u) : '−100'}</text>
        ${ok ? `<line x1="${cx(i)}" y1="${lblY + lblH}" x2="${cx(i)}" y2="296" stroke="var(--accent-warm)" stroke-width="1" stroke-dasharray="2 2" opacity="0.65" />` : ''}
      </g>`;
    }).join('');

    // Impact sparks at the -100 gate
    const impX = gateX + 4, impY = 296;
    const impact = `<g data-impact-key="sft-gate" opacity="0">
      <circle cx="${impX.toFixed(1)}" cy="${impY}" r="6" class="inst-impact-ring" />
      <line x1="${(impX + 2).toFixed(1)}" y1="${impY - 5}" x2="${(impX + 10).toFixed(1)}" y2="${impY - 11}" class="inst-impact-spark" />
      <line x1="${(impX + 2).toFixed(1)}" y1="${impY + 5}" x2="${(impX + 10).toFixed(1)}" y2="${impY + 11}" class="inst-impact-spark" />
      <line x1="${(impX + 4).toFixed(1)}" y1="${impY}" x2="${(impX + 13).toFixed(1)}" y2="${impY}" class="inst-impact-spark" />
    </g>`;

    // Proportion tape at y=336..362
    const tapeW = 1045;
    const ignW = Math.round(((14 - scoredCnt) / 14) * tapeW);
    const okW = tapeW - ignW;

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L04', 'NEXT-TOKEN SHIFT ALIGNMENT & IGNORE_INDEX = −100 GRADIENT GATE', { rightTag: `MODE: ${mode.toUpperCase()} · ${scoredCnt}/14 计入 LOSS` })}
      <text x="104" y="62" class="inst-micro-accent">前向 Attention 轨 · 题目与答案全部可读（仅 PAD 遮罩）</text>
      <text x="1149" y="62" text-anchor="end" class="inst-micro-muted">点击任意词块直接对齐检查</text>
      <path d="${fwdRailD}" fill="none" class="inst-sft-fwd-rail" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-count="3" data-p-speed="0.28" data-p-r="2.9" />
      <rect x="${x0}" y="${lblY - 6}" width="${Math.max(0, maskZoneW).toFixed(1)}" height="${lblH + 12}" rx="3" fill="url(#${uid}-hatch)" opacity="0.25" class="inst-sft-mask-zone" />
      <rect x="${gateX.toFixed(1)}" y="${lblY - 6}" width="${ansZoneW.toFixed(1)}" height="${lblH + 12}" rx="3" class="inst-sft-ans-zone" />
      <rect x="${padGateX.toFixed(1)}" y="${lblY - 6}" width="${padZoneW.toFixed(1)}" height="${lblH + 12}" rx="3" fill="url(#${uid}-hatch)" opacity="0.32" />
      <text x="94" y="${inY + 26}" text-anchor="end" class="inst-micro-accent" font-size="10">input_ids</text>
      <text x="94" y="${lblY + 26}" text-anchor="end" class="inst-micro-ok" font-size="10">labels</text>
      ${guides}
      <path d="${shiftD}" fill="none" stroke="${activeScored ? 'var(--accent-ok)' : 'var(--accent-warm)'}" stroke-width="2.4" ${activeScored ? '' : 'stroke-dasharray="5 3"'} marker-end="url(#${uid}-arr-${activeScored ? 'ok' : 'warm'})" data-pulse="${activeScored ? 'ok' : 'warm'}" data-p-speed="0.72" data-p-r="3.2" />
      <rect x="${pillX.toFixed(1)}" y="179" width="156" height="22" rx="11" class="inst-pill-bg" />
      <text x="${(pillX + 78).toFixed(1)}" y="193.5" text-anchor="middle" class="${activeScored ? 'inst-micro-ok-bold' : 'inst-micro-warm'}">[${step}]→[${step + 1}] · ${activeScored ? '✓ 计入 Loss' : '忽略 −100'}</text>
      ${inCells}${lblCells}
      <path d="${bwdRailD}" fill="none" class="inst-sft-bwd-rail" marker-end="url(#${uid}-arr-warm)" data-pulse="warm" data-p-count="2" data-p-speed="0.46" data-p-r="3.0" data-p-key="sft-gate" />
      <path d="${deadRailD}" fill="none" class="inst-sft-dead-rail" stroke-dasharray="3 4" />
      <line x1="${gateX.toFixed(1)}" y1="212" x2="${gateX.toFixed(1)}" y2="314" class="inst-gate-line" />
      <rect x="${(gateX - 30).toFixed(1)}" y="310" width="60" height="17" rx="2" class="inst-gate-badge" />
      <text x="${gateX.toFixed(1)}" y="321.5" text-anchor="middle" class="inst-gate-txt">−100 闸</text>
      ${impact}
      <text x="94" y="300" text-anchor="end" class="inst-micro-warm" font-size="9.5">反向 grad</text>
      ${gateIdx >= 2 ? `<text x="${((x0 + gateX) / 2).toFixed(1)}" y="314" text-anchor="middle" class="inst-micro-muted">grad = 0 · 题目不产生预测惩罚</text>` : ''}
      <text x="${((gateX + padGateX) / 2).toFixed(1)}" y="314" text-anchor="middle" class="inst-micro-warm">← 梯度反传仅来自有效标签</text>
      <text x="94" y="354" text-anchor="end" class="inst-micro-muted">监督占比</text>
      <rect x="${x0}" y="338" width="${ignW}" height="24" rx="2" fill="url(#${uid}-hatch-warm)" class="inst-tape-mask" />
      <rect x="${x0 + ignW}" y="338" width="${okW}" height="24" rx="2" class="inst-tape-ok" />
      <text x="${x0 + ignW / 2}" y="354" text-anchor="middle" class="inst-tape-lbl-m">−100 忽略 · ${14 - scoredCnt}/14 (${((14 - scoredCnt) / 14 * 100).toFixed(1)}%)</text>
      <text x="${x0 + ignW + okW / 2}" y="354" text-anchor="middle" class="inst-tape-lbl-ok">计分 ${scoredCnt}/14 (${(scoredCnt / 14 * 100).toFixed(1)}%)</text>
      <text x="104" y="388" class="inst-micro-muted">当前对齐：logits[${step}]（输入「${esc(fullTips[step])}」）预测 labels[${step + 1}]（目标「${activeScored ? esc(fullTips[step + 1]) : '−100'}」）</text>`;

    captionEl.textContent = mode === 'sft'
      ? `logits[${step}]（${fullTips[step]}）→ labels[${step + 1}]（${activeScored ? `${fullTips[step + 1]} · ✓ 计入 Loss` : '−100 · 不评分'}）。User 题目仍被 Attention 读取，忽略目标≠删除上下文。`
      : `预训练模式对全部有效正文的下一 Token 评分（不区分 user/assistant），仅首 Token 与末尾 PAD 为 −100。`;
    stepCodeEl.textContent = `${String(step + 1).padStart(2, '0')} / 13`;
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 逐位推演';
    prevBtn.disabled = step === 0;
    nextBtn.disabled = step === 12;
    root.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === mode)));
    runner.sync();
  }

  function onClick(e) {
    const mb = e.target.closest('[data-mode]');
    if (mb) { mode = mb.dataset.mode; draw(); return; }
    const ps = e.target.closest('[data-pos]');
    if (ps) { stopPlay(); step = clamp(Number(ps.dataset.pos), 0, 12); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'play') {
      if (playing) stopPlay();
      else {
        if (step >= 12) step = 0;
        playing = true;
        timer = setInterval(() => { if (step >= 12) stopPlay(); else step += 1; draw(); }, reduceMotion() ? 1900 : 1200);
      }
    } else if (act === 'prev') { stopPlay(); step = Math.max(0, step - 1); }
    else if (act === 'next') { stopPlay(); step = Math.min(12, step + 1); }
    else if (act === 'reset') { stopPlay(); step = 0; }
    draw();
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  root.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    root.removeEventListener('click', onClick);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 05 · FIG. L05 — KV Cache 复用轨 + O(n)/O(n²) 实时曲线 + 显存标尺
// =========================================================================
function mountCacheLab(root) {
  const uid = nextPlateUid('kvc');
  const tokens = ['我', '喜欢', '学习', '模型', '的', '工作', '原理', '。', '然后'];
  let cached = true;
  let step = 2; // 默认在 Decode 第 2 步，一眼对比「跳过前向」与「历史读取弧」
  let playing = false;
  let timer = 0;
  let cacheLength = 4096;
  let kvHeads = 4;
  let pausedPulse = reduceMotion();

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="cache">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="KV 缓存开关">
        <button type="button" role="tab" data-cache="on" aria-selected="true">开启 KV Cache · O(n)</button>
        <button type="button" role="tab" data-cache="off" aria-selected="false">关闭缓存（重算全文）· O(n²)</button>
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill" data-phase-pill>DECODE · +2</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 425" data-plate-svg role="img" aria-label="KV Cache Prefill 与 Decode 复用对比图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 播放生成</button>
        <button type="button" class="lp-btn" data-act="prev" aria-label="上一步">←</button>
        <button type="button" class="lp-btn" data-act="next" aria-label="下一步">→</button>
        <button type="button" class="lp-btn is-ghost" data-act="reset">回到 Prefill</button>
        <code class="lp-step-code" data-step-code>03 / 06</code>
      </div>
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
    </div>
    <div class="lp-sub-sheet lp-mem-calc">
      <div class="lp-sheet-head">
        <span>KV 显存实算标尺 · <code>2 × 8层 × L × H_kv × 96 × 2B (FP16/BF16, Batch=1)</code></span>
        <strong class="lp-mem-readout" data-mem-big></strong>
      </div>
      <div class="lp-mem-controls">
        <label class="inst-temp-ctrl lp-grow">
          <span>上下文长度 L</span>
          <input type="range" data-len min="256" max="32768" step="256" value="${cacheLength}" aria-label="上下文 Token 长度" />
          <strong data-len-val></strong>
        </label>
        <div class="inst-seg" role="group" aria-label="KV Head 数量">
          <button type="button" data-heads="4" aria-pressed="true">4 KV Heads · GQA</button>
          <button type="button" data-heads="8" aria-pressed="false">8 KV Heads · MHA 对照</button>
        </div>
      </div>
      <div class="lp-mem-bars" data-mem-bars></div>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">K/V 是当前上下文的中间激活张量，W_k/W_v 是训练固定的权重。缓存省掉旧词重复前向，不会省掉新 Query 对历史 K/V 的注意力读取。</span>
      <span class="inst-foot-links"><a href="#/source/model/model_minimind.py?line=150">model_minimind.py:150 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const captionEl = root.querySelector('[data-caption]');
  const stepCodeEl = root.querySelector('[data-step-code]');
  const phasePill = root.querySelector('[data-phase-pill]');
  const playBtn = root.querySelector('[data-act="play"]');
  const prevBtn = root.querySelector('[data-act="prev"]');
  const nextBtn = root.querySelector('[data-act="next"]');
  const memBig = root.querySelector('[data-mem-big]');
  const lenVal = root.querySelector('[data-len-val]');
  const memBars = root.querySelector('[data-mem-bars]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function drawMem() {
    const gqaMb = 2 * 8 * cacheLength * 4 * 96 * 2 / 1024 / 1024;
    const mhaMb = 2 * 8 * cacheLength * 8 * 96 * 2 / 1024 / 1024;
    const activeMb = kvHeads === 4 ? gqaMb : mhaMb;
    const maxMb = 768; // 32K MHA 768 MiB
    memBig.textContent = `${activeMb.toFixed(1)} MiB`;
    lenVal.textContent = `${cacheLength.toLocaleString()} tok`;
    memBars.innerHTML = `
      <div class="lp-mbar ${kvHeads === 4 ? 'is-active' : ''}">
        <span>MiniMind GQA (4 KV Heads)</span>
        <div><i style="width:${clamp(gqaMb / maxMb * 100, 1.5, 100).toFixed(1)}%" class="is-ok"></i></div>
        <code>${gqaMb.toFixed(1)} MiB</code>
      </div>
      <div class="lp-mbar ${kvHeads === 8 ? 'is-active' : ''}">
        <span>标准 MHA 对照 (8 KV Heads)</span>
        <div><i style="width:${clamp(mhaMb / maxMb * 100, 1.5, 100).toFixed(1)}%" class="is-warm"></i></div>
        <code>${mhaMb.toFixed(1)} MiB（2.0×）</code>
      </div>`;
    root.querySelectorAll('[data-heads]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.heads) === kvHeads)));
  }

  function draw() {
    const W = 1200, H = 425;
    const n = 4 + step;
    const isPrefill = step === 0;
    const cumOn = n;
    const cumOff = (step + 1) * (8 + step) / 2;
    const saved = cumOff - cumOn;
    const stepCost = cached && !isPrefill ? 1 : n;

    // Left 9 token slots (x: 112..804)
    const x0 = 114, sw = 68, gap = 8, stride = sw + gap; // 114 + 9*76 - 8 = 790
    const cx = i => x0 + i * stride + sw / 2;
    const yIn = 90, yProj = 172, yKv = 252, yAttn = 348;

    const slots = tokens.map((tok, i) => {
      const x = x0 + i * stride;
      if (i >= n) {
        return `<g opacity="0.28">
          <rect x="${x}" y="${yIn}" width="${sw}" height="38" rx="2.5" fill="none" stroke="var(--rule-strong)" stroke-dasharray="3 3" />
          <text x="${cx(i)}" y="${yIn + 23}" text-anchor="middle" class="inst-micro-muted">${esc(tok)}</text>
          <rect x="${x}" y="${yKv}" width="${sw}" height="46" rx="2.5" fill="none" stroke="var(--rule)" stroke-dasharray="2 3" />
        </g>`;
      }
      const isFresh = isPrefill || i === n - 1;
      const isReused = cached && !isPrefill && i < n - 1;
      const projTone = isFresh ? (isPrefill ? 'accent' : 'ok') : 'warm';
      const downInD = `M ${cx(i)} ${yIn + 38} L ${cx(i)} ${yProj - 1}`;
      const downKvD = `M ${cx(i)} ${yProj + 38} L ${cx(i)} ${yKv - 1}`;
      const pulse1 = !isReused ? `data-pulse="${projTone}" data-p-speed="0.88" data-p-r="2.5" data-p-phase="${(i * 0.11).toFixed(2)}"` : '';
      const pulse2 = !isReused ? `data-pulse="${projTone}" data-p-speed="0.88" data-p-r="2.5" data-p-phase="${((i * 0.11 + 0.45) % 1).toFixed(2)}"` : '';

      return `<g>
        <rect x="${x}" y="${yIn}" width="${sw}" height="38" rx="2.5" class="${isFresh && !isPrefill ? 'lp-die-ok lp-is-active-ok' : 'inst-tok-box'}" />
        <text x="${cx(i)}" y="${yIn + 23}" text-anchor="middle" class="inst-tok-glyph" font-size="13">${esc(tok)}</text>
        <path d="${downInD}" fill="none" stroke="${isReused ? 'var(--rule)' : `var(--accent${projTone === 'accent' ? '' : `-${projTone}`})`}" stroke-width="${isReused ? 0.9 : 1.7}" ${isReused ? 'stroke-dasharray="2 3"' : `marker-end="url(#${uid}-arr-${projTone})"`} ${pulse1} />
        <rect x="${x}" y="${yProj}" width="${sw}" height="38" rx="2.5" fill="${isReused ? `url(#${uid}-hatch)` : projTone === 'warm' ? 'var(--accent-warm-soft)' : projTone === 'ok' ? 'var(--accent-ok-soft)' : 'var(--accent-soft)'}" stroke="${isReused ? 'var(--rule-strong)' : projTone === 'warm' ? 'var(--accent-warm)' : projTone === 'ok' ? 'var(--accent-ok)' : 'var(--accent)'}" stroke-width="${isFresh ? 1.5 : 1}" />
        <text x="${cx(i)}" y="${yProj + 17}" text-anchor="middle" class="${isReused ? 'inst-micro-muted' : projTone === 'warm' ? 'inst-micro-warm-bold' : projTone === 'ok' ? 'inst-micro-ok-bold' : 'inst-micro-accent'}" font-size="9">${isReused ? '跳过前向' : isFresh && !isPrefill ? 'Q·K·V' : '重算 QKV'}</text>
        <text x="${cx(i)}" y="${yProj + 30}" text-anchor="middle" class="inst-micro-muted" font-size="8">${isReused ? 'CACHED' : isPrefill ? 'PREFILL' : isFresh ? 'NEW' : 'WASTE!'}</text>
        <path d="${downKvD}" fill="none" stroke="${isReused ? 'var(--rule)' : `var(--accent${projTone === 'accent' ? '' : `-${projTone}`})`}" stroke-width="${isReused ? 0.8 : 1.6}" ${isReused ? 'stroke-dasharray="2 3"' : `marker-end="url(#${uid}-arr-${projTone})"`} ${pulse2} />
        <rect x="${x}" y="${yKv}" width="${sw}" height="22" rx="2" fill="${isFresh && !isPrefill ? 'var(--accent-ok)' : 'var(--accent-ok-soft)'}" stroke="var(--accent-ok-border)" stroke-width="0.9" />
        <text x="${cx(i)}" y="${yKv + 14.5}" text-anchor="middle" font-family="var(--mono)" font-size="9.5" font-weight="700" fill="${isFresh && !isPrefill ? 'var(--accent-ink)' : 'var(--accent-ok)'}">K${i + 1}</text>
        <rect x="${x}" y="${yKv + 24}" width="${sw}" height="22" rx="2" fill="${isFresh && !isPrefill ? 'var(--accent)' : 'var(--accent-soft)'}" stroke="var(--accent-border)" stroke-width="0.9" />
        <text x="${cx(i)}" y="${yKv + 38.5}" text-anchor="middle" font-family="var(--mono)" font-size="9.5" font-weight="700" fill="${isFresh && !isPrefill ? 'var(--accent-ink)' : 'var(--accent)'}">V${i + 1}</text>
      </g>`;
    }).join('');

    // Read-back curves from ALL active K/V slots into fresh Query Q_n node
    const qx = cx(n - 1);
    const readArcs = Array.from({ length: n }, (_, i) => {
      const sx = cx(i);
      const d = i === n - 1
        ? `M ${sx} ${yKv + 46} L ${qx} ${yAttn - 13}`
        : `M ${sx} ${yKv + 46} C ${sx} ${yAttn - 2}, ${qx - 18} ${yAttn - 2}, ${qx - 12} ${yAttn - 4}`;
      const pulse = (i === 0 || i === n - 2 || i === n - 1) ? `data-pulse="ok" data-p-speed="0.46" data-p-r="2.2" data-p-phase="${(i * 0.21).toFixed(2)}"` : '';
      return `<path d="${d}" fill="none" stroke="var(--accent-ok)" stroke-width="${i === n - 1 ? 1.8 : 1.1}" opacity="${i === n - 1 ? 0.9 : 0.52}" ${pulse} />`;
    }).join('');

    // Right mini dual-curve chart: O(n) vs O(n^2) (x: 868..1152, y: 96..254)
    const cL = 886, cR = 1148, cT = 98, cB = 248, cw = cR - cL, ch = cB - cT;
    const xS = k => cL + (k / 5) * cw;
    const yV = v => cB - (v / 42) * ch;
    const ptsOff = [0, 1, 2, 3, 4, 5].map(k => [xS(k), yV((k + 1) * (8 + k) / 2)]);
    const ptsOn = [0, 1, 2, 3, 4, 5].map(k => [xS(k), yV(4 + k)]);
    const gapPoly = ptsOff.slice(0, step + 1).concat(ptsOn.slice(0, step + 1).reverse()).map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L05', 'KV CACHE REUSE TOPOLOGY · PREFILL & AUTOREGRESSIVE DECODE', { dividers: [824], divTop: 68, divBot: 382, rightTag: cached ? `KV ON · 已省 ${saved} 次前向` : `KV OFF · 重复算 ${saved} 次` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">输入 → 投影 → 显存 KV 槽位 <tspan class="inst-col-sub">(${isPrefill ? 'Prefill 首次建表' : cached ? 'Decode 仅算最右 1 词' : 'Decode 浪费重算全部前文'})</tspan></text>
      <text x="846" y="54" class="inst-col-no">02</text><text x="866" y="54" class="inst-col-title">累计前向次数 <tspan class="inst-col-sub">O(n) vs O(n²)</tspan></text>
      <text x="102" y="${yIn + 23}" text-anchor="end" class="inst-micro-muted">当前前缀</text>
      <text x="102" y="${yProj + 23}" text-anchor="end" class="inst-micro-muted">W_q/k/v</text>
      <text x="102" y="${yKv + 26}" text-anchor="end" class="inst-micro-ok">KV 显存</text>
      <text x="102" y="${yAttn + 4}" text-anchor="end" class="inst-micro-accent">Attn 读取</text>
      ${slots}${readArcs}
      <rect x="${(qx - 46).toFixed(1)}" y="${yAttn - 13}" width="92" height="26" rx="13" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.3" />
      <text x="${qx.toFixed(1)}" y="${yAttn + 3.5}" text-anchor="middle" class="inst-micro-accent">Q${n} 读全部 K/V</text>
      <line x1="${cL}" y1="${cB}" x2="${cR}" y2="${cB}" stroke="var(--rule-strong)" />
      ${[0, 10, 20, 30, 40].map(v => `<line x1="${cL}" y1="${yV(v).toFixed(1)}" x2="${cR}" y2="${yV(v).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" /><text x="${cL - 6}" y="${(yV(v) + 3).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${v}</text>`).join('')}
      ${step > 0 ? `<polygon points="${gapPoly}" fill="url(#${uid}-hatch-ok)" opacity="0.55" />` : ''}
      <polyline points="${ptsOff.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--accent-warm)" stroke-width="${cached ? 1.4 : 2.5}" ${cached ? 'stroke-dasharray="4 3"' : ''} />
      <polyline points="${ptsOn.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--accent-ok)" stroke-width="${cached ? 2.5 : 1.4}" ${cached ? '' : 'stroke-dasharray="4 3"'} />
      <line x1="${xS(step).toFixed(1)}" y1="${cT}" x2="${xS(step).toFixed(1)}" y2="${cB}" stroke="var(--ink)" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.5" />
      <circle cx="${xS(step).toFixed(1)}" cy="${yV(cumOff).toFixed(1)}" r="${cached ? 3.5 : 5}" fill="var(--accent-warm)" />
      <circle cx="${xS(step).toFixed(1)}" cy="${yV(cumOn).toFixed(1)}" r="${cached ? 5 : 3.5}" fill="var(--accent-ok)" />
      <text x="${cR}" y="${(yV(39) - 6).toFixed(1)}" text-anchor="end" class="inst-micro-warm">无缓存 39</text>
      <text x="${cR}" y="${(yV(9) - 6).toFixed(1)}" text-anchor="end" class="inst-micro-ok">KV 复用 9</text>
      <text x="${cL}" y="${cB + 16}" class="inst-micro-muted">Prefill (4)</text>
      <text x="${cR}" y="${cB + 16}" text-anchor="end" class="inst-micro-muted">Decode +5 (9)</text>
      <rect x="854" y="286" width="96" height="62" rx="3" class="inst-tok-box" />
      <text x="902" y="317" text-anchor="middle" class="inst-kpi-big">${n}</text>
      <text x="902" y="336" text-anchor="middle" class="inst-micro-muted">当前上下文</text>
      <rect x="960" y="286" width="96" height="62" rx="3" class="inst-tok-box" />
      <text x="1008" y="317" text-anchor="middle" class="${cached && !isPrefill ? 'inst-kpi-ok' : 'inst-kpi-warm'}">${stepCost}</text>
      <text x="1008" y="336" text-anchor="middle" class="inst-micro-muted">本步前向词</text>
      <rect x="1066" y="286" width="96" height="62" rx="3" class="inst-tok-box" />
      <text x="1114" y="317" text-anchor="middle" class="${cached ? 'inst-kpi-ok' : 'inst-kpi-warm'}">${cached ? cumOn : cumOff}</text>
      <text x="1114" y="336" text-anchor="middle" class="inst-micro-muted">累计前向词</text>
      <text x="1008" y="368" text-anchor="middle" class="${cached ? 'inst-micro-ok-bold' : 'inst-micro-warm'}">${saved === 0 ? 'Prefill 阶段两者开销相同（4 词）' : cached ? `已节省 ${saved} 次重复前向（−${Math.round(saved / cumOff * 100)}%）` : `多做了 ${saved} 次重复前向（+${Math.round(saved / cumOn * 100)}%）`}</text>
      <text x="34" y="398" class="inst-micro-muted">绿色回读弧表示：即使跳过历史 W_k/W_v 计算，新词 Q${n} 仍须与显存中全部 K₁..K${n} 做点积</text>`;

    phasePill.textContent = isPrefill ? 'PREFILL · 4 词建表' : `DECODE · 新增第 ${n} 词`;
    stepCodeEl.textContent = `${String(step + 1).padStart(2, '0')} / 06`;
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 播放生成';
    prevBtn.disabled = step === 0;
    nextBtn.disabled = step === 5;
    captionEl.textContent = isPrefill
      ? 'Prefill：一次性并行处理 4 个前缀 Token，为 8 层写入初始 K₁–K₄ / V₁–V₄。'
      : cached
        ? `Decode +${step}：旧前缀 ${n - 1} 词直接跳过前向投影，仅计算「${tokens[n - 1]}」并追加 K${n}/V${n}。`
        : `关闭缓存：每多吐 1 字就把全部 ${n} 词重跑一遍前向，累计前向次数按 n(n+1)/2 膨胀！`;
    root.querySelectorAll('[data-cache]').forEach(b => b.setAttribute('aria-selected', String((b.dataset.cache === 'on') === cached)));
    runner.sync();
  }

  function onClick(e) {
    const cb = e.target.closest('[data-cache]');
    if (cb) { cached = cb.dataset.cache === 'on'; draw(); return; }
    const hb = e.target.closest('[data-heads]');
    if (hb) { kvHeads = Number(hb.dataset.heads); drawMem(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'play') {
      if (playing) stopPlay();
      else {
        if (step >= 5) step = 0;
        playing = true;
        timer = setInterval(() => { if (step >= 5) stopPlay(); else step += 1; draw(); }, reduceMotion() ? 2000 : 1400);
      }
    } else if (act === 'prev') { stopPlay(); step = Math.max(0, step - 1); }
    else if (act === 'next') { stopPlay(); step = Math.min(5, step + 1); }
    else if (act === 'reset') { stopPlay(); step = 0; }
    draw();
  }
  function onInput(e) {
    if (e.target.matches('[data-len]')) { cacheLength = Number(e.target.value); drawMem(); }
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', onVis);
  drawMem();
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onInput);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 06 · FIG. L06 — 五段式采样过滤漏斗（惩罚重排 / Top-K / Top-P / 抽样）
// =========================================================================
function mountSamplingLab(root) {
  const uid = nextPlateUid('smp');
  let doSample = true;
  let temperature = 0.85;
  let topK = 5;
  let topP = 0.85;
  let repPenalty = 1.0;
  let lastDrawn = null;
  let history = [];
  let pausedPulse = reduceMotion();

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="sampling">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="解码模式">
        <button type="button" role="tab" data-smode="sample" aria-selected="true">采样 do_sample=True</button>
        <button type="button" role="tab" data-smode="greedy" aria-selected="false">贪心 argmax（#912 修复）</button>
      </div>
      <div class="inst-toolbar-right">
        <button type="button" class="inst-action-chip" data-draw-one>🎲 按分布抽样一次</button>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="温度、重复惩罚、Top-K 与 Top-P 五段式过滤漏斗图"></svg>`)}
    <div class="inst-console lp-sliders-grid4">
      <label class="lp-slider-cell" data-wrap="temp">
        <div><span>Temperature <code>T</code></span><strong data-out="temp">0.85</strong></div>
        <input type="range" data-sf="temp" min="0.1" max="2.0" step="0.05" value="${temperature}" aria-label="Temperature 温度" />
      </label>
      <label class="lp-slider-cell" data-wrap="topk">
        <div><span>Top-K（0=关闭）</span><strong data-out="topk">5</strong></div>
        <input type="range" data-sf="topk" min="0" max="8" step="1" value="${topK}" aria-label="Top-K 数量" />
      </label>
      <label class="lp-slider-cell" data-wrap="topp">
        <div><span>Top-P 核阈值</span><strong data-out="topp">0.85</strong></div>
        <input type="range" data-sf="topp" min="0.15" max="1.0" step="0.05" value="${topP}" aria-label="Top-P 阈值" />
      </label>
      <label class="lp-slider-cell" data-wrap="rep">
        <div><span>Repetition Penalty</span><strong data-out="rep">1.00</strong></div>
        <input type="range" data-sf="rep" min="1.0" max="2.0" step="0.05" value="${repPenalty}" aria-label="重复惩罚系数" />
      </label>
    </div>
    <div class="lp-draw-strip" data-history></div>
    <div class="inst-foot">
      <span class="inst-honesty">教学 Logit 示意（提示词「中国的首都是？」，其中「首都」「中国」已在前文出现；6,400 词表中「北京 #5412 / 中国 #1405」等为单 Token，「首都 / 上海 / 南京」为双词示意）。</span>
      <span class="inst-foot-links"><a href="#/source/model/model_minimind.py?line=262">generate() 源码 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const histEl = root.querySelector('[data-history]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function compute() {
    const items = SAMPLE_CANDIDATES.map((c, origIdx) => {
      let s = doSample ? c.logit / temperature : c.logit;
      if (repPenalty !== 1.0 && c.seen) s = s > 0 ? s / repPenalty : s * repPenalty;
      return { ...c, origIdx, score: s, status: 'kept', preProb: 0, prevCum: 0, cum: 0, prob: 0 };
    });
    const sorted = [...items].sort((a, b) => b.score - a.score);
    if (!doSample) {
      sorted.forEach((it, i) => { it.status = i === 0 ? 'top' : 'greedy'; it.prob = i === 0 ? 1 : 0; it.preProb = i === 0 ? 1 : 0; it.cum = 1; });
    } else {
      if (topK > 0 && topK < sorted.length) {
        const cutoff = sorted[topK - 1].score;
        sorted.forEach(it => { if (it.score < cutoff) it.status = 'topk'; });
      }
      const afterK = sorted.filter(it => it.status === 'kept');
      const maxK = Math.max(...afterK.map(it => it.score));
      const expsK = afterK.map(it => Math.exp(it.score - maxK));
      const sumK = expsK.reduce((a, b) => a + b, 0);
      let cum = 0;
      afterK.forEach((it, idx) => {
        it.preProb = expsK[idx] / sumK;
        it.prevCum = cum;
        cum += it.preProb;
        it.cum = cum;
        if (topP < 1.0 && idx > 0 && it.prevCum > topP) it.status = 'topp';
      });
      const kept = sorted.filter(it => it.status === 'kept');
      const maxF = Math.max(...kept.map(it => it.score));
      const expsF = kept.map(it => Math.exp(it.score - maxF));
      const sumF = expsF.reduce((a, b) => a + b, 0);
      kept.forEach((it, idx) => { it.prob = expsF[idx] / sumF; });
      if (kept[0]) kept[0].status = 'top';
    }
    let entropy = 0;
    for (const it of sorted) if (it.prob > 1e-9) entropy -= it.prob * Math.log2(it.prob);
    return { sorted, entropy };
  }

  let latestSorted = [];

  function draw() {
    const W = 1200, H = 420;
    const { sorted, entropy } = compute();
    latestSorted = sorted;
    const rowY = r => 96 + r * 35; // 96..341
    const keptCount = sorted.filter(it => it.status === 'top' || it.status === 'kept').length;

    // Col 01: Original Logit list (x: 34..186)
    const origMarkup = SAMPLE_CANDIDATES.map((c, r) => {
      const y = rowY(r);
      return `<g>
        <rect x="36" y="${y - 12}" width="150" height="24" rx="2.5" class="${c.seen && repPenalty > 1 ? 'lp-die-warm' : 'inst-tok-box'}" />
        <text x="48" y="${y + 4}" class="inst-cand-txt">${esc(c.token)}</text>
        ${c.seen ? `<rect x="82" y="${y - 7}" width="32" height="14" rx="2" fill="var(--accent-warm-soft)" stroke="var(--accent-warm-border)" stroke-width="0.7" /><text x="98" y="${y + 3}" text-anchor="middle" font-size="7.5" fill="var(--accent-warm)" font-family="var(--mono)">已出现</text>` : ''}
        <text x="176" y="${y + 3.5}" text-anchor="end" class="inst-micro-muted">${c.logit >= 0 ? '+' : ''}${c.logit.toFixed(1)}</text>
      </g>`;
    }).join('');

    // Reorder Bezier wires Col 01 -> Col 02 (x: 186 -> 270)
    const wires12 = sorted.map((it, rNew) => {
      const y1 = rowY(it.origIdx), y2 = rowY(rNew);
      const moved = it.origIdx !== rNew;
      const alive = it.status === 'top' || it.status === 'kept';
      const d = `M 186 ${y1} C 224 ${y1}, 232 ${y2}, 270 ${y2}`;
      const col = it.seen && repPenalty > 1 ? 'var(--accent-warm)' : alive ? 'var(--accent)' : 'var(--rule-strong)';
      return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${moved ? 2 : alive ? 1.3 : 0.8}" opacity="${alive || moved ? 0.78 : 0.35}" />`;
    }).join('');

    // Col 02: Penalized & Scaled score (x: 270..438)
    const col2Markup = sorted.map((it, r) => {
      const y = rowY(r);
      const alive = it.status === 'top' || it.status === 'kept';
      return `<g opacity="${alive ? 1 : 0.55}">
        <rect x="270" y="${y - 12}" width="166" height="24" rx="2.5" class="${it.seen && repPenalty > 1 ? 'lp-die-warm' : 'inst-tok-box'}" />
        <text x="282" y="${y + 4}" class="inst-cand-txt">${esc(it.token)}</text>
        <text x="318" y="${y + 3.5}" class="inst-micro-muted" font-size="8">${esc(it.note)}</text>
        <text x="426" y="${y + 3.5}" text-anchor="end" class="${it.seen && repPenalty > 1 ? 'inst-micro-warm-bold' : 'inst-micro-accent'}">${it.score.toFixed(2)}</text>
      </g>`;
    }).join('');

    // Col 03: Top-K Gate (x: 470..616)
    const kCutY = doSample && topK > 0 && topK < 8 ? rowY(topK - 1) + 17.5 : null;
    const col3Markup = sorted.map((it, r) => {
      const y = rowY(r);
      const cutK = it.status === 'topk' || it.status === 'greedy';
      const d = `M 436 ${y} L 478 ${y}`;
      return `<g>
        <path d="${d}" fill="none" stroke="${cutK ? 'var(--rule-strong)' : 'var(--accent)'}" stroke-width="${cutK ? 0.8 : 1.3}" ${cutK ? 'stroke-dasharray="2 3"' : ''} />
        <rect x="478" y="${y - 9.5}" width="128" height="19" rx="2" fill="${cutK ? `url(#${uid}-hatch-warm)` : 'var(--accent-soft)'}" stroke="${cutK ? 'var(--accent-warm-border)' : 'var(--accent-border)'}" stroke-width="0.9" />
        <text x="488" y="${y + 3}" class="${cutK ? 'inst-micro-muted' : 'inst-micro-accent'}" font-size="9">#${r + 1} ${esc(it.token)}</text>
        <text x="598" y="${y + 3}" text-anchor="end" class="${cutK ? 'inst-micro-warm' : 'inst-micro-ok'}" font-size="8">${cutK ? (it.status === 'greedy' ? '非最大' : 'Top-K 截') : '通过'}</text>
      </g>`;
    }).join('');
    const kGateLine = kCutY !== null
      ? `<line x1="466" y1="${kCutY}" x2="618" y2="${kCutY}" stroke="var(--accent-warm)" stroke-width="1.8" stroke-dasharray="5 3" />
         <rect x="556" y="${(kCutY - 6).toFixed(1)}" width="58" height="12" rx="1.5" class="inst-gate-badge" />
         <text x="585" y="${(kCutY + 2.6).toFixed(1)}" text-anchor="middle" font-family="var(--mono)" font-size="7.2" font-weight="700" fill="#ffffff">K=${topK} 截断</text>`
      : '';

    // Col 04: Top-P Cumulative Cylinder (x: 704..768, y: 84..352, H=268)
    const cylX = 704, cylW = 62, cylT = 86, cylH = 264;
    const afterK = sorted.filter(it => it.status !== 'topk' && it.status !== 'greedy');
    const cylSegs = afterK.map((it, idx) => {
      const sy = cylT + it.prevCum * cylH;
      const sh = Math.max(2, it.preProb * cylH);
      const midY = sy + sh / 2;
      const rSorted = sorted.indexOf(it);
      const cutP = it.status === 'topp';
      const inD = `M 606 ${rowY(rSorted)} C 654 ${rowY(rSorted)}, 660 ${midY.toFixed(1)}, ${cylX} ${midY.toFixed(1)}`;
      const outD = `M ${cylX + cylW} ${midY.toFixed(1)} C 804 ${midY.toFixed(1)}, 822 ${rowY(rSorted)}, 864 ${rowY(rSorted)}`;
      const pulse = !cutP ? `data-pulse="${idx === 0 ? 'ok' : 'accent'}" data-p-speed="${(0.34 + it.prob * 0.36).toFixed(2)}" data-p-r="${(2.0 + it.prob * 1.8).toFixed(1)}" data-p-phase="${(idx * 0.18).toFixed(2)}"` : '';
      return `<path d="${inD}" fill="none" stroke="${cutP ? 'var(--rule-strong)' : 'var(--accent)'}" stroke-width="${cutP ? 0.8 : 1.25}" opacity="${cutP ? 0.45 : 0.72}" />
        <rect x="${cylX}" y="${sy.toFixed(1)}" width="${cylW}" height="${sh.toFixed(1)}" fill="${cutP ? `url(#${uid}-hatch-warm)` : idx === 0 ? 'var(--accent-ok)' : 'var(--accent)'}" opacity="${cutP ? 0.9 : clamp(0.32 + (1 - idx * 0.11) * 0.55, 0.25, 0.92).toFixed(2)}" stroke="var(--bg)" stroke-width="0.9" />
        ${sh >= 16 ? `<text x="${cylX + cylW / 2}" y="${(midY + 3.5).toFixed(1)}" text-anchor="middle" font-size="9" font-family="var(--serif)" font-weight="700" fill="${cutP ? 'var(--muted)' : 'var(--accent-ink)'}">${esc(it.token)}</text>` : ''}
        <path d="${outD}" fill="none" stroke="${cutP ? 'var(--rule-strong)' : idx === 0 ? 'var(--accent-ok)' : 'var(--accent)'}" stroke-width="${cutP ? 0.8 : (1.1 + it.prob * 3.8).toFixed(1)}" ${cutP ? 'stroke-dasharray="2 3"' : ''} opacity="${cutP ? 0.35 : 0.82}" ${pulse} />`;
    }).join('');
    const pLineY = cylT + topP * cylH;
    const pGate = doSample && topP < 1.0
      ? `<line x1="${cylX - 18}" y1="${pLineY.toFixed(1)}" x2="${cylX + cylW + 24}" y2="${pLineY.toFixed(1)}" stroke="var(--accent-warm)" stroke-width="2" />
         <text x="${cylX + cylW + 26}" y="${(pLineY + 3).toFixed(1)}" class="inst-micro-warm-bold">P=${Math.round(topP * 100)}%</text>`
      : '';

    // Col 05: Final Re-normalized Softmax Bars (x: 864..1166)
    const maxBarW = 160;
    const col5Markup = sorted.map((it, r) => {
      const y = rowY(r);
      const cut = it.status !== 'top' && it.status !== 'kept';
      const isDrawn = lastDrawn === it.token;
      const bw = cut ? 0 : Math.max(4, it.prob * maxBarW);
      const label = it.status === 'topk' ? 'Top-K 截' : it.status === 'topp' ? 'Top-P 截' : it.status === 'greedy' ? '未选中' : `${(it.prob * 100).toFixed(1)}%`;
      return `<g opacity="${cut ? 0.42 : 1}">
        ${isDrawn ? `<rect x="860" y="${y - 14}" width="308" height="28" rx="3" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.6" />` : ''}
        <text x="870" y="${y + 4}" class="${it.status === 'top' || isDrawn ? 'inst-micro-ok-bold' : 'inst-cand-txt'}" font-size="12">${esc(it.token)}</text>
        <rect x="920" y="${y - 8}" width="${maxBarW}" height="16" rx="2" fill="${cut ? `url(#${uid}-hatch)` : 'var(--surface-subtle)'}" />
        ${!cut ? `<rect x="920" y="${y - 8}" width="${bw.toFixed(1)}" height="16" rx="2" fill="${it.status === 'top' ? 'var(--accent-ok)' : 'var(--accent)'}" opacity="${it.status === 'top' ? 0.95 : 0.72}" />` : ''}
        <text x="1158" y="${y + 4}" text-anchor="end" class="${cut ? 'inst-micro-muted' : it.status === 'top' ? 'inst-micro-ok-bold' : 'inst-cand-pct'}">${isDrawn ? `✓ ${label}` : label}</text>
      </g>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L06', 'DECODING FILTER FUNNEL · PENALTY → TEMPERATURE → TOP-K → TOP-P → SOFTMAX', { dividers: [228, 456, 636, 842], divTop: 68, divBot: 372, rightTag: doSample ? `保留 ${keptCount}/8 · H=${entropy.toFixed(2)} bit` : `GREEDY ARGMAX → 「${sorted[0].token}」` })}
      <text x="36" y="54" class="inst-col-no">01</text><text x="56" y="54" class="inst-col-title">原始 Logit <tspan class="inst-col-sub">zᵢ</tspan></text>
      <text x="246" y="54" class="inst-col-no">02</text><text x="266" y="54" class="inst-col-title">惩罚 &amp; ÷T <tspan class="inst-col-sub">重排</tspan></text>
      <text x="472" y="54" class="inst-col-no">03</text><text x="492" y="54" class="inst-col-title">Top-K 闸门 <tspan class="inst-col-sub">${doSample ? (topK === 0 ? '关' : `K=${topK}`) : '跳过'}</tspan></text>
      <text x="652" y="54" class="inst-col-no">04</text><text x="672" y="54" class="inst-col-title">Top-P 核柱 <tspan class="inst-col-sub">${doSample ? `P=${topP.toFixed(2)}` : '跳过'}</tspan></text>
      <text x="860" y="54" class="inst-col-no">05</text><text x="880" y="54" class="inst-col-title">重归一化概率 <tspan class="inst-col-sub">Σ=100%</tspan></text>
      ${origMarkup}${wires12}${col2Markup}${col3Markup}${kGateLine}
      <rect x="${cylX}" y="${cylT}" width="${cylW}" height="${cylH}" rx="2" fill="none" stroke="var(--rule-strong)" stroke-width="1" />
      <text x="${cylX + cylW / 2}" y="${cylT - 5}" text-anchor="middle" class="inst-micro-muted">0%</text>
      <text x="${cylX + cylW / 2}" y="${cylT + cylH + 12}" text-anchor="middle" class="inst-micro-muted">100%</text>
      ${cylSegs}${pGate}${col5Markup}
      <text x="36" y="394" class="inst-micro-muted">${!doSample ? '上游 #912 修复：do_sample=False 时跳过 ÷T / Top-K / Top-P，仅施加重复惩罚后直接 argmax' : '调高 Repetition Penalty 观察第 01→02 列「首都 / 中国」连线交叉下滑；正 logit 除以 penalty，负 logit 乘以 penalty'}</text>
      <text x="1166" y="394" text-anchor="end" class="inst-micro-ok">Shannon 熵 H = ${entropy.toFixed(2)} bit</text>`;

    root.querySelector('[data-out="temp"]').textContent = temperature.toFixed(2);
    root.querySelector('[data-out="topk"]').textContent = topK === 0 ? '关闭' : String(topK);
    root.querySelector('[data-out="topp"]').textContent = topP.toFixed(2);
    root.querySelector('[data-out="rep"]').textContent = repPenalty.toFixed(2);
    ['temp', 'topk', 'topp'].forEach(k => {
      root.querySelector(`[data-wrap="${k}"]`)?.classList.toggle('is-dim', !doSample);
      const inp = root.querySelector(`[data-sf="${k}"]`);
      if (inp) inp.disabled = !doSample;
    });
    root.querySelectorAll('[data-smode]').forEach(b => b.setAttribute('aria-selected', String((b.dataset.smode === 'sample') === doSample)));
    histEl.innerHTML = history.length
      ? `<span>最近抽样记录（${history.length} 次）：</span>${history.map((t, i) => `<code class="${i === 0 ? 'is-latest' : ''}">${esc(t)}</code>`).join('')}<button type="button" class="lp-link-btn" data-clear-hist>清空</button>`
      : `<span>点击右上角 <strong>🎲 按分布抽样一次</strong>，按当前归一化概率现场做多项式采样验证随机性。</span>`;

    runner.sync();
  }

  function onClick(e) {
    const sm = e.target.closest('[data-smode]');
    if (sm) { doSample = sm.dataset.smode === 'sample'; lastDrawn = null; draw(); return; }
    if (e.target.closest('[data-draw-one]')) {
      const r = Math.random();
      let acc = 0;
      let picked = latestSorted[0];
      for (const it of latestSorted) {
        if (it.prob <= 0) continue;
        acc += it.prob;
        if (r <= acc) { picked = it; break; }
      }
      if (picked) {
        lastDrawn = picked.token;
        history = [`${picked.token}(${Math.round(picked.prob * 100)}%)`, ...history].slice(0, 10);
      }
      draw();
      return;
    }
    if (e.target.closest('[data-clear-hist]')) { history = []; lastDrawn = null; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  }
  function onInput(e) {
    const sf = e.target.dataset.sf;
    if (!sf) return;
    const v = Number(e.target.value);
    if (sf === 'temp') temperature = v;
    else if (sf === 'topk') topK = v;
    else if (sf === 'topp') topP = v;
    else if (sf === 'rep') repPenalty = v;
    draw();
  }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  draw();

  return () => {
    runner.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onInput);
  };
}

// =========================================================================
// LAB 07 · FIG. L07 — Warmup + 余弦退火 + 实时 cos(θ) 相位单位圆
// =========================================================================
function mountLrLab(root) {
  const uid = nextPlateUid('lr');
  const total = 1000;
  let presetId = 'pretrain';
  let warmupRatio = 0.08;
  let curStep = 260;
  let stepFloat = 260;
  let playing = false;
  let playRaf = 0;
  let lastTs = 0;
  let pausedPulse = reduceMotion();

  root.innerHTML = `<div class="inst-shell lp-shell" data-experiment="lr">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="训练阶段默认学习率">
        ${LR_PRESETS.map(p => `<button type="button" role="tab" data-lrp="${p.id}" aria-selected="${p.id === presetId}">${esc(p.label)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">上游 #866 / #960 · 1-BASED</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 400" data-plate-svg role="img" aria-label="MiniMind 学习率 Warmup 与余弦退火及相位圆图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 回放调度</button>
        <button type="button" class="lp-btn is-ghost" data-act="reset">重置</button>
      </div>
      <div class="lp-sliders-pair">
        <label class="inst-temp-ctrl">
          <span>--warmup_ratio</span>
          <input type="range" data-lf="warmup" min="0" max="0.25" step="0.01" value="${warmupRatio}" aria-label="Warmup 比例" />
          <strong data-out="warmup">0.08</strong>
        </label>
        <label class="inst-temp-ctrl">
          <span>current_step</span>
          <input type="range" data-lf="step" min="1" max="${total}" step="1" value="${curStep}" aria-label="当前训练步数" />
          <strong data-out="step">260 / 1000</strong>
        </label>
      </div>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty" data-note></span>
      <span class="inst-foot-links"><a href="#/source/trainer/trainer_utils.py?line=57">trainer_utils.py:57 ↗</a></span>
    </div>
  </div>`;

  const svg = root.querySelector('[data-plate-svg]');
  const playBtn = root.querySelector('[data-act="play"]');
  const stepSlider = root.querySelector('[data-lf="step"]');
  const outWarm = root.querySelector('[data-out="warmup"]');
  const outStep = root.querySelector('[data-out="step"]');
  const noteEl = root.querySelector('[data-note]');
  const pulseBtn = root.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  const stopPlay = () => { playing = false; cancelAnimationFrame(playRaf); playRaf = 0; lastTs = 0; };

  function draw() {
    const W = 1200, H = 400;
    const pr = LR_PRESETS.find(p => p.id === presetId) || LR_PRESETS[0];
    const baseLr = pr.lr;
    const cur = computeMiniMindLr(curStep, total, baseLr, warmupRatio);

    // Chart coords
    const padL = 96, padR = 880, padT = 82, padB = 336;
    const pw = padR - padL, ph = padB - padT;
    const xOf = s => padL + ((s - 1) / (total - 1)) * pw;
    const yOf = v => padT + (1 - v / baseLr) * ph;

    // Sample points cleanly including exact warmup corner
    const stepSamples = new Set([1, total]);
    for (let s = 1; s <= total; s += 5) stepSamples.add(s);
    if (cur.warmup >= 1) stepSamples.add(cur.warmup);
    const ordered = [...stepSamples].sort((a, b) => a - b);
    const curvePts = ordered.map(s => [xOf(s), yOf(computeMiniMindLr(s, total, baseLr, warmupRatio).value)]);
    const pathD = curvePts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const areaD = `${pathD} L ${padR} ${padB} L ${padL} ${padB} Z`;

    // Ghost curve (warmup = 0 reference)
    const ghostPts = ordered.map(s => {
      const r = computeMiniMindLr(s, total, baseLr, 0);
      return `${xOf(s).toFixed(1)},${yOf(r.value).toFixed(1)}`;
    }).join(' ');

    const wx = cur.warmup > 0 ? xOf(cur.warmup) : padL;
    const cx = xOf(curStep), cy = yOf(cur.value);
    const floorY = yOf(baseLr * 0.1);
    const pctPeak = (cur.value / baseLr) * 100;

    // Floating tip positioning
    const tipW = 152, tipH = 38;
    const tipX = cx + 14 + tipW <= padR ? cx + 14 : Math.max(padL + 4, cx - 14 - tipW);
    const tipY = cy < padT + 66 ? cy + 12 : cy - tipH - 12;

    // Right Unit Circle cos(θ) Dial (cx=1048, cy=160, r=58)
    const dcx = 1048, dcy = 160, dr = 56;
    const ang = cur.theta; // 0 .. PI
    const nx = dcx + Math.cos(ang) * dr;
    const ny = dcy - Math.sin(ang) * dr; // top semicircle
    const largeArc = 0;
    const arcD = ang > 0.02 ? `M ${dcx + dr} ${dcy} A ${dr} ${dr} 0 ${largeArc} 0 ${nx.toFixed(1)} ${ny.toFixed(1)}` : '';
    const projY = dcy + 30;
    const cosVal = Math.cos(ang);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L07', 'WARMUP & COSINE ANNEALING · get_lr(step, total, lr)', { dividers: [908], divTop: 68, divBot: 368, rightTag: `${pr.label} · ${pctPeak.toFixed(1)}% 峰值` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">学习率调度曲线 <tspan class="inst-col-sub">(可点击/拖动曲线直接定位步数)</tspan></text>
      <text x="926" y="54" class="inst-col-no">02</text><text x="946" y="54" class="inst-col-title">余弦相位圆 <tspan class="inst-col-sub">cos(θ) ∈ [+1, −1]</tspan></text>
      ${cur.warmup > 0 ? `<rect x="${padL}" y="${padT}" width="${Math.max(2, wx - padL).toFixed(1)}" height="${ph}" fill="url(#${uid}-hatch-warm)" opacity="0.65" />` : ''}
      ${[1.0, 0.75, 0.5, 0.25, 0.1, 0].map(f => {
        const yy = yOf(baseLr * f).toFixed(1);
        const isFloor = f === 0.1;
        return `<line x1="${padL}" y1="${yy}" x2="${padR}" y2="${yy}" stroke="${isFloor ? 'var(--accent-warm-border)' : f === 0 ? 'var(--rule-strong)' : 'var(--rule)'}" stroke-dasharray="${f === 0 ? 'none' : isFloor ? '5 3' : '2 4'}" />
          <text x="${padL - 8}" y="${(Number(yy) + 3.5).toFixed(1)}" text-anchor="end" class="${isFloor ? 'inst-micro-warm' : 'inst-micro-muted'}">${f === 0 ? '0' : `${f.toFixed(f === 0.1 || f === 1 || f === 0.5 ? 1 : 2)}×`}</text>`;
      }).join('')}
      <text x="${padR - 4}" y="${(floorY + 13).toFixed(1)}" text-anchor="end" class="inst-micro-warm">10% 尾速下界（0.1 × lr）</text>
      ${cur.warmup > 0 ? `<polyline points="${ghostPts}" fill="none" stroke="var(--muted-soft)" stroke-width="1.1" stroke-dasharray="2 4" opacity="0.45" />` : ''}
      <path d="${areaD}" fill="url(#${uid}-area-accent)" />
      <path d="${pathD}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linejoin="round" data-pulse="accent" data-p-count="2" data-p-speed="0.22" data-p-r="3.0" />
      ${cur.warmup > 0 ? `<line x1="${wx.toFixed(1)}" y1="${padT}" x2="${wx.toFixed(1)}" y2="${padB}" stroke="var(--accent-warm)" stroke-width="1.2" stroke-dasharray="3 3" />
        <circle cx="${wx.toFixed(1)}" cy="${padT}" r="3.6" fill="var(--accent-warm)" />
        <text x="${clamp(wx, padL + 26, padR - 60).toFixed(1)}" y="${padT - 8}" text-anchor="middle" class="inst-micro-warm-bold">warmup=${cur.warmup} (1.0×)</text>` : ''}
      <line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padB}" stroke="${cur.phase === 'warmup' ? 'var(--accent-warm)' : 'var(--accent-ok)'}" stroke-width="1.2" stroke-dasharray="3 3" />
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${cur.phase === 'warmup' ? 'var(--accent-warm)' : 'var(--accent-ok)'}" opacity="0.2" />
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="${cur.phase === 'warmup' ? 'var(--accent-warm)' : 'var(--accent-ok)'}" stroke="var(--bg)" stroke-width="1.6" />
      <g transform="translate(${tipX.toFixed(1)}, ${tipY.toFixed(1)})">
        <rect width="${tipW}" height="${tipH}" rx="3" class="inst-pill-bg" />
        <text x="9" y="15" class="inst-micro-muted">STEP ${curStep} · ${cur.phase === 'warmup' ? 'WARMUP' : 'COSINE'}</text>
        <text x="9" y="30" class="${cur.phase === 'warmup' ? 'inst-micro-warm-bold' : 'inst-micro-ok-bold'}">lr = ${fmtLr(cur.value)} (${pctPeak.toFixed(1)}%)</text>
      </g>
      ${[1, 250, 500, 750, 1000].map(s => `<text x="${xOf(s).toFixed(1)}" y="${padB + 16}" text-anchor="${s === 1 ? 'start' : s === 1000 ? 'end' : 'middle'}" class="inst-micro-muted">step ${s}</text>`).join('')}
      <rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="transparent" class="lp-scrub-hit" data-lr-hit />
      <path d="M ${dcx - dr} ${dcy} A ${dr} ${dr} 0 0 1 ${dcx + dr} ${dcy}" fill="var(--surface-subtle)" stroke="var(--rule-strong)" stroke-width="1.1" />
      <line x1="${dcx - dr - 8}" y1="${dcy}" x2="${dcx + dr + 8}" y2="${dcy}" stroke="var(--rule-strong)" stroke-width="0.9" />
      <line x1="${dcx}" y1="${dcy - dr - 8}" x2="${dcx}" y2="${dcy + 6}" stroke="var(--rule)" stroke-dasharray="2 3" />
      ${crosshair(dcx, dcy, 3.5)}
      ${arcD ? `<path d="${arcD}" fill="none" stroke="var(--accent-ok)" stroke-width="2.8" stroke-linecap="round" />` : ''}
      <line x1="${dcx}" y1="${dcy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${cur.phase === 'warmup' ? 'var(--accent-warm)' : 'var(--accent-ok)'}" stroke-width="2" />
      <line x1="${nx.toFixed(1)}" y1="${ny.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${projY}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="2 2" />
      <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="4.5" fill="${cur.phase === 'warmup' ? 'var(--accent-warm)' : 'var(--accent-ok)'}" stroke="var(--bg)" stroke-width="1.3" />
      <line x1="${dcx - dr}" y1="${projY}" x2="${dcx + dr}" y2="${projY}" stroke="var(--rule-strong)" stroke-width="2" />
      <circle cx="${nx.toFixed(1)}" cy="${projY}" r="3.8" fill="var(--accent)" />
      <text x="${dcx - dr}" y="${projY + 14}" text-anchor="middle" class="inst-micro-muted">0.1×</text>
      <text x="${dcx + dr}" y="${projY + 14}" text-anchor="middle" class="inst-micro-muted">1.0×</text>
      <text x="${dcx}" y="${dcy - dr - 12}" text-anchor="middle" class="inst-micro-muted">θ = ${(ang * 180 / Math.PI).toFixed(0)}° · cos=${cosVal.toFixed(2)}</text>
      <rect x="936" y="226" width="224" height="44" rx="3" class="inst-tok-box" />
      <text x="1048" y="247" text-anchor="middle" class="inst-kpi-ok" font-size="16">${fmtLr(cur.value)}</text>
      <text x="1048" y="262" text-anchor="middle" class="inst-micro-muted">当前 lr（峰值 ${pctPeak.toFixed(1)}%）</text>
      <rect x="936" y="278" width="108" height="46" rx="3" class="inst-tok-box" />
      <text x="990" y="300" text-anchor="middle" class="${cur.phase === 'warmup' ? 'inst-micro-warm-bold' : 'inst-micro-ok-bold'}" font-size="12">${cur.phase === 'warmup' ? '线性预热' : '余弦退火'}</text>
      <text x="990" y="315" text-anchor="middle" class="inst-micro-muted">当前阶段</text>
      <rect x="1052" y="278" width="108" height="46" rx="3" class="inst-tok-box" />
      <text x="1106" y="300" text-anchor="middle" class="inst-micro-accent" font-size="12">${cur.warmup} 步</text>
      <text x="1106" y="315" text-anchor="middle" class="inst-micro-muted">ratio ${(warmupRatio * 100).toFixed(0)}%</text>
      <text x="1048" y="346" text-anchor="middle" class="inst-micro-muted">0.1 + 0.45·(1 + cos θ)</text>
      <text x="34" y="378" class="inst-micro-muted">虚线参考 = warmup_ratio=0 的纯余弦退火 · #960 修正为 1-based 使第 warmup 步精确抵达 1.0×lr</text>`;

    outWarm.textContent = `${warmupRatio.toFixed(2)} (${Math.round(warmupRatio * 100)}%)`;
    outStep.textContent = `${curStep} / ${total}`;
    stepSlider.value = String(curStep);
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 回放调度';
    noteEl.textContent = cur.warmup === 0
      ? 'warmup_ratio = 0.0：从峰值 lr 直接余弦衰减到 0.1 × lr，末尾保留 10% 学习率防停滞。'
      : cur.phase === 'warmup'
        ? `线性预热（1 ≤ step ≤ ${cur.warmup}）：lr × step / warmup，防止训练初期随机梯度震荡。`
        : `余弦退火（step > ${cur.warmup}）：随相位角 θ 从 0° 转到 180°，cos θ 投影平滑降向 0.1 × lr。`;
    root.querySelectorAll('[data-lrp]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.lrp === presetId)));
    runner.sync();
  }

  function stepFromPointer(e) {
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const vx = ((e.clientX - rect.left) / rect.width) * 1200;
    const ratio = clamp((vx - 96) / (880 - 96), 0, 1);
    curStep = clamp(Math.round(1 + ratio * (total - 1)), 1, total);
    stepFloat = curStep;
    draw();
  }

  let dragging = false;
  function onPointerDown(e) {
    if (!e.target.closest('[data-lr-hit]')) return;
    stopPlay();
    dragging = true;
    stepFromPointer(e);
  }
  function onPointerMove(e) { if (dragging) stepFromPointer(e); }
  function onPointerUp() { dragging = false; }

  function tickPlay(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    stepFloat += dt * 165;
    if (stepFloat >= total) { stepFloat = total; curStep = total; stopPlay(); draw(); return; }
    const next = Math.round(stepFloat);
    if (next !== curStep) { curStep = next; draw(); }
    playRaf = requestAnimationFrame(tickPlay);
  }

  function onClick(e) {
    const pb = e.target.closest('[data-lrp]');
    if (pb) { presetId = pb.dataset.lrp; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'play') {
      if (playing) { stopPlay(); draw(); }
      else { if (curStep >= total) curStep = 1; stepFloat = curStep; playing = true; lastTs = 0; playRaf = requestAnimationFrame(tickPlay); }
    } else if (act === 'reset') {
      stopPlay(); curStep = 1; stepFloat = 1; draw();
    }
  }
  function onInput(e) {
    const lf = e.target.dataset.lf;
    if (lf === 'warmup') { warmupRatio = Number(e.target.value); draw(); }
    else if (lf === 'step') { stopPlay(); curStep = Number(e.target.value); stepFloat = curStep; draw(); }
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  svg.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onInput);
    svg.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// 统一入口路由
// =========================================================================
export function mountLab(root, id) {
  if (!root) return () => {};
  if (id === 'tokens') return mountTokensLab(root);
  if (id === 'training') return mountTrainingLab(root);
  if (id === 'attention') return mountAttentionLab(root);
  if (id === 'labels') return mountLabelsLab(root);
  if (id === 'cache') return mountCacheLab(root);
  if (id === 'sampling') return mountSamplingLab(root);
  if (id === 'lr') return mountLrLab(root);
  if (id === 'dpo') return mountDpoLab(root);
  if (id === 'rl-algo') return mountRlAlgoLab(root);
  if (id === 'qwen4') return mountQwen4Lab(root);
  if (id === 'frontier') return mountFrontierLab(root);
  if (id === 'transformer') return mountTransformerLab(root);
  if (id === 'qkv') return mountQkvLab(root);
  if (id === 'mha-gqa') return mountMhaGqaLab(root);
  if (id === 'chat-template') return mountChatTemplateLab(root);
  if (id === 'lora') return mountLoraLab(root);
  if (id === 'paged-attn') return mountPagedAttnLab(root);
  if (id === 'vram-budget') return mountVramBudgetLab(root);
  if (id === 'flash-attn') return mountFlashAttnLab(root);
  if (id === 'parallel-3d') return mountParallel3dLab(root);
  if (id === 'scaling-law') return mountScalingLawLab(root);
  if (id === 'spec-decode') return mountSpecDecodeLab(root);
  if (id === 'colab-run') {
    let alive = true, stopInner = () => {};
    root.innerHTML = '<div id="training-stage-root"><p class="v6-loading">正在读取训练报告…</p></div>';
    mountTrainingView(root, () => alive).then(fn => { if (alive) stopInner = fn; else fn(); });
    return () => { alive = false; stopInner(); };
  }
  return mountTokensLab(root);
}
