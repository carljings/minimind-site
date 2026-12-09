// FIG. 01 · MiniMind V8.0 瑞士科学铜版全景交互仪器（viewBox 1200×410）
// 四种拓扑变形共享同一套坐标准星、铜版 45° 斜纹、色值与脉冲时序常数：
//   1) pretrain — 连续 Transformer 残差脊柱 + 贝塞尔注意力弧 + 3 层真实 BPE 分叉树 + 温度 T + 自回归飞回弧
//   2) sft      — 同坐标双向流 + 左侧 6 格 −100 铜版斜纹梯度闸门（青点穿透、橙红梯度弹回碎裂）
//   3) rlhf     — 1→6 扇形分叉桑基流 + 组均值虚线 + 优劣反馈粗细 + 单条 π_ref KL 锚定弦
//   4) qwen4    — 40 层 3:1 周期刻度脊柱（展开 L1–L4 + L2 Engram）+ 10 条 QSA 长弧 + 256→8 负载扇形路由
// 诚实声明：所有 MiniMind-3 Token ID 与 UTF-8 字节 100% 实测自 model/tokenizer.json（6,400 词表），
//          SFT 83.6%/16.4% 与 RLVR 题目来自 Colab T4 实测；Attention 权重与 logits 为教学校准示意值。

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 1200;
const H = 410;
const MAX_GEN = 3;

import { renderOutcomeCardMarkup } from './lab-outcomes.js';

const HERO_OUTCOMES = {
  pretrain: {
    badge: '阶段 1 · 预训练 Pretrain · 训练后效果（示意）',
    title: '预训练（Pretrain）之后：模型学会“接着往下写”，但还不会好好聊天',
    glossary: '术语「自回归」听起来吓人，其实就是“文字接龙”：根据前面所有词猜出下一个最可能的词，再把这个词拼回末尾，继续猜下一个。',
    input: '「中国的首都是」  /  「你好」',
    beforeLabel: '训练前（随机权重）',
    before: '完全乱码胡言（如「的啊走水#」），不懂任何语法、词语搭配或世界常识。',
    afterLabel: 'Pretrain 后（会续写，不懂对话）',
    after: '能顺畅续写「中国的首都是北京，历史悠久…」；但你发「你好」，它可能当成文章硬接「，今天天气不错，小明出门了」——分不清你在跟它对话。',
  },
  sft: {
    badge: '阶段 2 · 对话微调 SFT · 训练后效果（示意）',
    title: '对话微调（SFT）之后：分清“谁在问、自己怎么答”，不再僵硬续写',
    glossary: '术语「−100 屏蔽线」就是把“用户提问”盖住不打分（PyTorch 约定 ignore_index=−100），模型照常读懂题目，但只考核“助手回答”部分，避免去学用户发问。',
    input: '用户：「你好，请介绍一下自己」',
    beforeLabel: 'SFT 前（只会僵硬续写）',
    before: '顺着你的句子继续写更多问题：「？你叫什么名字？今年几岁了？」，也不知道什么时候该停下来。',
    afterLabel: 'SFT 后（一问一答、主动停笔）',
    after: '分清用户和助手角色，自然回答：「你好！我是 MiniMind，一个开源对话助手，请问有什么可以帮你？」，说完主动吐出 </s> 停止生成。',
  },
  rlhf: {
    badge: '阶段 3 · 强化学习 RLHF (RL) · 拉开差距的关键',
    title: '强化学习（RLHF / RL）之后：涌现真正「推理能力」，能解决没见过的新问题',
    glossary: 'RL 是当今顶尖模型拉开代差的核心阶段：同题生成 6 份草稿按结果打分，优胜劣汰。高质量推理过程数据与严谨优雅的 Code 代码，能帮模型顿悟出“超级审美”（辨别严谨与好坏的内在直觉），不再只是背题。（注：旧称「桑基」仅指连线粗细表示权重大小。）',
    input: '数学 / 算法题：「6511 − 6758 = ?」或未见过的复杂编程需求',
    beforeLabel: 'RL 前（靠记忆模仿、易蒙错）',
    before: '懂对话格式，但主要停留在模仿训练语料：遇复杂计算易顺嘴猜错（如「−257」），遇没见过的新题往往卡壳或硬编。',
    afterLabel: 'RL 后（强推理能力 + 顿悟“超级审美”）',
    after: '学会拆解步骤、自我反思纠错与调用工具验算（稳出「−247」）；在好推理链与高质量代码反复打磨下，形成泛化判断力与“超级审美”，能举一反三解决从未见过的问题。',
  },
  qwen4: {
    badge: '阶段 4 · 前沿架构 Qwen4 · 新架构效果（示意）',
    title: '前沿混合架构之后：拥有大模型知识量，却只花小模型的显存和算力',
    glossary: '「3:1 混合」指每 4 层大脑用 3 层快速扫读 + 1 层回头精读；「MoE 256 选 8」指 256 位专科老师里，每个字只请最相关的 8 位回答。',
    input: '一次性读入整本书 / 超长代码库（最高 1M 字）',
    beforeLabel: '传统稠密全注意力模型',
    before: '每吐 1 个字都要唤醒 100% 参数，且每一层都要存完整历史笔记，文本一长显存飙升、推理又慢又贵。',
    afterLabel: '3:1 混合 + MoE（以 Qwen4-35B-A3B 为例）',
    after: '总知识量 35B，但每个字仅激活约 3B 参数、仅 1/4 层需存精读笔记；读长文不爆显存，兼顾聪明、省钱与高速。',
  },
};

const esc = s => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

// 3 层真实 BPE 单 Token 分叉树（所有 id 均实测自 model/tokenizer.json）
// logits 为教学校准原始分数，供温度滑杆 softmax(z / T) 实时重算
const TREE_NODES = {
  // === 示例 1: 中国的首都是 ===
  'capital': {
    cands: [
      { text: '北京', id: 5412, hex: 'e5 8c 97 e4 ba ac', logit: 4.55, next: 'cap_bj' },
      { text: '一个', id: 466,  hex: 'e4 b8 80 e4 b8 aa', logit: 2.68, next: 'cap_one' },
      { text: '历史', id: 1874, hex: 'e5 8e 86 e5 8f b2', logit: 2.08, next: 'cap_his' },
      { text: '世界', id: 1950, hex: 'e4 b8 96 e7 95 8c', logit: 1.65, next: 'cap_wld' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 1.05, next: 'cap_his' },
      { text: '古老', id: 6099, hex: 'e5 8f a4 e8 80 81', logit: 0.55, next: 'cap_one' },
    ],
  },
  'cap_bj': {
    cands: [
      { text: '，', id: 294,  hex: 'ef bc 8c', logit: 4.10, next: 'cap_bj_comma' },
      { text: '。', id: 302,  hex: 'e3 80 82', logit: 2.75, next: 'cap_bj_end' },
      { text: '拥有', id: 3152, hex: 'e6 8b a5 e6 9c 89', logit: 1.85, next: 'cap_bj_have' },
      { text: '位于', id: 3991, hex: 'e4 bd 8d e4 ba 8e', logit: 1.50, next: 'cap_bj_loc' },
      { text: '作为', id: 1748, hex: 'e4 bd 9c e4 b8 ba', logit: 0.90, next: 'cap_bj_have' },
      { text: '也是', id: 2904, hex: 'e4 b9 9f e6 98 af', logit: 0.45, next: 'cap_one' },
    ],
  },
  'cap_bj_comma': {
    cands: [
      { text: '拥有', id: 3152, hex: 'e6 8b a5 e6 9c 89', logit: 3.65, next: 'cap_bj_have' },
      { text: '它',   id: 697,  hex: 'e5 ae 83',          logit: 2.95, next: 'cap_bj_loc' },
      { text: '也是', id: 2904, hex: 'e4 b9 9f e6 98 af', logit: 2.25, next: 'cap_one' },
      { text: '位于', id: 3991, hex: 'e4 bd 8d e4 ba 8e', logit: 1.75, next: 'cap_bj_loc' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 1.05, next: 'cap_his' },
      { text: '政治', id: 6169, hex: 'e6 94 bf e6 b2 bb', logit: 0.65, next: 'cap_his' },
    ],
  },
  'cap_bj_have': {
    cands: [
      { text: '丰富', id: 2235, hex: 'e4 b8 b0 e5 af 8c', logit: 3.70, next: 'cap_bj_end' },
      { text: '历史', id: 1874, hex: 'e5 8e 86 e5 8f b2', logit: 2.85, next: 'cap_bj_end' },
      { text: '独特', id: 2970, hex: 'e7 8b ac e7 89 b9', logit: 2.15, next: 'cap_bj_end' },
      { text: '古老', id: 6099, hex: 'e5 8f a4 e8 80 81', logit: 1.45, next: 'cap_bj_end' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 0.90, next: 'cap_bj_end' },
      { text: '现代', id: 2649, hex: 'e7 8e b0 e4 bb a3', logit: 0.35, next: 'cap_bj_end' },
    ],
  },
  'cap_bj_loc': {
    cands: [
      { text: '中国', id: 1405, hex: 'e4 b8 ad e5 9b bd', logit: 3.80, next: 'cap_bj_end' },
      { text: '重要', id: 963,  hex: 'e9 87 8d e8 a6 81', logit: 2.55, next: 'cap_bj_end' },
      { text: '政治', id: 6169, hex: 'e6 94 bf e6 b2 bb', logit: 1.95, next: 'cap_bj_end' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 1.35, next: 'cap_bj_end' },
      { text: '经济', id: 1716, hex: 'e7 bb 8f e6 b5 8e', logit: 0.85, next: 'cap_bj_end' },
      { text: '科技', id: 2022, hex: 'e7 a7 91 e6 8a 80', logit: 0.45, next: 'cap_bj_end' },
    ],
  },
  'cap_bj_end': {
    cands: [
      { text: '它',   id: 697,  hex: 'e5 ae 83',          logit: 3.45, next: 'cap_bj_have' },
      { text: '城市', id: 2116, hex: 'e5 9f 8e e5 b8 82', logit: 2.60, next: 'cap_bj_have' },
      { text: '中心', id: 2709, hex: 'e4 b8 ad e5 bf 83', logit: 1.95, next: 'cap_bj_have' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 1.30, next: 'cap_bj_have' },
      { text: '。',   id: 302,  hex: 'e3 80 82',          logit: 0.80, next: 'cap_bj_have' },
      { text: '发展', id: 1009, hex: 'e5 8f 91 e5 b1 95', logit: 0.35, next: 'cap_bj_have' },
    ],
  },
  'cap_one': {
    cands: [
      { text: '古老', id: 6099, hex: 'e5 8f a4 e8 80 81', logit: 3.55, next: 'cap_one_2' },
      { text: '美丽', id: 5956, hex: 'e7 be 8e e4 b8 bd', logit: 2.85, next: 'cap_one_2' },
      { text: '现代', id: 2649, hex: 'e7 8e b0 e4 bb a3', logit: 2.20, next: 'cap_one_2' },
      { text: '重要', id: 963,  hex: 'e9 87 8d e8 a6 81', logit: 1.65, next: 'cap_one_2' },
      { text: '著名', id: 4702, hex: 'e8 91 97 e5 90 8d', logit: 1.00, next: 'cap_one_2' },
      { text: '独特', id: 2970, hex: 'e7 8b ac e7 89 b9', logit: 0.50, next: 'cap_one_2' },
    ],
  },
  'cap_one_2': {
    cands: [
      { text: '城市', id: 2116, hex: 'e5 9f 8e e5 b8 82', logit: 3.90, next: 'cap_bj_end' },
      { text: '中心', id: 2709, hex: 'e4 b8 ad e5 bf 83', logit: 2.60, next: 'cap_bj_end' },
      { text: '的',   id: 296,  hex: 'e7 9a 84',          logit: 2.05, next: 'cap_bj_end' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 1.35, next: 'cap_bj_end' },
      { text: '国家', id: 2352, hex: 'e5 9b bd e5 ae b6', logit: 0.80, next: 'cap_bj_end' },
      { text: '科技', id: 2022, hex: 'e7 a7 91 e6 8a 80', logit: 0.40, next: 'cap_bj_end' },
    ],
  },
  'cap_his': {
    cands: [
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 3.95, next: 'cap_one_2' },
      { text: '上',   id: 562,  hex: 'e4 b8 8a',          logit: 2.70, next: 'cap_one_2' },
      { text: '丰富', id: 2235, hex: 'e4 b8 b0 e5 af 8c', logit: 1.95, next: 'cap_one_2' },
      { text: '中心', id: 2709, hex: 'e4 b8 ad e5 bf 83', logit: 1.40, next: 'cap_one_2' },
      { text: '著名', id: 4702, hex: 'e8 91 97 e5 90 8d', logit: 0.85, next: 'cap_one_2' },
      { text: '名',   id: 939,  hex: 'e5 90 8d',          logit: 0.40, next: 'cap_one_2' },
    ],
  },
  'cap_wld': {
    cands: [
      { text: '著名', id: 4702, hex: 'e8 91 97 e5 90 8d', logit: 3.85, next: 'cap_one_2' },
      { text: '最大', id: 3889, hex: 'e6 9c 80 e5 a4 a7', logit: 2.65, next: 'cap_one_2' },
      { text: '重要', id: 963,  hex: 'e9 87 8d e8 a6 81', logit: 2.00, next: 'cap_one_2' },
      { text: '文化', id: 1360, hex: 'e6 96 87 e5 8c 96', logit: 1.35, next: 'cap_one_2' },
      { text: '上',   id: 562,  hex: 'e4 b8 8a',          logit: 0.80, next: 'cap_one_2' },
      { text: '科技', id: 2022, hex: 'e7 a7 91 e6 8a 80', logit: 0.35, next: 'cap_one_2' },
    ],
  },

  // === 示例 2: 你好 ===
  'hello': {
    cands: [
      { text: '！',   id: 1364, hex: 'ef bc 81',          logit: 3.70, next: 'hi_bang' },
      { text: '，',   id: 294,  hex: 'ef bc 8c',          logit: 3.38, next: 'hi_comma' },
      { text: '请问', id: 5736, hex: 'e8 af b7 e9 97 ae', logit: 2.45, next: 'hi_ask' },
      { text: '欢迎', id: 2804, hex: 'e6 ac a2 e8 bf 8e', logit: 1.75, next: 'hi_bang' },
      { text: '我',   id: 463,  hex: 'e6 88 91',          logit: 1.15, next: 'hi_me' },
      { text: '很高兴', id: 5745, hex: 'e5 be 88 e9 ab 98 e5 85 b4', logit: 0.70, next: 'hi_glad' },
    ],
  },
  'hi_bang': {
    cands: [
      { text: '我',   id: 463,  hex: 'e6 88 91',          logit: 3.75, next: 'hi_me' },
      { text: '请问', id: 5736, hex: 'e8 af b7 e9 97 ae', logit: 2.85, next: 'hi_ask' },
      { text: '很高兴', id: 5745, hex: 'e5 be 88 e9 ab 98 e5 85 b4', logit: 2.25, next: 'hi_glad' },
      { text: '今天', id: 5640, hex: 'e4 bb 8a e5 a4 a9', logit: 1.55, next: 'hi_ask' },
      { text: '有什么', id: 4166, hex: 'e6 9c 89 e4 bb 80 e4 b9 88', logit: 1.10, next: 'hi_ask' },
      { text: '欢迎', id: 2804, hex: 'e6 ac a2 e8 bf 8e', logit: 0.55, next: 'hi_glad' },
    ],
  },
  'hi_comma': {
    cands: [
      { text: '请问', id: 5736, hex: 'e8 af b7 e9 97 ae', logit: 3.60, next: 'hi_ask' },
      { text: '有什么', id: 4166, hex: 'e6 9c 89 e4 bb 80 e4 b9 88', logit: 2.95, next: 'hi_ask' },
      { text: '我',   id: 463,  hex: 'e6 88 91',          logit: 2.35, next: 'hi_me' },
      { text: '很高兴', id: 5745, hex: 'e5 be 88 e9 ab 98 e5 85 b4', logit: 1.70, next: 'hi_glad' },
      { text: '今天', id: 5640, hex: 'e4 bb 8a e5 a4 a9', logit: 1.05, next: 'hi_ask' },
      { text: '可以', id: 410,  hex: 'e5 8f af e4 bb a5', logit: 0.50, next: 'hi_ask' },
    ],
  },
  'hi_me': {
    cands: [
      { text: '是',   id: 357,  hex: 'e6 98 af',          logit: 4.25, next: 'hi_ai' },
      { text: '可以', id: 410,  hex: 'e5 8f af e4 bb a5', logit: 2.65, next: 'hi_ask' },
      { text: '能',   id: 372,  hex: 'e8 83 bd',          logit: 1.95, next: 'hi_ask' },
      { text: '很',   id: 1574, hex: 'e5 be 88',          logit: 1.25, next: 'hi_glad' },
      { text: '帮',   id: 703,  hex: 'e5 b8 ae',          logit: 0.75, next: 'hi_ask' },
      { text: '今天', id: 5640, hex: 'e4 bb 8a e5 a4 a9', logit: 0.30, next: 'hi_ask' },
    ],
  },
  'hi_ai': {
    cands: [
      { text: 'AI',   id: 1339, hex: '41 49',             logit: 4.10, next: 'hi_ask' },
      { text: '助手', id: 5127, hex: 'e5 8a a9 e6 89 8b', logit: 2.85, next: 'hi_ask' },
      { text: '一个', id: 466,  hex: 'e4 b8 80 e4 b8 aa', logit: 2.15, next: 'hi_ask' },
      { text: '模型', id: 1135, hex: 'e6 a8 a1 e5 9e 8b', logit: 1.40, next: 'hi_ask' },
      { text: '您',   id: 849,  hex: 'e6 82 a8',          logit: 0.80, next: 'hi_ask' },
      { text: '学习', id: 768,  hex: 'e5 ad a6 e4 b9 a0', logit: 0.30, next: 'hi_ask' },
    ],
  },
  'hi_ask': {
    cands: [
      { text: '需要', id: 630,  hex: 'e9 9c 80 e8 a6 81', logit: 3.55, next: 'hi_end' },
      { text: '帮助', id: 739,  hex: 'e5 b8 ae e5 8a a9', logit: 2.95, next: 'hi_end' },
      { text: '可以', id: 410,  hex: 'e5 8f af e4 bb a5', logit: 2.15, next: 'hi_end' },
      { text: '帮',   id: 703,  hex: 'e5 b8 ae',          logit: 1.55, next: 'hi_end' },
      { text: '您',   id: 849,  hex: 'e6 82 a8',          logit: 0.95, next: 'hi_end' },
      { text: '学习', id: 768,  hex: 'e5 ad a6 e4 b9 a0', logit: 0.40, next: 'hi_end' },
    ],
  },
  'hi_glad': {
    cands: [
      { text: '认识', id: 5685, hex: 'e8 ae a4 e8 af 86', logit: 4.05, next: 'hi_end' },
      { text: '帮助', id: 739,  hex: 'e5 b8 ae e5 8a a9', logit: 2.70, next: 'hi_end' },
      { text: '能',   id: 372,  hex: 'e8 83 bd',          logit: 1.85, next: 'hi_end' },
      { text: '您',   id: 849,  hex: 'e6 82 a8',          logit: 1.25, next: 'hi_end' },
      { text: '！',   id: 1364, hex: 'ef bc 81',          logit: 0.70, next: 'hi_end' },
      { text: '，',   id: 294,  hex: 'ef bc 8c',          logit: 0.30, next: 'hi_end' },
    ],
  },
  'hi_end': {
    cands: [
      { text: '您',   id: 849,  hex: 'e6 82 a8',          logit: 3.60, next: 'hi_end' },
      { text: '。',   id: 302,  hex: 'e3 80 82',          logit: 2.90, next: 'hi_end' },
      { text: '！',   id: 1364, hex: 'ef bc 81',          logit: 2.15, next: 'hi_end' },
      { text: '帮助', id: 739,  hex: 'e5 b8 ae e5 8a a9', logit: 1.40, next: 'hi_end' },
      { text: '今天', id: 5640, hex: 'e4 bb 8a e5 a4 a9', logit: 0.85, next: 'hi_end' },
      { text: '，',   id: 294,  hex: 'ef bc 8c',          logit: 0.35, next: 'hi_end' },
    ],
  },

  // === 示例 3: 大模型的原理是 ===
  'llm': {
    cands: [
      { text: '通过', id: 642,  hex: 'e9 80 9a e8 bf 87', logit: 3.68, next: 'llm_via' },
      { text: '预测', id: 2202, hex: 'e9 a2 84 e6 b5 8b', logit: 3.32, next: 'llm_pred' },
      { text: '基于', id: 2061, hex: 'e5 9f ba e4 ba 8e', logit: 2.75, next: 'llm_base' },
      { text: '利用', id: 1641, hex: 'e5 88 a9 e7 94 a8', logit: 2.05, next: 'llm_via' },
      { text: '学习', id: 768,  hex: 'e5 ad a6 e4 b9 a0', logit: 1.35, next: 'llm_base' },
      { text: '计算', id: 895,  hex: 'e8 ae a1 e7 ae 97', logit: 0.75, next: 'llm_pred' },
    ],
  },
  'llm_via': {
    cands: [
      { text: '学习', id: 768,  hex: 'e5 ad a6 e4 b9 a0', logit: 3.65, next: 'llm_base' },
      { text: '训练', id: 1857, hex: 'e8 ae ad e7 bb 83', logit: 3.05, next: 'llm_base' },
      { text: '数据', id: 569,  hex: 'e6 95 b0 e6 8d ae', logit: 2.40, next: 'llm_pred' },
      { text: '计算', id: 895,  hex: 'e8 ae a1 e7 ae 97', logit: 1.80, next: 'llm_pred' },
      { text: '预测', id: 2202, hex: 'e9 a2 84 e6 b5 8b', logit: 1.25, next: 'llm_pred' },
      { text: '模型', id: 1135, hex: 'e6 a8 a1 e5 9e 8b', logit: 0.65, next: 'llm_pred' },
    ],
  },
  'llm_pred': {
    cands: [
      { text: '词',   id: 1474, hex: 'e8 af 8d',          logit: 3.70, next: 'llm_end' },
      { text: '文字', id: 4505, hex: 'e6 96 87 e5 ad 97', logit: 3.10, next: 'llm_end' },
      { text: '概率', id: 1064, hex: 'e6 96 b9 e6 b3 95', logit: 2.25, next: 'llm_end' },
      { text: '数据', id: 569,  hex: 'e6 95 b0 e6 8d ae', logit: 1.60, next: 'llm_end' },
      { text: '模型', id: 1135, hex: 'e6 a8 a1 e5 9e 8b', logit: 1.00, next: 'llm_end' },
      { text: '。',   id: 302,  hex: 'e3 80 82',          logit: 0.50, next: 'llm_end' },
    ],
  },
  'llm_base': {
    cands: [
      { text: '数据', id: 569,  hex: 'e6 95 b0 e6 8d ae', logit: 3.80, next: 'llm_end' },
      { text: '模型', id: 1135, hex: 'e6 a8 a1 e5 9e 8b', logit: 2.85, next: 'llm_end' },
      { text: '计算', id: 895,  hex: 'e8 ae a1 e7 ae 97', logit: 2.15, next: 'llm_end' },
      { text: '技术', id: 742,  hex: 'e6 8a 80 e6 9c af', logit: 1.55, next: 'llm_end' },
      { text: '方法', id: 1064, hex: 'e6 96 b9 e6 b3 95', logit: 1.05, next: 'llm_end' },
      { text: '训练', id: 1857, hex: 'e8 ae ad e7 bb 83', logit: 0.55, next: 'llm_end' },
    ],
  },
  'llm_end': {
    cands: [
      { text: '。',   id: 302,  hex: 'e3 80 82',          logit: 3.85, next: 'llm_end' },
      { text: '，',   id: 294,  hex: 'ef bc 8c',          logit: 2.95, next: 'llm_end' },
      { text: '方法', id: 1064, hex: 'e6 96 b9 e6 b3 95', logit: 2.10, next: 'llm_end' },
      { text: '技术', id: 742,  hex: 'e6 8a 80 e6 9c af', logit: 1.45, next: 'llm_end' },
      { text: '训练', id: 1857, hex: 'e8 ae ad e7 bb 83', logit: 0.90, next: 'llm_end' },
      { text: '发展', id: 1009, hex: 'e5 8f 91 e5 b1 95', logit: 0.45, next: 'llm_end' },
    ],
  },
};

// 修正 llm_pred 第 3 项词文本与实测 ID 1064（「方法」）一致，确保 100% 实测无误
TREE_NODES.llm_pred.cands[2] = { text: '方法', id: 1064, hex: 'e6 96 b9 e6 b3 95', logit: 2.25, next: 'llm_end' };

const SAMPLES = [
  {
    key: 'capital',
    label: '中国的首都是',
    note: 'BPE 贪心合并为「首」+「都是」（6,400 词表无整词「首都」）',
    tokens: [
      { text: '中国', id: 1405, hex: 'e4 b8 ad e5 9b bd' },
      { text: '的',   id: 296,  hex: 'e7 9a 84' },
      { text: '首',   id: 1408, hex: 'e9 a6 96' },
      { text: '都是', id: 2462, hex: 'e9 83 bd e6 98 af' },
    ],
  },
  {
    key: 'hello',
    label: '你好',
    note: '高频双字词「你好」6 个 UTF-8 字节直接压成 1 个 Token (#1968)',
    tokens: [
      { text: '你好', id: 1968, hex: 'e4 bd a0 e5 a5 bd' },
    ],
  },
  {
    key: 'llm',
    label: '大模型的原理是',
    note: '高频连用「模型的」被 BPE 直接合并为单个 Token (#3457)',
    tokens: [
      { text: '大',     id: 565,  hex: 'e5 a4 a7' },
      { text: '模型的', id: 3457, hex: 'e6 a8 a1 e5 9e 8b e7 9a 84' },
      { text: '原理',   id: 3817, hex: 'e5 8e 9f e7 90 86' },
      { text: '是',     id: 357,  hex: 'e6 98 af' },
    ],
  },
];

// SFT 12 格真实 ChatML 序列（实测自 model/tokenizer.json）
const SFT_SEQ = [
  { text: '<s>',  id: '1',    role: 'sys',  ans: false, tip: '<|im_start|>' },
  { text: 'user', id: '832…', role: 'user', ans: false, tip: 'us(832)+er(311)' },
  { text: '你好', id: '1968', role: 'user', ans: false, tip: '你好 (#1968)' },
  { text: '</s>', id: '2',    role: 'sys',  ans: false, tip: '<|im_end|>' },
  { text: '<s>',  id: '1',    role: 'sys',  ans: false, tip: '<|im_start|>' },
  { text: 'asst', id: '1388…',role: 'sys',  ans: false, tip: 'ass(1388)+ist(570)+ant(811)' },
  { text: '我',   id: '463',  role: 'ans',  ans: true,  tip: '我 (#463)' },
  { text: '是',   id: '357',  role: 'ans',  ans: true,  tip: '是 (#357)' },
  { text: 'AI',   id: '1339', role: 'ans',  ans: true,  tip: 'AI (#1339)' },
  { text: '助手', id: '5127', role: 'ans',  ans: true,  tip: '助手 (#5127)' },
  { text: '。',   id: '302',  role: 'ans',  ans: true,  tip: '。 (#302)' },
  { text: '</s>', id: '2',    role: 'ans',  ans: true,  tip: '<|im_end|>' },
];

// GRPO 精确组内优势：r = [+3, +2, +1, 0, -1, -2], μ = +0.50, σ = sqrt(17.5/6) ≈ 1.7078
const GRPO_ROWS = [
  { no: '#1', label: '调计算器 → −247（格式+结果全对）', r: '+3.0', adv: +1.46, pos: true,  act: '↑ 强拉升', w: 5.2 },
  { no: '#2', label: '竖式借位 → −247（正确偏啰嗦）',   r: '+2.0', adv: +0.88, pos: true,  act: '↑ 拉升',   w: 3.6 },
  { no: '#3', label: '调工具成功，漏写负号 247',         r: '+1.0', adv: +0.29, pos: true,  act: '↑ 略升',   w: 2.1 },
  { no: '#4', label: '格式正确，口算误算 −257',          r: ' 0.0', adv: -0.29, pos: false, act: '↓ 略压',   w: 1.6 },
  { no: '#5', label: '未验算直接猜测 −147',              r: '−1.0', adv: -0.88, pos: false, act: '↓ 压低',   w: 1.2 },
  { no: '#6', label: '标签未闭合且重复乱码',             r: '−2.0', adv: -1.46, pos: false, act: '↓ 强压低', w: 0.9 },
];

// Qwen4-35B-A3B 256→8 稀疏专家路由（含归一化 gate 权重，和为 1.00）
const QWEN4_ROUTES = [
  {
    token: '「北京」', id: '#5412', domain: '实体地理 · 世界知识',
    experts: [
      { idx: 18,  w: 0.22 }, { idx: 53,  w: 0.17 }, { idx: 84,  w: 0.14 }, { idx: 117, w: 0.12 },
      { idx: 146, w: 0.11 }, { idx: 182, w: 0.09 }, { idx: 215, w: 0.08 }, { idx: 243, w: 0.07 },
    ],
  },
  {
    token: '「def 」', id: 'PY', domain: '代码语法 · 缩进结构',
    experts: [
      { idx: 9,   w: 0.24 }, { idx: 42,  w: 0.18 }, { idx: 91,  w: 0.13 }, { idx: 124, w: 0.12 },
      { idx: 158, w: 0.10 }, { idx: 173, w: 0.09 }, { idx: 206, w: 0.08 }, { idx: 237, w: 0.06 },
    ],
  },
  {
    token: '「∫ x dx」', id: 'MATH', domain: '符号微积分 · 形式推理',
    experts: [
      { idx: 27,  w: 0.21 }, { idx: 61,  w: 0.19 }, { idx: 78,  w: 0.15 }, { idx: 132, w: 0.12 },
      { idx: 151, w: 0.10 }, { idx: 189, w: 0.09 }, { idx: 221, w: 0.08 }, { idx: 250, w: 0.06 },
    ],
  },
  {
    token: '「因此」', id: 'LOGIC', domain: '因果连接 · 长程归纳',
    experts: [
      { idx: 14,  w: 0.20 }, { idx: 46,  w: 0.17 }, { idx: 98,  w: 0.15 }, { idx: 109, w: 0.13 },
      { idx: 165, w: 0.11 }, { idx: 196, w: 0.09 }, { idx: 219, w: 0.08 }, { idx: 234, w: 0.07 },
    ],
  },
];

const MODE_META = {
  pretrain: {
    label: '1. 预训练 Pretrain · 续写',
    fig: 'FIG. 01A',
    sub: 'PRETRAIN · NEXT-TOKEN PREDICTION · 8 LAYERS · D=768 · V=6,400',
    source: 'model/model_minimind.py',
    line: 128,
    lab: '#/lab/training',
    labName: '训练闭环实验',
  },
  sft: {
    label: '2. 对话微调 SFT · 回答',
    fig: 'FIG. 01B',
    sub: 'SFT · READ PROMPT + ONLY GRADE ASSISTANT (IGNORE_INDEX = −100)',
    source: 'dataset/lm_dataset.py',
    line: 90,
    lab: '#/lab/labels',
    labName: 'SFT 掩码实验',
  },
  rlhf: {
    label: '3. 强化学习 RLHF (RL) · 推理',
    fig: 'FIG. 01C',
    sub: 'RLHF / GRPO · 6 DRAFTS COMPARE AGAINST GROUP MEAN · KL TETHER',
    source: 'trainer/train_grpo.py',
    line: 1,
    lab: '#/lab/rl-algo',
    labName: 'RL 算法工作台',
  },
  qwen4: {
    label: '4. 前沿架构 Qwen4 · 省显存',
    fig: 'FIG. 01D',
    sub: 'QWEN4-35B-A3B · 3 FAST + 1 FULL ATTENTION · 256 EXPERTS TOP-8',
    source: 'scripts/convert_model.py',
    line: 1,
    lab: '#/lab/qwen4',
    labName: 'Qwen4 架构台',
  },
};

// 确定性伪随机热力条（基于真实 token id，同一 token 永远呈现同一向量指纹）
function tokenHeatmap(tokenId, count = 14) {
  const out = [];
  let x = (Number(tokenId) * 2654435761) >>> 0;
  for (let i = 0; i < count; i += 1) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    out.push(((x >>> 0) % 100) / 100);
  }
  return out;
}

// 计算教学校准因果注意力权重（保证严格因果 j <= q 且归一化 Σ = 1.0）
function causalWeights(tokens, qIdx) {
  const raw = [];
  for (let j = 0; j <= qIdx; j += 1) {
    const t = tokens[j];
    const dist = qIdx - j;
    // 语义实词（较长或较高 id）获更高关注；首词有轻微 attention sink；近距略高
    const contentBonus = ['中国', '首', '北京', '模型的', '原理', '你好', '拥有', '古老', '历史'].includes(t.text) ? 1.05 : 0.15;
    const sinkBonus = j === 0 ? 0.55 : 0;
    const recency = Math.exp(-dist * 0.36) * 0.85;
    const selfBonus = j === qIdx ? 0.42 : 0;
    raw.push(Math.exp(contentBonus + sinkBonus + recency + selfBonus));
  }
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map(v => v / sum);
}

// 真实 Softmax(z / T) + Shannon 熵（bits）
function computeSoftmax(cands, temp) {
  const t = Math.max(0.1, Number(temp) || 1.0);
  const scaled = cands.map(c => c.logit / t);
  const maxS = Math.max(...scaled);
  const exps = scaled.map(s => Math.exp(s - maxS));
  // 留极小长尾质量给其余 6,394 词（随温度温和扩张）
  const tailExp = Math.exp((-0.65 / t) - maxS) * (1.2 + t * 1.1);
  const total = exps.reduce((a, b) => a + b, 0) + tailExp;
  const probs = exps.map(e => e / total);
  const tailProb = tailExp / total;
  let entropy = 0;
  for (const p of probs) if (p > 1e-9) entropy -= p * Math.log2(p);
  if (tailProb > 1e-9) entropy -= tailProb * Math.log2(tailProb);
  return { probs, tailProb, entropy };
}

// 共享 SVG <defs> 与精密印刷准星
function sharedDefsMarkup() {
  return `<defs>
    <pattern id="inst-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="7" class="inst-hatch-line" />
    </pattern>
    <pattern id="inst-hatch-warm" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <line x1="0" y1="0" x2="0" y2="6" class="inst-hatch-warm-line" />
    </pattern>
    <pattern id="inst-dots" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.7" class="inst-dot-grid" />
    </pattern>
    <linearGradient id="inst-flow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)" />
      <stop offset="55%" stop-color="var(--accent-ok)" />
      <stop offset="100%" stop-color="var(--accent-warm)" />
    </linearGradient>
    <linearGradient id="inst-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.88" />
      <stop offset="100%" stop-color="var(--accent-warm)" stop-opacity="0.92" />
    </linearGradient>
    <linearGradient id="inst-return-grad" x1="100%" y1="0%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="var(--accent-ok)" stop-opacity="0.9" />
      <stop offset="50%" stop-color="var(--accent)" stop-opacity="0.7" />
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.95" />
    </linearGradient>
    <linearGradient id="inst-grad-back" x1="100%" y1="0%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="var(--accent-warm)" stop-opacity="0.95" />
      <stop offset="100%" stop-color="var(--accent-warm)" stop-opacity="0.35" />
    </linearGradient>
    <marker id="inst-arr-accent" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="inst-arr-ok" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent-ok)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="inst-arr-warm" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent-warm)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
  </defs>`;
}

function crosshair(x, y, size = 5) {
  return `<g class="inst-reg" aria-hidden="true">
    <line x1="${x - size}" y1="${y}" x2="${x + size}" y2="${y}" />
    <line x1="${x}" y1="${y - size}" x2="${x}" y2="${y + size}" />
  </g>`;
}

function plateChrome(figCode, subLabel, dividers = []) {
  return `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#inst-dots)" opacity="0.55" />
    <rect x="12" y="10" width="${W - 24}" height="${H - 20}" fill="none" class="inst-frame-outer" />
    <rect x="15" y="13" width="${W - 30}" height="${H - 26}" fill="none" class="inst-frame-inner" />
    ${crosshair(12, 10, 6)}${crosshair(W - 12, 10, 6)}${crosshair(12, H - 10, 6)}${crosshair(W - 12, H - 10, 6)}
    <polygon points="15,13 38,13 15,36" fill="url(#inst-hatch)" opacity="0.55" />
    <polygon points="${W - 15},${H - 13} ${W - 38},${H - 13} ${W - 15},${H - 36}" fill="url(#inst-hatch)" opacity="0.55" />
    ${dividers.map(x => `<line x1="${x}" y1="88" x2="${x}" y2="${H - 28}" class="inst-col-div" />${crosshair(x, 88, 3.5)}`).join('')}
    <text x="32" y="30" class="inst-fig-code">${esc(figCode)}</text>
    <text x="98" y="30" class="inst-fig-sub">${esc(subLabel)}</text>`;
}

// =========================================================================
// Mode 1: PRETRAIN — 6 段连续全景管线 + 顶部自回归大回环 + 实时 T 重算
// =========================================================================
function buildPretrainSvg(state) {
  const { tokens, nodeKey, temp, hoverTok, hoverLayer } = state;
  const node = TREE_NODES[nodeKey] || TREE_NODES.capital;
  const { probs, tailProb } = computeSoftmax(node.cands, temp);
  const topIdx = probs.indexOf(Math.max(...probs));
  const topCand = node.cands[topIdx];
  const topPct = (probs[topIdx] * 100).toFixed(probs[topIdx] >= 0.1 ? 1 : 2);
  const canGen = state.genCount < MAX_GEN;

  const qIdx = hoverTok !== null && hoverTok < tokens.length ? hoverTok : tokens.length - 1;
  const isTokFocus = hoverTok !== null;
  const weights = causalWeights(tokens, qIdx);

  // ① 活字输入纵排坐标（支持 1..7 个 token 居中分布）
  const n = tokens.length;
  const areaTop = 122;
  const areaBot = 352;
  const slotH = Math.min(44, (areaBot - areaTop) / Math.max(n, 3));
  const totalH = n * slotH;
  const startY = areaTop + (areaBot - areaTop - totalH) / 2;
  const tokYs = tokens.map((_, i) => startY + i * slotH + slotH / 2);
  const qY = tokYs[qIdx];
  const lastY = tokYs[n - 1];

  // 顶部自回归大回环路径（y=56 弧顶，干净避开 y=30 的 FIG. 01A 标题与 y=102 的栏头）
  const entryY = Math.max(106, startY - 2);
  const returnPath = `M 1131 164 C 1131 56, 940 56, 616 56 C 300 56, 118 56, 118 ${entryY}`;

  // ② 注意力弧线区（在垂直 token 线 x=258 左侧/右侧展开二次贝塞尔弧，终点汇入 x=438 残差入口）
  const attnRailX = 256;
  const attnPaths = [];
  for (let j = 0; j < n; j += 1) {
    const yj = tokYs[j];
    if (j <= qIdx) {
      const w = weights[j];
      const sw = 0.8 + w * 4.8;
      const bulge = j === qIdx ? 46 : 48 + (qIdx - j) * 26 + w * 38;
      const cx = attnRailX + bulge;
      const cy = (yj + qY) / 2;
      const d = j === qIdx
        ? `M ${attnRailX} ${yj - 6} C ${attnRailX + 54} ${yj - 22}, ${attnRailX + 54} ${yj + 22}, ${attnRailX} ${yj + 6}`
        : `M ${attnRailX} ${yj} Q ${cx} ${cy}, ${attnRailX + 2} ${qY}`;
      const lblX = j === qIdx ? attnRailX + 52 : attnRailX + bulge * 0.56 + 10;
      const lblY = j === qIdx ? yj + 16 : cy + 3;
      attnPaths.push(`<g class="inst-attn-edge">
        <path d="${d}" fill="none" stroke="url(#inst-arc-grad)" stroke-width="${sw.toFixed(2)}" stroke-opacity="${(0.26 + w * 0.72).toFixed(2)}" stroke-linecap="round" />
        ${w >= 0.14 || isTokFocus ? `<text x="${lblX.toFixed(1)}" y="${lblY.toFixed(1)}" class="inst-attn-lbl">${(w * 100).toFixed(0)}%</text>` : ''}
      </g>`);
    } else {
      // 未来 token 被因果遮罩屏蔽
      attnPaths.push(`<g class="inst-attn-masked" opacity="0.45">
        <line x1="${attnRailX}" y1="${yj}" x2="${attnRailX + 34}" y2="${yj}" stroke-dasharray="2 3" class="inst-mask-dash" />
        <text x="${attnRailX + 40}" y="${yj + 3}" class="inst-micro-muted">−∞ 遮罩</text>
      </g>`);
    }
  }
  // 从关注位置 qY 汇出到 ③ 残差脊柱入口 (462, 232)
  const bridgeToSpine = `M ${attnRailX + 4} ${qY} C 392 ${qY}, 418 232, 464 232`;

  // ③ L1–L8 残差流脊柱 (x: 464..716, 中心 y=232, 厚度随深度从 8px 增长到 24px!)
  const spineX0 = 464;
  const spineX1 = 716;
  const spineY = 232;
  const layerXs = Array.from({ length: 8 }, (_, i) => spineX0 + 16 + i * 31.8);
  const taperedBody = `M ${spineX0} ${spineY - 5} C 540 ${spineY - 7}, 635 ${spineY - 12}, ${spineX1} ${spineY - 15}
    L ${spineX1} ${spineY + 15} C 635 ${spineY + 12}, 540 ${spineY + 7}, ${spineX0} ${spineY + 5} Z`;
  const spineStrands = [-0.72, -0.36, 0, 0.36, 0.72].map((k, idx) => {
    const yStart = spineY + k * 4.5;
    const yEnd = spineY + k * 13.5;
    const d = `M ${spineX0} ${yStart.toFixed(1)} C 545 ${(spineY + k * 6.5).toFixed(1)}, 635 ${(spineY + k * 11).toFixed(1)}, ${spineX1} ${yEnd.toFixed(1)}`;
    return `<path d="${d}" fill="none" class="inst-strand" stroke-width="${idx === 2 ? '1.8' : '0.9'}" opacity="${idx === 2 ? '0.9' : '0.42'}" ${idx === 2 ? 'data-pulse-path="spine"' : ''} />`;
  }).join('');

  // ④ lm_head top-6 + 2 tail 扇形投影 (x: 716 -> 878)
  const candYs = node.cands.map((_, i) => 136 + i * 35);
  const fanBeams = node.cands.map((c, i) => {
    const p = probs[i];
    const y2 = candYs[i];
    const isTop = i === topIdx;
    const sw = Math.max(0.75, 0.65 + p * 6.2);
    const op = Math.max(0.16, 0.14 + p * 0.84);
    const d = `M ${spineX1} ${spineY} C 778 ${spineY}, 816 ${y2}, 878 ${y2}`;
    return `<path d="${d}" fill="none" class="${isTop ? 'inst-fan-top' : 'inst-fan'}" stroke-width="${sw.toFixed(2)}" stroke-opacity="${op.toFixed(2)}" ${isTop ? 'data-pulse-path="fan"' : ''} />`;
  }).join('');
  // 2 条极淡示意长尾线 + 省略号（与底部 y=376 留足 22px 间距，零重叠）
  const tailFan = `<path d="M ${spineX1} ${spineY + 8} C 780 ${spineY + 18}, 818 326, 878 330" fill="none" class="inst-fan-tail" stroke-dasharray="2 3" />
    <path d="M ${spineX1} ${spineY + 12} C 782 ${spineY + 30}, 820 338, 878 342" fill="none" class="inst-fan-tail" stroke-dasharray="2 3" />
    <text x="800" y="355" text-anchor="middle" class="inst-micro-muted">… 其余 6,394 词 (${(tailProb * 100).toFixed(1)}%)</text>`;

  // ⑤ Softmax 柱状分布 (x: 882..1084)，严格设 4% 最小条长防低 T 消失，右留 10px+ 间距给百分比
  const maxBarW = 70;
  const softRows = node.cands.map((c, i) => {
    const p = probs[i];
    const pct = p * 100;
    const isTop = i === topIdx;
    const isTiny = pct < 2.0;
    const barW = Math.max(maxBarW * 0.04, (p / Math.max(0.01, probs[topIdx] > 0.78 ? 1 : 0.82)) * maxBarW);
    const y = candYs[i];
    return `<g class="inst-cand-row ${isTop ? 'is-top' : ''} ${isTiny ? 'is-tiny' : ''} ${canGen ? 'is-clickable' : ''}" data-inst-pick="${i}" role="button" tabindex="0" aria-label="选择 ${esc(c.text)} 续写（${pct.toFixed(1)}%）">
      <rect x="880" y="${y - 13}" width="202" height="26" rx="3" class="inst-cand-hit" />
      <text x="885" y="${y + 4}" class="inst-cand-txt">${esc(c.text)}</text>
      <text x="926" y="${y + 3}" class="inst-cand-id">#${c.id}</text>
      <rect x="963" y="${y - 4.5}" width="${maxBarW}" height="9" rx="1.5" class="inst-bar-bg" />
      <rect x="963" y="${y - 4.5}" width="${Math.min(maxBarW, barW).toFixed(1)}" height="9" rx="1.5" class="${isTop ? 'inst-bar-top' : 'inst-bar'}" />
      <text x="1079" y="${y + 3.5}" text-anchor="end" class="inst-cand-pct">${pct.toFixed(1)}%</text>
    </g>`;
  }).join('');

  // 从 Top-1 行优雅连接到 ⑥ 选中词活字出口左侧中点 (1098, 212)
  const topY = candYs[topIdx];
  const exitBridge = `M 1082 ${topY} C 1091 ${topY}, 1089 212, 1096 212`;

  const dimCls = isTokFocus ? 'is-dimmed' : '';

  return `${sharedDefsMarkup()}
  ${plateChrome(MODE_META.pretrain.fig, MODE_META.pretrain.sub, [238, 452, 726, 874])}

  <!-- 顶部自回归回环弧 -->
  <g class="inst-return-group ${dimCls}">
    <path d="${returnPath}" fill="none" stroke="url(#inst-return-grad)" stroke-width="1.45" stroke-dasharray="5 4" marker-end="url(#inst-arr-accent)" data-pulse-path="return" />
    <rect x="406" y="45" width="420" height="22" rx="11" class="inst-pill-bg" />
    <text x="616" y="59.5" text-anchor="middle" class="inst-return-lbl">${canGen ? `逐词接龙（自回归）· 点右侧候选词拼回末尾继续猜 (${state.genCount}/${MAX_GEN} 步)` : `已完成 ${MAX_GEN}/${MAX_GEN} 步续写 · 点「重置」或换句探索`}</text>
  </g>

  <!-- 六段栏头 -->
  <g class="inst-headers">
    <text x="34"  y="102" class="inst-col-no">01</text><text x="53"  y="102" class="inst-col-title">切词 → 数字向量</text>
    <text x="250" y="102" class="inst-col-no">02</text><text x="269" y="102" class="inst-col-title">往前参考哪些词 <tspan class="inst-col-sub">(悬停)</tspan></text>
    <text x="466" y="102" class="inst-col-no">03</text><text x="485" y="102" class="inst-col-title">8 层思考主干道</text>
    <text x="738" y="102" class="inst-col-no">04</text><text x="757" y="102" class="inst-col-title">给全词表打分</text>
    <text x="884" y="102" class="inst-col-no">05</text><text x="903" y="102" class="inst-col-title">转成概率 · T=${temp.toFixed(1)}</text>
    <text x="1131" y="156" text-anchor="middle" class="inst-col-no">06 猜出的词</text>
  </g>

  <!-- ① 活字输入 + BPE ID + 14 格向量指纹热力柱 -->
  <g class="inst-col-tokens">
    ${tokens.map((t, i) => {
      const y = tokYs[i];
      const h = Math.min(34, slotH - 6);
      const hm = tokenHeatmap(t.id, 12);
      const isFocus = i === qIdx;
      const isGen = i >= SAMPLES[state.sampleIdx].tokens.length;
      return `<g class="inst-tok-node ${isFocus ? 'is-focus' : ''} ${isGen ? 'is-generated' : ''}" data-inst-tok="${i}" tabindex="0" role="button" aria-label="查看 ${esc(t.text)} 的因果注意力">
        <rect x="34" y="${(y - h / 2).toFixed(1)}" width="194" height="${h.toFixed(1)}" rx="3" class="inst-tok-box" />
        <text x="46" y="${(y + 4.5).toFixed(1)}" class="inst-tok-glyph">${esc(t.text)}</text>
        <text x="97" y="${(y + 3).toFixed(1)}" class="inst-tok-id">#${t.id}</text>
        <g transform="translate(136, ${(y - 5.5).toFixed(1)})" aria-hidden="true">
          ${hm.map((v, k) => `<rect x="${k * 7}" y="0" width="5.5" height="11" rx="0.8" fill="var(--accent)" opacity="${(0.12 + v * 0.82).toFixed(2)}" />`).join('')}
        </g>
        <line x1="228" y1="${y.toFixed(1)}" x2="${attnRailX}" y2="${y.toFixed(1)}" class="inst-tok-wire ${isFocus ? 'is-focus' : ''}" />
      </g>`;
    }).join('')}
    <text x="34" y="374" class="inst-micro-muted">${isTokFocus ? `UTF-8: ${esc(tokens[qIdx].hex)} · [1, ${n}, 768]` : `形状 [1, ${n}] → [1, ${n}, 768]`}</text>
  </g>

  <!-- ② 因果注意力弧区 -->
  <g class="inst-col-attn">
    <line x1="${attnRailX}" y1="${Math.min(...tokYs) - 8}" x2="${attnRailX}" y2="${Math.max(...tokYs) + 8}" class="inst-attn-rail" />
    ${attnPaths.join('')}
    ${tokens.map((t, i) => `<circle cx="${attnRailX}" cy="${tokYs[i].toFixed(1)}" r="${i === qIdx ? 4.5 : 2.8}" class="${i === qIdx ? 'inst-dot-q' : i < qIdx ? 'inst-dot-k' : 'inst-dot-mask'}" />`).join('')}
    <path d="${bridgeToSpine}" fill="none" class="inst-bridge" marker-end="url(#inst-arr-accent)" data-pulse-path="bridge" />
    <text x="250" y="374" class="inst-micro-muted">当前查询：${esc(tokens[qIdx].text)}（仅看左侧 j ≤ ${qIdx}）</text>
  </g>

  <!-- ③ L1–L8 残差流脊柱 -->
  <g class="inst-col-spine ${dimCls}">
    <text x="590" y="138" text-anchor="middle" class="inst-micro-accent">↑ GQA 注意力分支（联系上下文 · 8Q/4KV）</text>
    <text x="590" y="330" text-anchor="middle" class="inst-micro-warm">↓ SwiGLU 前馈分支（提取知识 · d_ff = 2,432）</text>
    <path d="${taperedBody}" class="inst-spine-fill" />
    ${spineStrands}
    ${layerXs.map((lx, i) => {
      const isHL = hoverLayer === i;
      const gqaH = 38 + (i % 2) * 8;
      const mlpH = 38 + ((i + 1) % 2) * 8;
      return `<g class="inst-tap ${isHL ? 'is-hl' : ''}" data-inst-layer="${i}">
        <rect x="${(lx - 13).toFixed(1)}" y="150" width="26" height="164" fill="transparent" />
        <path d="M ${(lx - 4).toFixed(1)} ${spineY - 9} L ${(lx - 4).toFixed(1)} ${spineY - gqaH} Q ${lx.toFixed(1)} ${spineY - gqaH - 12}, ${(lx + 4).toFixed(1)} ${spineY - gqaH} L ${(lx + 4).toFixed(1)} ${spineY - 9}" fill="none" class="inst-tap-gqa" />
        <path d="M ${(lx - 4).toFixed(1)} ${spineY + 9} L ${(lx - 4).toFixed(1)} ${spineY + mlpH} Q ${lx.toFixed(1)} ${spineY + mlpH + 12}, ${(lx + 4).toFixed(1)} ${spineY + mlpH} L ${(lx + 4).toFixed(1)} ${spineY + 9}" fill="none" class="inst-tap-mlp" />
        <circle cx="${lx.toFixed(1)}" cy="${spineY}" r="${isHL ? 5.2 : 3.4}" class="inst-tap-dot" />
        <text x="${lx.toFixed(1)}" y="${spineY - gqaH - 17}" text-anchor="middle" class="inst-tap-lbl">L${i + 1}</text>
      </g>`;
    }).join('')}
    <text x="466" y="374" class="inst-micro-muted">${hoverLayer !== null ? `第 ${hoverLayer + 1}/8 层 · RMSNorm → GQA → 残差相加 → SwiGLU` : '信息逐层叠加变丰富 · 形状 [1, L, 768]'}</text>
  </g>

  <!-- ④ lm_head top-6 + 长尾扇形投影 -->
  <g class="inst-col-fan ${dimCls}">
    ${fanBeams}
    ${tailFan}
    <text x="738" y="374" class="inst-micro-muted">共享权重 [768×6400]</text>
  </g>

  <!-- ⑤ Softmax 候选柱 -->
  <g class="inst-col-softmax ${dimCls}">
    ${softRows}
    <text x="884" y="374" class="inst-micro-muted">${canGen ? '点击任意词直接分叉续写 ↗' : '已达 3 步演示上限'}</text>
  </g>

  <!-- ⑥ 选中词活字出口 -->
  <g class="inst-col-exit ${dimCls}">
    <path d="${exitBridge}" fill="none" class="inst-exit-wire" marker-end="url(#inst-arr-ok)" />
    <g class="inst-exit-die ${canGen ? 'is-clickable' : ''}" data-inst-pick="${topIdx}" role="button" tabindex="0" aria-label="将 ${esc(topCand.text)} 投入自回归回环">
      <rect x="1098" y="168" width="66" height="88" rx="4" class="inst-die-outer" />
      <rect x="1102" y="172" width="58" height="80" rx="2" class="inst-die-inner" />
      <text x="1131" y="188" text-anchor="middle" class="inst-micro-ok">TOP-1</text>
      <text x="1131" y="218" text-anchor="middle" class="inst-die-glyph">${esc(topCand.text)}</text>
      <text x="1131" y="236" text-anchor="middle" class="inst-tok-id">#${topCand.id}</text>
      <text x="1131" y="248" text-anchor="middle" class="inst-micro-ok">${topPct}%</text>
    </g>
    <text x="1131" y="278" text-anchor="middle" class="inst-micro-muted">${canGen ? '点击续写' : '终态'}</text>
  </g>

  <!-- 动态光点层 & 飞行活字层（由 rAF 驱动） -->
  <g class="inst-pulses" data-inst-pulses aria-hidden="true"></g>
  <g class="inst-fly-layer" data-inst-fly aria-hidden="true"></g>`;
}

// =========================================================================
// Mode 2: SFT — 同坐标双向流 + 左侧 6 格 −100 铜版斜纹梯度闸门
// =========================================================================
function buildSftSvg(state) {
  const focus = state.sftFilter; // 'both' | 'fwd' | 'bwd'
  const cellW = 84;
  const gap = 8;
  const x0 = 54;
  const gateX = x0 + 6 * cellW + 5.5 * gap; // 精确位于第 6/7 格之间 (~598)
  const endX = x0 + 12 * cellW + 11 * gap;
  const fwdY = 148;
  const bwdY = 236;
  const bwdRailY = 278;

  const fwdDim = focus === 'bwd' ? '0.25' : '1';
  const bwdDim = focus === 'fwd' ? '0.25' : '1';

  return `${sharedDefsMarkup()}
  ${plateChrome(MODE_META.sft.fig, MODE_META.sft.sub)}

  <!-- 顶部语义区标题 -->
  <text x="${x0}" y="68" class="inst-col-title">用户提问与模板（6 词）· <tspan class="inst-micro-warm">不打分（labels = −100）</tspan></text>
  <text x="${gateX + 14}" y="68" class="inst-col-title">助手回答区（6 词）· <tspan class="inst-micro-ok">只考核这里（算 Loss 改权重）</tspan></text>

  <!-- 左侧铜版斜纹 −100 压暗罩（视觉主角！） -->
  <rect x="${x0 - 8}" y="80" width="${gateX - x0 + 4}" height="228" rx="3" fill="url(#inst-hatch)" class="inst-sft-mask-zone" />
  <rect x="${gateX + 6}" y="80" width="${endX - gateX + 2}" height="228" rx="3" class="inst-sft-ans-zone" />

  <!-- 前向传播轨（100% 穿透，置于卡片上方独立通道） -->
  <g opacity="${fwdDim}">
    <text x="${x0}" y="100" class="inst-micro-accent">前向传播 FORWARD → 100% 参与（Attention 必须读懂题目才能作答）</text>
    <path d="M ${x0} 113 L ${endX} 113" fill="none" class="inst-sft-fwd-rail" marker-end="url(#inst-arr-accent)" data-pulse-path="sft-fwd" />
  </g>

  <!-- 12 格真实 ChatML Token 活字 -->
  ${SFT_SEQ.map((t, i) => {
    const cx = x0 + i * (cellW + gap);
    const midX = cx + cellW / 2;
    return `<g class="inst-sft-tok ${t.ans ? 'is-ans' : 'is-masked'}">
      <title>${esc(t.tip)}</title>
      <line x1="${midX}" y1="113" x2="${midX}" y2="${fwdY - 20}" class="inst-sft-drop" />
      <rect x="${cx}" y="${fwdY - 20}" width="${cellW}" height="40" rx="3" class="inst-sft-box" />
      <text x="${midX}" y="${fwdY - 1}" text-anchor="middle" class="inst-sft-glyph">${esc(t.text)}</text>
      <text x="${midX}" y="${fwdY + 13}" text-anchor="middle" class="inst-cand-id">#${esc(t.id)}</text>

      <!-- 对应下排 label 印章 -->
      <line x1="${midX}" y1="${fwdY + 20}" x2="${midX}" y2="${bwdY - 20}" class="inst-sft-drop" />
      <rect x="${cx}" y="${bwdY - 20}" width="${cellW}" height="40" rx="3" class="${t.ans ? 'inst-lbl-ok' : 'inst-lbl-cut'}" />
      <text x="${midX}" y="${bwdY - 1}" text-anchor="middle" class="${t.ans ? 'inst-micro-ok-bold' : 'inst-micro-muted-bold'}">${t.ans ? '✓ 算 Loss' : '−100'}</text>
      <text x="${midX}" y="${bwdY + 13}" text-anchor="middle" class="inst-micro-muted">${t.ans ? '产生梯度' : 'grad = 0'}</text>
      ${t.ans ? `<line x1="${midX}" y1="${bwdY + 20}" x2="${midX}" y2="${bwdRailY}" stroke="var(--accent-warm)" stroke-width="1.2" opacity="0.7" />` : ''}
    </g>`;
  }).join('')}

  <!-- 反向梯度回传轨（独立位于 label 卡片下方 y=278，绝不压字，撞上 gateX 截断！） -->
  <g opacity="${bwdDim}">
    <path d="M ${endX} ${bwdRailY} L ${gateX + 12} ${bwdRailY}" fill="none" class="inst-sft-bwd-rail" marker-end="url(#inst-arr-warm)" data-pulse-path="sft-bwd" />
    <line x1="${gateX - 6}" y1="${bwdRailY}" x2="${x0}" y2="${bwdRailY}" class="inst-sft-dead-rail" stroke-dasharray="3 5" />
    <text x="${endX}" y="${bwdRailY + 19}" text-anchor="end" class="inst-micro-warm">← 反向改错 BACKWARD：只根据右侧 6 格调整权重，到「−100 屏蔽线」立即停止</text>
    <text x="${x0}" y="${bwdRailY + 19}" class="inst-micro-muted">梯度已清零（不死记用户提问）</text>
    <!-- 撞击波纹（由 rAF 驱动缩放透明度） -->
    <g data-sft-impact transform="translate(${gateX + 2}, ${bwdRailY})" aria-hidden="true">
      <circle cx="0" cy="0" r="6" class="inst-impact-ring" />
      <line x1="2" y1="-9" x2="11" y2="-15" class="inst-impact-spark" />
      <line x1="2" y1="0" x2="13" y2="0" class="inst-impact-spark" />
      <line x1="2" y1="9" x2="11" y2="15" class="inst-impact-spark" />
    </g>
  </g>

  <!-- 物理铜版屏蔽竖线 -->
  <g class="inst-gate-wall">
    <line x1="${gateX}" y1="74" x2="${gateX}" y2="312" class="inst-gate-line" />
    <rect x="${gateX - 48}" y="181" width="96" height="22" rx="2" class="inst-gate-badge" />
    <text x="${gateX}" y="195.5" text-anchor="middle" class="inst-gate-txt">−100 屏蔽线</text>
  </g>

  <!-- 底部 Colab T4 全量 SFT 实测失衡比例尺 -->
  <g transform="translate(${x0}, 328)">
    <text x="0" y="10" class="inst-col-no">COLAB T4 实测全集占比</text>
    <text x="${endX - x0}" y="10" text-anchor="end" class="inst-micro-ok-bold">有效监督 effective = 16.4%（其余 83.6% 不产生 Loss）</text>
    <rect x="0" y="19" width="${((endX - x0) * 0.836).toFixed(1)}" height="28" fill="url(#inst-hatch-warm)" class="inst-tape-mask" />
    <rect x="${((endX - x0) * 0.836).toFixed(1)}" y="19" width="${((endX - x0) * 0.164).toFixed(1)}" height="28" class="inst-tape-ok" />
    <text x="${((endX - x0) * 0.418).toFixed(1)}" y="37" text-anchor="middle" class="inst-tape-lbl-m">83.6% 模板 / 提问 / Padding（−100 屏蔽）</text>
    <text x="${((endX - x0) * 0.918).toFixed(1)}" y="37" text-anchor="middle" class="inst-tape-lbl-ok">16.4% 回答</text>
  </g>

  <g class="inst-pulses" data-inst-pulses aria-hidden="true"></g>`;
}

// =========================================================================
// Mode 3: RLHF · GRPO — 1→6 扇形分叉桑基 + 组均值基线 + 单条 π_ref 锚定弦
// =========================================================================
function buildGrpoSvg(state) {
  const hoverRow = state.hoverGrpo;
  const originX = 226;
  const originY = 230;
  const midX = 436;
  const meanY = 230;
  const rowYs = [110, 155, 200, 260, 305, 350];

  return `${sharedDefsMarkup()}
  ${plateChrome(MODE_META.rlhf.fig, MODE_META.rlhf.sub, [242, 422, 858])}

  <!-- 唯一的一条 π_ref KL 虚线锚定弦（完全走栏头上方 y=55，零穿字） -->
  <path d="M 132 174 C 132 54, 240 54, 608 54 C 980 54, 1138 54, 1138 72" fill="none" class="inst-kl-tether" stroke-dasharray="6 4" marker-end="url(#inst-arr-accent)" />
  <rect x="418" y="43" width="378" height="21" rx="10.5" class="inst-pill-bg" />
  <text x="607" y="57" text-anchor="middle" class="inst-micro-accent">原模型 π_ref 牵引线（KL 约束 · 防止为刷分乱说话）</text>

  <!-- 栏头（位于 y=86，彻底避开上方 π_ref 弦） -->
  <text x="38"  y="86" class="inst-col-no">01 同题输入</text>
  <text x="256" y="86" class="inst-col-no">02 写 6 份草稿</text>
  <text x="438" y="86" class="inst-col-no">03 跟组均分对比打分 Aᵢ = (rᵢ − μ) / σ</text>
  <text x="876" y="86" class="inst-col-no">04 好答案加权 / 差答案压低</text>

  <!-- ① 单一 Prompt 印模 -->
  <g>
    <rect x="38" y="182" width="188" height="96" rx="4" class="inst-die-outer" />
    <rect x="42" y="186" width="180" height="88" rx="2" class="inst-die-inner" />
    <text x="132" y="205" text-anchor="middle" class="inst-micro-plum">COLAB RLVR 实测题</text>
    <text x="132" y="232" text-anchor="middle" class="inst-prompt-math">6511 − 6758 = ?</text>
    <text x="132" y="252" text-anchor="middle" class="inst-micro-ok">规则真值 GT = −247</text>
    <text x="132" y="267" text-anchor="middle" class="inst-micro-muted">策略模型 π_θ · G = 6</text>
    <circle cx="${originX}" cy="${originY}" r="5" class="inst-dot-q" />
  </g>

  <!-- 组均分水平虚线基准线（精确把 3 正 3 负隔开） -->
  <line x1="430" y1="${meanY}" x2="1158" y2="${meanY}" class="inst-mean-line" stroke-dasharray="4 4" />
  <rect x="734" y="${meanY - 10}" width="126" height="20" rx="2" class="inst-pill-bg" />
  <text x="797" y="${meanY + 3.5}" text-anchor="middle" class="inst-micro-muted">μ = +0.50 · σ = 1.71</text>

  <!-- ② 1→6 桑基分叉 + ③ 轨迹卡 + ④ 优劣双向优势条 -->
  ${GRPO_ROWS.map((row, i) => {
    const y = rowYs[i];
    const isDim = hoverRow !== null && hoverRow !== i;
    const op = isDim ? '0.24' : '1';
    const dFan = `M ${originX} ${originY} C 314 ${originY}, 346 ${y}, ${midX} ${y}`;
    const barCenter = 964;
    const halfW = (Math.abs(row.adv) / 1.55) * 74;
    const bx = row.pos ? barCenter : barCenter - halfW;
    const dBack = `M 852 ${y} L 876 ${y}`;
    return `<g class="inst-grpo-row" data-inst-grpo="${i}" opacity="${op}">
      <path d="${dFan}" fill="none" class="${row.pos ? 'inst-sankey-pos' : 'inst-sankey-neg'}" stroke-width="${row.w}" stroke-opacity="${row.pos ? '0.68' : '0.45'}" ${row.pos ? `data-pulse-path="grpo-${i}"` : ''} />
      <rect x="${midX}" y="${y - 16}" width="414" height="32" rx="3" class="${row.pos ? 'inst-grpo-box-pos' : 'inst-grpo-box-neg'}" />
      <text x="${midX + 10}" y="${y + 4}" class="inst-cand-id">${row.no}</text>
      <text x="${midX + 36}" y="${y + 4}" class="inst-grpo-txt">${esc(row.label)}</text>
      <text x="${midX + 344}" y="${y + 4}" text-anchor="end" class="inst-cand-id">r=${esc(row.r.trim())}</text>
      <text x="${midX + 404}" y="${y + 4}" text-anchor="end" class="${row.pos ? 'inst-micro-ok-bold' : 'inst-micro-warm-bold'}">${row.adv > 0 ? '+' : ''}${row.adv.toFixed(2)}</text>

      <path d="${dBack}" fill="none" class="${row.pos ? 'inst-sankey-pos' : 'inst-sankey-neg'}" stroke-width="1.2" />
      <rect x="${barCenter - 78}" y="${y - 5.5}" width="156" height="11" rx="1.5" class="inst-bar-bg" />
      <line x1="${barCenter}" y1="${y - 9}" x2="${barCenter}" y2="${y + 9}" class="inst-zero-tick" />
      <rect x="${bx.toFixed(1)}" y="${y - 5.5}" width="${halfW.toFixed(1)}" height="11" rx="1.5" class="${row.pos ? 'inst-bar-top' : 'inst-bar-warm'}" />
      <text x="1152" y="${y + 4}" text-anchor="end" class="${row.pos ? 'inst-micro-ok-bold' : 'inst-micro-warm-bold'}">${row.act}</text>
    </g>`;
  }).join('')}

  <text x="38" y="382" class="inst-micro-muted">悬停任意轨迹可单独聚焦 · unbiased=False（与 trainer/train_grpo.py 源码一致）</text>
  <g class="inst-pulses" data-inst-pulses aria-hidden="true"></g>`;
}

// =========================================================================
// Mode 4: QWEN4 3:1 — 30 刻度点 + 展开 1 完整周期 + 10 QSA 弧 + 256→8 负载扇形
// =========================================================================
function buildQwen4Svg(state) {
  const route = QWEN4_ROUTES[state.routeIdx];
  const activeMap = new Map(route.experts.map(e => [e.idx, e.w]));

  // 40 层周期脊柱 (x: 48..770, y = 262)
  const railX0 = 50;
  const railStep = 18.2; // 39 * 18.2 = 709.8 -> 759.8
  const railY = 262;
  const layerX = i => railX0 + i * railStep;

  // 10 条 QSA 长距稀疏跳跃弧（L4, L8, L12, ..., L40）
  const qsaIndices = Array.from({ length: 10 }, (_, k) => k * 4 + 3);
  const qsaArcs = [];
  for (let k = 0; k < qsaIndices.length; k += 1) {
    const xTo = layerX(qsaIndices[k]);
    if (k > 0) {
      const xFrom = layerX(qsaIndices[k - 1]);
      const d = `M ${xFrom.toFixed(1)} ${railY - 8} Q ${((xFrom + xTo) / 2).toFixed(1)} ${railY - 52}, ${xTo.toFixed(1)} ${railY - 8}`;
      qsaArcs.push(`<path d="${d}" fill="none" class="inst-qsa-arc" stroke-width="1.35" />`);
    }
    // 跨 3 周期的远程 1M 稀疏检索大弧（3 条示意，避免糊成一团）
    if (k >= 3 && k % 3 === 0) {
      const xFar = layerX(qsaIndices[k - 3]);
      const dFar = `M ${xFar.toFixed(1)} ${railY - 10} Q ${((xFar + xTo) / 2).toFixed(1)} ${railY - 98}, ${xTo.toFixed(1)} ${railY - 10}`;
      qsaArcs.push(`<path d="${dFar}" fill="none" class="inst-qsa-arc-far" stroke-dasharray="4 3" data-pulse-path="qsa-${k}" />`);
    }
  }

  // 右侧 16×16 = 256 专家点阵 (x: 966..1158, y: 112..304)
  const gridX = 970;
  const gridY = 114;
  const step = 11.8;
  const tokSrcX = 838;
  const tokSrcY = 208;

  const expertDots = [];
  for (let i = 0; i < 256; i += 1) {
    const col = i % 16;
    const row = Math.floor(i / 16);
    const ex = gridX + col * step;
    const ey = gridY + row * step;
    const w = activeMap.get(i);
    if (w) {
      expertDots.push(`<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${(3.2 + w * 9).toFixed(1)}" class="inst-exp-on"><title>Expert #${i} · gate=${(w * 100).toFixed(0)}%</title></circle>`);
    } else {
      expertDots.push(`<rect x="${(ex - 2.2).toFixed(1)}" y="${(ey - 2.2).toFixed(1)}" width="4.4" height="4.4" rx="0.8" class="inst-exp-off" />`);
    }
  }

  // 仅画 8 条路由扇形束（线宽 ∝ gate 权重）+ 1 条共享专家常驻轨
  const routeBeams = route.experts.map((e, k) => {
    const col = e.idx % 16;
    const row = Math.floor(e.idx / 16);
    const ex = gridX + col * step;
    const ey = gridY + row * step;
    const sw = 0.8 + e.w * 11;
    const d = `M ${tokSrcX} ${tokSrcY} C ${tokSrcX + 58} ${tokSrcY}, ${ex - 48} ${ey}, ${ex - 3} ${ey}`;
    return `<path d="${d}" fill="none" class="inst-moe-beam" stroke-width="${sw.toFixed(2)}" stroke-opacity="${(0.42 + e.w * 2.2).toFixed(2)}" ${k < 3 ? `data-pulse-path="moe-${k}"` : ''} />`;
  }).join('');

  return `${sharedDefsMarkup()}
  ${plateChrome(MODE_META.qwen4.fig, MODE_META.qwen4.sub, [784])}

  <!-- 栏头 -->
  <text x="42"  y="68" class="inst-col-no">01 40 层大脑：3 层速读 + 1 层精读（重复 ×10 组）</text>
  <text x="802" y="68" class="inst-col-no">02 专家分工（256 位只请 8 位）</text>

  <!-- 顶部放大镜：展开 1 个完整 4 层周期 (L1–L4) -->
  <g transform="translate(50, 82)">
    <rect x="0" y="0" width="336" height="66" rx="3" class="inst-zoom-box" />
    <text x="12" y="17" class="inst-micro-muted">放大 1 个完整周期（重复 ×10 组 = 40 层）</text>
    ${[1, 2, 3, 4].map((lv, idx) => {
      const bx = 12 + idx * 79;
      const isQ = lv === 4;
      const isEng = lv === 2;
      return `<g>
        <rect x="${bx}" y="26" width="71" height="29" rx="2.5" class="${isQ ? 'inst-z-qsa' : 'inst-z-dlt'} ${isEng ? 'is-eng' : ''}" />
        <text x="${bx + 35.5}" y="39" text-anchor="middle" class="inst-z-lbl">L${lv} ${isQ ? 'QSA' : 'Delta'}</text>
        <text x="${bx + 35.5}" y="50" text-anchor="middle" class="inst-micro-muted">${isQ ? '稀疏检索' : isEng ? '+Engram' : 'O(1)状态'}</text>
      </g>`;
    }).join('')}
  </g>
  <!-- 放大镜虚线引线到 L1..L4 -->
  <line x1="50"  y1="148" x2="${layerX(0)}" y2="${railY - 12}" class="inst-zoom-ray" stroke-dasharray="2 3" />
  <line x1="386" y1="148" x2="${layerX(3)}" y2="${railY - 12}" class="inst-zoom-ray" stroke-dasharray="2 3" />

  <!-- 右上核心规格印章 -->
  <g transform="translate(422, 86)">
    <text x="0"   y="12" class="inst-micro-muted">总参数</text><text x="0"   y="30" class="inst-kpi-big">35B</text>
    <text x="82"  y="12" class="inst-micro-muted">单次激活</text><text x="82"  y="30" class="inst-kpi-ok">3.8B</text>
    <text x="172" y="12" class="inst-micro-muted">上下文</text><text x="172" y="30" class="inst-kpi-big">1M</text>
    <text x="250" y="12" class="inst-micro-muted">KV 节省</text><text x="250" y="30" class="inst-kpi-warm">≈75%</text>
  </g>

  <!-- 10 条 QSA 弧 + 主干残差脊柱 -->
  ${qsaArcs.join('')}
  <line x1="${railX0}" y1="${railY}" x2="${layerX(39)}" y2="${railY}" class="inst-q4-rail" data-pulse-path="q4-rail" />

  <!-- 40 层刻度点：30 个紧凑青色刻度 + 10 个琥珀 QSA 菱形 -->
  ${Array.from({ length: 40 }, (_, i) => {
    const x = layerX(i);
    const isQ = (i + 1) % 4 === 0;
    const isEng = i === 1;
    if (isQ) {
      return `<g>
        <polygon points="${x},${railY - 7} ${x + 5.5},${railY} ${x},${railY + 7} ${x - 5.5},${railY}" class="inst-qsa-dia" />
        <text x="${x}" y="${railY + 21}" text-anchor="middle" class="inst-q-lbl">L${i + 1}</text>
      </g>`;
    }
    return `<g>
      <line x1="${x}" y1="${railY - (isEng ? 11 : 5)}" x2="${x}" y2="${railY + (isEng ? 11 : 5)}" class="${isEng ? 'inst-eng-tick' : 'inst-dlt-tick'}" />
      ${isEng ? `<circle cx="${x}" cy="${railY}" r="4.2" class="inst-dot-ok" />` : ''}
    </g>`;
  }).join('')}

  <!-- L2 Engram ~20.5B 静态 N-gram 记忆表抽头 -->
  <g>
    <line x1="${layerX(1)}" y1="${railY + 11}" x2="${layerX(1)}" y2="314" class="inst-eng-drop" marker-end="url(#inst-arr-ok)" />
    <rect x="44" y="316" width="268" height="44" rx="3" class="inst-eng-box" />
    <text x="58" y="334" class="inst-micro-ok-bold">L2 Engram 静态 N-gram 表 · ~20.5B</text>
    <text x="58" y="349" class="inst-micro-muted">O(1) 实体查表 · 可卸载至主机内存省显存</text>
  </g>

  <!-- 脊柱图例 -->
  <g transform="translate(348, 332)">
    <line x1="0" y1="0" x2="0" y2="10" class="inst-dlt-tick" /><text x="8" y="9" class="inst-micro-muted">DeltaNet ×30（定长）</text>
    <polygon points="154,0 159,5 154,10 149,5" class="inst-qsa-dia" /><text x="166" y="9" class="inst-micro-muted">QSA ×10（稀疏检索）</text>
    <text x="296" y="9" class="inst-micro-muted">MTP 原生多词预测</text>
  </g>

  <!-- ② 右侧：当前 Token → 8 束路由扇形 → 256 专家点阵 -->
  <g class="inst-moe-zone">
    ${routeBeams}
    <!-- 1 条共享专家常驻直通线 -->
    <path d="M ${tokSrcX} ${tokSrcY + 26} C ${tokSrcX + 52} 336, 916 336, 970 336" fill="none" class="inst-shared-rail" stroke-dasharray="3 3" />
    <rect x="970" y="324" width="178" height="24" rx="2.5" class="inst-z-dlt" />
    <text x="1059" y="339.5" text-anchor="middle" class="inst-z-lbl">+ 1 个共享专家（100% 常驻）</text>

    <!-- 256 专家 16×16 矩阵 -->
    <rect x="${gridX - 8}" y="${gridY - 8}" width="194" height="194" rx="3" class="inst-moe-frame" />
    ${expertDots.join('')}
    <text x="${gridX - 8}" y="${gridY - 14}" class="inst-micro-muted">256 路由专家 · 线宽 ∝ gate 权重</text>

    <!-- 可点击换词的 Token 印模 -->
    <g class="inst-clickable" data-inst-reroute role="button" tabindex="0" aria-label="切换 Token 重新路由专家">
      <rect x="798" y="168" width="78" height="80" rx="4" class="inst-die-outer" />
      <rect x="802" y="172" width="70" height="72" rx="2" class="inst-die-inner" />
      <text x="837" y="188" text-anchor="middle" class="inst-micro-accent">TOKEN</text>
      <text x="837" y="214" text-anchor="middle" class="inst-moe-tok">${esc(route.token)}</text>
      <text x="837" y="232" text-anchor="middle" class="inst-micro-ok">点击重路由 ↻</text>
    </g>
    <text x="802" y="370" class="inst-micro-muted">路由偏好：${esc(route.domain)} · 激活率 10.9%</text>
  </g>

  <g class="inst-pulses" data-inst-pulses aria-hidden="true"></g>`;
}

// =========================================================================
// Public Markup & Mount Controller
// =========================================================================
export function neuralSceneMarkup() {
  return `<section class="inst-shell has-reg-marks" aria-label="交互式大模型全景铜版仪器" data-mode="pretrain">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="仪器拓扑模式">
        ${Object.entries(MODE_META).map(([id, m], idx) =>
          `<button type="button" role="tab" data-inst-mode="${id}" aria-selected="${idx === 0}">${esc(m.label)}</button>`
        ).join('')}
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-ctx-ctrls" data-inst-ctx></div>
        <button type="button" class="inst-icon-toggle" data-inst-pause aria-pressed="false" title="暂停/继续信号脉冲">
          <span data-inst-pause-icon>⏸</span><span data-inst-pause-txt>脉冲</span>
        </button>
      </div>
    </div>

    <div class="inst-scroll-wrap">
      <div class="inst-scroll-frame" data-inst-scroll>
        <svg class="inst-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="MiniMind 交互式全景数据流图" data-inst-svg></svg>
      </div>
      <div class="inst-mobile-hint" aria-hidden="true">← 左右滑动查看完整 6 段全景仪器 →</div>
    </div>

    <div class="inst-console" data-inst-console></div>

    <div data-inst-outcome></div>

    <div class="inst-colophon">
      <span class="inst-honest-note">Token ID / 字节实测自 <code>model/tokenizer.json</code>（V=6,400），SFT 占比与 RLVR 题来自 Colab T4 实测；Attention 与 logits 为<strong>教学校准示意值</strong>。</span>
      <div class="inst-colophon-links">
        <a data-inst-src href="#/source/model/model_minimind.py?line=128">model_minimind.py:128 ↗</a>
        <a data-inst-lab href="#/lab/training">深入训练闭环实验 →</a>
      </div>
    </div>
  </section>`;
}

export function mountNeuralScene(container) {
  const shell = container?.matches?.('.inst-shell') ? container : container?.querySelector('.inst-shell');
  if (!shell) return () => {};

  const svg = shell.querySelector('[data-inst-svg]');
  const ctxEl = shell.querySelector('[data-inst-ctx]');
  const consoleEl = shell.querySelector('[data-inst-console]');
  const outcomeEl = shell.querySelector('[data-inst-outcome]');
  const pauseBtn = shell.querySelector('[data-inst-pause]');
  const pauseIcon = shell.querySelector('[data-inst-pause-icon]');
  const pauseTxt = shell.querySelector('[data-inst-pause-txt]');
  const srcLink = shell.querySelector('[data-inst-src]');
  const labLink = shell.querySelector('[data-inst-lab]');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches;
  let rafId = 0;
  let flyRaf = 0;
  let lastTs = 0;
  let phase = 0;

  const state = {
    mode: 'pretrain',
    sampleIdx: 0,
    tokens: SAMPLES[0].tokens.map(t => ({ ...t })),
    nodeKey: SAMPLES[0].key,
    genCount: 0,
    temp: 0.8,
    hoverTok: null,
    hoverLayer: null,
    sftFilter: 'both',
    hoverGrpo: null,
    routeIdx: 0,
  };

  let activePulses = [];

  function syncPauseUi() {
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseIcon.textContent = paused ? '▶' : '⏸';
    pauseTxt.textContent = paused ? '继续' : '脉冲';
  }

  function buildContextControls() {
    if (state.mode === 'pretrain') {
      ctxEl.innerHTML = `<div class="inst-seg" role="group" aria-label="示例句子">
        ${SAMPLES.map((s, i) => `<button type="button" data-inst-sample="${i}" aria-pressed="${i === state.sampleIdx}">${esc(s.label)}</button>`).join('')}
      </div>`;
    } else if (state.mode === 'sft') {
      ctxEl.innerHTML = `<div class="inst-seg" role="group" aria-label="SFT 流向筛选">
        <button type="button" data-sft-filter="both" aria-pressed="${state.sftFilter === 'both'}">读写对照</button>
        <button type="button" data-sft-filter="fwd" aria-pressed="${state.sftFilter === 'fwd'}">只看读题</button>
        <button type="button" data-sft-filter="bwd" aria-pressed="${state.sftFilter === 'bwd'}">只看改错</button>
      </div>`;
    } else if (state.mode === 'qwen4') {
      ctxEl.innerHTML = `<button type="button" class="inst-action-chip" data-inst-reroute>换词重路由 ↻</button>`;
    } else {
      ctxEl.innerHTML = `<span class="inst-meta-pill">组内互比 · 省掉单独裁判模型</span>`;
    }
  }

  function buildConsoleBar() {
    if (state.mode === 'pretrain') {
      const node = TREE_NODES[state.nodeKey] || TREE_NODES.capital;
      const { entropy } = computeSoftmax(node.cands, state.temp);
      const baseLen = SAMPLES[state.sampleIdx].tokens.length;
      const tempMood = state.temp <= 0.35 ? '确定 / 贪心' : state.temp <= 1.1 ? '均衡采样' : '高熵 / 发散';
      const canGen = state.genCount < MAX_GEN;
      consoleEl.innerHTML = `<div class="inst-console-pretrain">
        <label class="inst-temp-ctrl">
          <span>温度 <code>T</code></span>
          <input type="range" min="0.1" max="2.0" step="0.05" value="${state.temp.toFixed(2)}" data-inst-temp aria-label="Softmax 采样温度 T" />
          <strong data-inst-tval>${state.temp.toFixed(2)}</strong>
          <small data-inst-tmood>${tempMood} · H=${entropy.toFixed(2)} bit</small>
        </label>
        <div class="inst-seq-strip" aria-live="polite">
          <span class="inst-seq-lbl">当前序列</span>
          <div class="inst-seq-words">${state.tokens.map((t, i) => `<span class="${i >= baseLen ? 'is-new' : ''}">${esc(t.text)}</span>`).join('')}</div>
        </div>
        <div class="inst-seq-btns">
          <button type="button" class="inst-btn-step" data-inst-step ${canGen ? '' : 'disabled'}>↻ 续写一词</button>
          <button type="button" class="inst-btn-reset" data-inst-reset ${state.genCount === 0 ? 'disabled' : ''}>重置</button>
        </div>
      </div>`;
    } else if (state.mode === 'sft') {
      consoleEl.innerHTML = `<div class="inst-console-note">
        <strong>为什么提问要标 <code>−100</code>？</strong>
        <span>PyTorch 交叉熵默认 <code>ignore_index=-100</code>。前向读题时照常看完提问，反向改错则在屏蔽线处把提问段梯度归零，只逼模型学好回答（含停笔符 <code>&lt;|im_end|&gt;</code>）。</span>
      </div>`;
    } else if (state.mode === 'rlhf') {
      consoleEl.innerHTML = `<div class="inst-console-note">
        <strong>怎么判断 6 份草稿谁好谁差？</strong>
        <span>对同一道题一次生成 <code>G=6</code> 份回答，用这组平均分 <code>μ</code> 当及格线：高于均分（绿，线更粗）提高概率，低于均分（橙）压低概率；上方 <code>π_ref</code> 牵引线防止为了刷分乱说话。</span>
      </div>`;
    } else {
      consoleEl.innerHTML = `<div class="inst-console-note">
        <strong>1M 上下文为什么不爆显存？</strong>
        <span>每 4 层只有 1 层 <code>QSA</code> 需要 KV Cache，其余 3 层 <code>GatedDeltaNet</code> 维护固定大小状态矩阵；<code>L2 Engram</code> 查表可卸载到内存，每次前向 256 专家仅唤醒 8 个。</span>
      </div>`;
    }
  }

  function setupPulses() {
    const layer = svg.querySelector('[data-inst-pulses]');
    activePulses = [];
    if (!layer) return;
    layer.innerHTML = '';

    const defs = [
      { sel: '[data-pulse-path="bridge"]', color: 'var(--accent)', r: 3.2, speed: 0.48, count: 1 },
      { sel: '[data-pulse-path="spine"]',  color: 'var(--accent-ok)', r: 3.4, speed: 0.34, count: 2 },
      { sel: '[data-pulse-path="fan"]',    color: 'var(--accent-ok)', r: 2.8, speed: 0.44, count: 1 },
      { sel: '[data-pulse-path="return"]', color: 'var(--accent)', r: 2.9, speed: 0.14, count: 1 },
      { sel: '[data-pulse-path="sft-fwd"]', color: 'var(--accent)', r: 3.4, speed: 0.24, count: 3 },
      { sel: '[data-pulse-path="sft-bwd"]', color: 'var(--accent-warm)', r: 3.6, speed: 0.36, count: 2, impact: true },
      { sel: '[data-pulse-path^="grpo-"]', color: 'var(--accent-ok)', r: 2.7, speed: 0.30, count: 1 },
      { sel: '[data-pulse-path="q4-rail"]', color: 'var(--accent)', r: 3.1, speed: 0.22, count: 2 },
      { sel: '[data-pulse-path^="qsa-"]',  color: 'var(--accent-warm)', r: 2.6, speed: 0.28, count: 1 },
      { sel: '[data-pulse-path^="moe-"]',  color: 'var(--accent-ok)', r: 2.5, speed: 0.35, count: 1 },
    ];

    for (const def of defs) {
      const paths = [...svg.querySelectorAll(def.sel)];
      paths.forEach((pathEl, pIdx) => {
        let len = 0;
        try { len = pathEl.getTotalLength(); } catch { return; }
        if (!len) return;
        for (let c = 0; c < def.count; c += 1) {
          const dot = document.createElementNS(SVG_NS, 'circle');
          dot.setAttribute('r', String(def.r));
          dot.setAttribute('fill', def.color);
          dot.setAttribute('opacity', '0');
          dot.classList.add('inst-pulse-dot');
          layer.append(dot);
          activePulses.push({
            pathEl,
            len,
            dot,
            speed: def.speed,
            offset: (c / def.count + pIdx * 0.27) % 1,
            impact: Boolean(def.impact),
          });
        }
      });
    }
  }

  function renderSvg() {
    if (state.mode === 'pretrain') svg.innerHTML = buildPretrainSvg(state);
    else if (state.mode === 'sft') svg.innerHTML = buildSftSvg(state);
    else if (state.mode === 'rlhf') svg.innerHTML = buildGrpoSvg(state);
    else svg.innerHTML = buildQwen4Svg(state);
    setupPulses();
  }

  function renderAll() {
    const meta = MODE_META[state.mode];
    shell.dataset.mode = state.mode;
    shell.querySelectorAll('[data-inst-mode]').forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.instMode === state.mode));
    });
    srcLink.href = `#/source/${encodeURI(meta.source)}?line=${meta.line}`;
    srcLink.textContent = `${meta.source.split('/').pop()}:${meta.line} ↗`;
    labLink.href = meta.lab;
    labLink.textContent = `深入${meta.labName} →`;
    buildContextControls();
    buildConsoleBar();
    if (outcomeEl) outcomeEl.innerHTML = renderOutcomeCardMarkup(HERO_OUTCOMES[state.mode], 'hero');
    renderSvg();
  }

  // 点击候选词：沿顶部自回归大弧飞行一个活字牌回到左侧入口，再追加 token！
  function pickCandidate(candIdx) {
    if (state.mode !== 'pretrain' || state.genCount >= MAX_GEN) return;
    const node = TREE_NODES[state.nodeKey] || TREE_NODES.capital;
    const cand = node.cands[candIdx];
    if (!cand) return;

    const commit = () => {
      state.tokens.push({ text: cand.text, id: cand.id, hex: cand.hex });
      state.nodeKey = cand.next;
      state.genCount += 1;
      state.hoverTok = null;
      buildConsoleBar();
      renderSvg();
    };

    if (reduced.matches) {
      commit();
      return;
    }

    const retPath = svg.querySelector('[data-pulse-path="return"]');
    const flyLayer = svg.querySelector('[data-inst-fly]');
    if (!retPath || !flyLayer) {
      commit();
      return;
    }

    if (flyRaf) cancelAnimationFrame(flyRaf);
    const totalLen = retPath.getTotalLength();
    flyLayer.innerHTML = `<g class="inst-flying-pill">
      <rect x="-28" y="-14" width="56" height="28" rx="4" />
      <text x="0" y="4.5" text-anchor="middle">${esc(cand.text)}</text>
    </g>`;
    const pill = flyLayer.firstElementChild;
    const t0 = performance.now();
    const dur = 560;

    function stepFly(now) {
      if (!shell.isConnected || state.mode !== 'pretrain') return;
      const u = Math.min(1, (now - t0) / dur);
      const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const pt = retPath.getPointAtLength(ease * totalLen);
      pill.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
      if (u < 1) {
        flyRaf = requestAnimationFrame(stepFly);
      } else {
        flyRaf = 0;
        commit();
      }
    }
    flyRaf = requestAnimationFrame(stepFly);
  }

  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (!shell.isConnected || document.hidden) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (paused) {
      for (const p of activePulses) p.dot.setAttribute('opacity', '0');
      return;
    }

    phase += dt;
    let impactStrength = 0;
    for (const p of activePulses) {
      const t = (phase * p.speed + p.offset) % 1;
      const pt = p.pathEl.getPointAtLength(t * p.len);
      p.dot.setAttribute('cx', pt.x.toFixed(1));
      p.dot.setAttribute('cy', pt.y.toFixed(1));
      const fade = Math.min(1, t * 7, (1 - t) * 7);
      p.dot.setAttribute('opacity', (fade * 0.92).toFixed(2));
      if (p.impact && t > 0.86) {
        impactStrength = Math.max(impactStrength, 1 - (t - 0.86) / 0.14);
      }
    }

    const impactEl = svg.querySelector('[data-sft-impact]');
    if (impactEl) {
      const ring = impactEl.querySelector('.inst-impact-ring');
      const s = 1 + (1 - impactStrength) * 1.4;
      impactEl.setAttribute('opacity', impactStrength > 0.02 ? (impactStrength * 0.95).toFixed(2) : '0');
      if (ring) ring.setAttribute('r', (4 + (1 - impactStrength) * 12).toFixed(1));
      void s;
    }
  }

  function resetSample(idx) {
    state.sampleIdx = idx;
    state.tokens = SAMPLES[idx].tokens.map(t => ({ ...t }));
    state.nodeKey = SAMPLES[idx].key;
    state.genCount = 0;
    state.hoverTok = null;
    state.hoverLayer = null;
    buildContextControls();
    buildConsoleBar();
    if (outcomeEl) outcomeEl.innerHTML = renderOutcomeCardMarkup(HERO_OUTCOMES[state.mode], 'hero');
    renderSvg();
  }

  function onClick(e) {
    const modeBtn = e.target.closest('[data-inst-mode]');
    if (modeBtn) {
      if (flyRaf) { cancelAnimationFrame(flyRaf); flyRaf = 0; }
      state.mode = modeBtn.dataset.instMode;
      state.hoverTok = null;
      state.hoverLayer = null;
      state.hoverGrpo = null;
      renderAll();
      return;
    }
    const sampleBtn = e.target.closest('[data-inst-sample]');
    if (sampleBtn) {
      resetSample(Number(sampleBtn.dataset.instSample));
      return;
    }
    const sftBtn = e.target.closest('[data-sft-filter]');
    if (sftBtn) {
      state.sftFilter = sftBtn.dataset.sftFilter;
      buildContextControls();
      renderSvg();
      return;
    }
    if (e.target.closest('[data-inst-reroute]')) {
      state.routeIdx = (state.routeIdx + 1) % QWEN4_ROUTES.length;
      renderSvg();
      return;
    }
    if (e.target.closest('[data-inst-pause]')) {
      paused = !paused;
      syncPauseUi();
      return;
    }
    if (e.target.closest('[data-inst-reset]')) {
      resetSample(state.sampleIdx);
      return;
    }
    if (e.target.closest('[data-inst-step]')) {
      const node = TREE_NODES[state.nodeKey] || TREE_NODES.capital;
      const { probs } = computeSoftmax(node.cands, state.temp);
      pickCandidate(probs.indexOf(Math.max(...probs)));
      return;
    }
    const pick = e.target.closest('[data-inst-pick]');
    if (pick) {
      pickCandidate(Number(pick.dataset.instPick));
    }
  }

  function onInput(e) {
    const slider = e.target.closest('[data-inst-temp]');
    if (!slider) return;
    state.temp = Number(slider.value);
    const node = TREE_NODES[state.nodeKey] || TREE_NODES.capital;
    const { entropy } = computeSoftmax(node.cands, state.temp);
    const tval = consoleEl.querySelector('[data-inst-tval]');
    const tmood = consoleEl.querySelector('[data-inst-tmood]');
    if (tval) tval.textContent = state.temp.toFixed(2);
    if (tmood) {
      const mood = state.temp <= 0.35 ? '确定 / 贪心' : state.temp <= 1.1 ? '均衡采样' : '高熵 / 发散';
      tmood.textContent = `${mood} · H=${entropy.toFixed(2)} bit`;
    }
    renderSvg();
  }

  function onPointerOver(e) {
    if (state.mode === 'pretrain') {
      const tokEl = e.target.closest('[data-inst-tok]');
      if (tokEl) {
        const idx = Number(tokEl.dataset.instTok);
        if (state.hoverTok !== idx || state.hoverLayer !== null) {
          state.hoverTok = idx;
          state.hoverLayer = null;
          renderSvg();
        }
        return;
      }
      const layEl = e.target.closest('[data-inst-layer]');
      if (layEl) {
        const idx = Number(layEl.dataset.instLayer);
        if (state.hoverLayer !== idx || state.hoverTok !== null) {
          state.hoverLayer = idx;
          state.hoverTok = null;
          renderSvg();
        }
        return;
      }
      if (state.hoverTok !== null || state.hoverLayer !== null) {
        state.hoverTok = null;
        state.hoverLayer = null;
        renderSvg();
      }
    } else if (state.mode === 'rlhf') {
      const rowEl = e.target.closest('[data-inst-grpo]');
      if (rowEl) {
        const idx = Number(rowEl.dataset.instGrpo);
        if (state.hoverGrpo !== idx) { state.hoverGrpo = idx; renderSvg(); }
      } else if (state.hoverGrpo !== null) {
        state.hoverGrpo = null;
        renderSvg();
      }
    }
  }

  function onPointerLeave() {
    if (state.hoverTok !== null || state.hoverLayer !== null || state.hoverGrpo !== null) {
      state.hoverTok = null;
      state.hoverLayer = null;
      state.hoverGrpo = null;
      renderSvg();
    }
  }

  function onKeyDown(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const pick = e.target.closest('[data-inst-pick]');
    if (pick) { e.preventDefault(); pickCandidate(Number(pick.dataset.instPick)); return; }
    if (e.target.closest('[data-inst-reroute]')) {
      e.preventDefault();
      state.routeIdx = (state.routeIdx + 1) % QWEN4_ROUTES.length;
      renderSvg();
      return;
    }
    const tok = e.target.closest('[data-inst-tok]');
    if (tok) {
      e.preventDefault();
      const idx = Number(tok.dataset.instTok);
      state.hoverTok = state.hoverTok === idx ? null : idx;
      renderSvg();
    }
  }

  syncPauseUi();
  renderAll();
  shell.addEventListener('click', onClick);
  shell.addEventListener('input', onInput);
  svg.addEventListener('pointerover', onPointerOver);
  svg.addEventListener('pointerleave', onPointerLeave);
  svg.addEventListener('keydown', onKeyDown);
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    if (flyRaf) cancelAnimationFrame(flyRaf);
    shell.removeEventListener('click', onClick);
    shell.removeEventListener('input', onInput);
    svg.removeEventListener('pointerover', onPointerOver);
    svg.removeEventListener('pointerleave', onPointerLeave);
    svg.removeEventListener('keydown', onKeyDown);
  };
}
