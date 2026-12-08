// 原笔记保持只读不改；构建期合入 extra-chapters/*.md（RLHF / Qwen4 / Colab / vLLM 推理），并复制教学素材与核心 Python 源码。
import { readFile, writeFile, mkdir, cp, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = path.join(root, 'learning-site');
const raw = await readFile(path.join(root, '学习笔记.md'), 'utf8');
const notes = raw.replaceAll('/Users/guchuan/DevCodes/minimind/', '').replaceAll('/Users/guchuan/DevCodes/', '/path/to/');

const groups = [
  { id: 'tokens', number: '01', title: '文字如何变成 Token', short: '起步与词表', description: '从 UTF-8 字节与 ByteLevel BPE 出发，读懂模型的第一种语言。', icon: 'type' },
  { id: 'pretrain', number: '02', title: '模型怎样学会预测', short: '预训练', description: '走过一次前向传播，看交叉熵与梯度如何改写参数。', icon: 'layers' },
  { id: 'sft', number: '03', title: '从续写到对话助手', short: 'SFT 与工具', description: '用角色模板、示范对话与 -100 掩码，教模型只学回答。', icon: 'chat' },
  { id: 'rlhf', number: '04', title: 'RLHF 与后训练全家桶', short: 'RLHF · 对齐', description: 'PPO、DPO、GRPO、CISPO、蒸馏与 Agentic RL 逐行拆解。', icon: 'spark' },
  { id: 'qwen', number: '05', title: '2026-12 前沿开源全景', short: '前沿 · 千问4', description: 'Qwen4、Kimi K3.1、DeepSeek V4.1、GLM-5.3 与 GSPO 全拆解。', icon: 'orbit' },
  { id: 'colab', number: '06', title: 'Colab 真实训练实录', short: '实训报告', description: '调用 Google Colab GPU 跑通四阶段真实训练曲线与复盘。', icon: 'gpu' },
  { id: 'inference', number: '07', title: '推理引擎与 vLLM 原理', short: '推理 · vLLM', description: '模型文件、vLLM 加载与显存拆解、Prefill/Decode、无状态 Session 与 PagedAttention。', icon: 'server' },
  { id: 'reference', number: '08', title: '能力与资料索引', short: '拓展阅读', description: '词表调研、训练路线与能力评估的补充笔记。', icon: 'book' },
];

const lessons = [];
let current = null;
let top = 0;
let fence = null;

function flush() {
  if (current) {
    current.markdown = current.lines.join('\n').trim();
    current.minutes = Math.max(2, Math.ceil(current.markdown.replace(/```[\s\S]*?```/g, '').length / 600));
    delete current.lines;
    lessons.push(current);
  }
}

for (const line of notes.split('\n')) {
  const marker = line.match(/^\s*(`{3,}|~{3,})/);
  if (marker) { if (!fence) fence = marker[1][0]; else if (marker[1][0] === fence) fence = null; }
  const main = !fence && line.match(/^## (\d+)\. (.+)$/);
  const sub = !fence && line.match(/^### ((?:15|16|17|18)\.\d+) (.+)$/);
  if (main) {
    flush(); current = null; top = Number(main[1]);
    if (top <= 14) current = { id: `n-${top}`, number: main[1], title: main[2], group: top <= 8 || top === 11 ? 'tokens' : 'reference', origin: 'original', lines: [] };
    continue;
  }
  if (sub) {
    flush(); current = { id: `n-${sub[1].replace('.', '-')}`, number: sub[1], title: sub[2], group: ({ 15: 'pretrain', 16: 'reference', 17: 'sft', 18: 'qwen' })[top], origin: 'original', lines: [] };
    continue;
  }
  if (current) current.lines.push(line);
}
flush();

// 解析独立扩展章节（extra-chapters/*.md），不修改原 学习笔记.md
const extraSpecs = [
  { file: 'rlhf.md', group: 'rlhf', badge: 'V6 新增 · 2026-12' },
  { file: 'qwen4.md', group: 'qwen', badge: 'V6 新增 · 2026-12' },
  { file: 'colab.md', group: 'colab', badge: 'V6 实训 · 2026-12' },
  { file: 'vllm-inference.md', group: 'inference', badge: 'V6 新增 · 2026-12' },
];
for (const spec of extraSpecs) {
  const full = path.join(site, 'extra-chapters', spec.file);
  const text = await readFile(full, 'utf8');
  let efence = null;
  let item = null;
  const pushItem = () => {
    if (!item) return;
    item.markdown = item.lines.join('\n').replace(/\n---\s*$/, '').trim();
    item.minutes = Math.max(3, Math.ceil(item.markdown.replace(/```[\s\S]*?```/g, '').length / 560));
    delete item.lines;
    lessons.push(item);
  };
  for (const line of text.split('\n')) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (marker) { if (!efence) efence = marker[1][0]; else if (marker[1][0] === efence) efence = null; }
    const sub = !efence && line.match(/^### ((?:19|20|21|22)\.\d+) (.+)$/);
    if (sub) {
      pushItem();
      item = {
        id: `n-${sub[1].replace('.', '-')}`,
        number: sub[1],
        title: sub[2],
        group: spec.group,
        origin: 'v6',
        badge: spec.badge,
        lines: [],
      };
      continue;
    }
    if (item) item.lines.push(line);
  }
  pushItem();
}

if (lessons.length < 50 || new Set(lessons.map(l => l.id)).size !== lessons.length) {
  throw new Error(`章节解析异常: count=${lessons.length}`);
}

await mkdir(path.join(site, 'src'), { recursive: true });
await mkdir(path.join(site, 'public/source'), { recursive: true });
await mkdir(path.join(site, 'public/data'), { recursive: true });
await cp(path.join(root, 'notes_images'), path.join(site, 'public/notes_images'), { recursive: true });

// 复制 Colab 一键笔记本供站内下载
const nbSrc = path.join(root, 'scripts/minimind_v6_colab_train.ipynb');
try {
  await cp(nbSrc, path.join(site, 'public/data/minimind_v6_colab_train.ipynb'));
} catch { /* 可选文件 */ }

// 网页使用深色图纸，原 Markdown 的浅色 SVG 不改动；只重映射展示颜色。
for (const name of ['learn-training-loop.svg', 'learn-label-mask.svg', 'learn-kv-cache.svg']) {
  const file = path.join(site, 'public/notes_images', name);
  let svg = await readFile(file, 'utf8');
  await writeFile(file.replace(/\.svg$/, '.light.svg'), svg);
  svg = svg.replaceAll('fill="#173f35"', 'fill="#234037"')
    .replaceAll('fill:#173f35', 'fill:#e7f0ee')
    .replaceAll('fill="#ffffff"', 'fill="#122029"');
  const colors = { '#faf9f6': '#10171e', '#62766e': '#a2b7bf', '#d7e2dc': '#3b5058', '#2d8067': '#a3d278', '#e9f1eb': '#1a302b', '#dfeee3': '#243d2f', '#edf3ee': '#17282b', '#eeefec': '#1b252d', '#f6e2d8': '#423329', '#d97955': '#eea46e' };
  for (const [from, to] of Object.entries(colors)) svg = svg.replaceAll(from, to);
  await writeFile(file, svg);
}

// 复制核心纯文本 Python 源码，不包含数据集、权重或环境配置。
const sourceMeta = {
  'model/model_minimind.py': { group: 'model', summary: 'MiniMind-3 核心架构（RMSNorm、YaRN RoPE、GQA、QK-Norm、MoE 与 generate 采样）', tag: '已同步 · #907 #912' },
  'model/model_lora.py': { group: 'model', summary: 'LoRA 低秩适配器注入、alpha/rank 缩放、保存与 FP32 累加合并', tag: '已同步 · #899 #919' },
  'dataset/lm_dataset.py': { group: 'dataset', summary: 'Pretrain / SFT / DPO / RLHF 数据集加载与 <think> 空标签后处理', tag: '已同步 · #829' },
  'trainer/trainer_utils.py': { group: 'trainer', summary: 'get_lr（含 warmup_ratio）、resolve_dtype、DDP 初始化与 FP32 续训检查点', tag: '已同步 · #866 #960' },
  'trainer/train_tokenizer.py': { group: 'trainer', summary: 'ByteLevel BPE 分词器训练脚本（保留本机 153 行逐行中文学习注释）', tag: '本机注释版', localAnnotated: true },
  'trainer/train_pretrain.py': { group: 'trainer', summary: '从零预训练主循环（混合精度、梯度累积、残余梯度更新与 warmup）', tag: '已同步 · #868 #960' },
  'trainer/train_full_sft.py': { group: 'trainer', summary: '全参监督微调（对话模板与 assistant 区域 loss mask）', tag: '已同步 · #868 #960' },
  'trainer/train_lora.py': { group: 'trainer', summary: 'LoRA 参数高效微调（支持自定义 rank 与 alpha）', tag: '已同步 · #894 #899' },
  'trainer/train_dpo.py': { group: 'trainer', summary: '直接偏好优化（DPO）对齐训练与参考模型 log-prob 对比', tag: '已同步' },
  'trainer/train_ppo.py': { group: 'trainer', summary: 'PPO 强化学习（Actor-Critic 双网络与 GAE 优势估计）', tag: '已同步' },
  'trainer/train_grpo.py': { group: 'trainer', summary: 'GRPO / CISPO 组相对策略优化（无 Critic 单网络）', tag: '已同步' },
  'trainer/train_agent.py': { group: 'trainer', summary: '多轮 Tool-Use Agentic RL 训练（含数值 GT 匹配与工具报错区分）', tag: '已同步 · #904 #952' },
  'trainer/rollout_engine.py': { group: 'trainer', summary: 'Agentic RL 在线采样与多轮工具调用执行引擎', tag: '已同步' },
  'trainer/train_distillation.py': { group: 'trainer', summary: '知识蒸馏训练（KL 散度与空监督 batch 数值保护）', tag: '已同步 · #909' },
  'scripts/colab_train_minimind.py': { group: 'scripts', summary: '本站 V6 Google Colab 四阶段真实训练脚本（Pretrain/SFT/DPO/RLVR + GSPO ratio）', tag: 'V6 实训脚本', localOnly: true },
  'scripts/tokenizer_inspect.py': { group: 'scripts', summary: '本机词表探索与编码解码观察脚本（学习笔记配套工具）', tag: '本机脚本', localOnly: true },
  'scripts/convert_model.py': { group: 'scripts', summary: 'MiniMind 原生权重与 HuggingFace Transformers 格式互转', tag: '已同步' },
  'scripts/serve_openai_api.py': { group: 'scripts', summary: 'OpenAI 兼容推理 API 服务（非阻塞事件循环与流式 tool_calls）', tag: '已同步 · #883 #905' },
  'scripts/web_demo.py': { group: 'scripts', summary: 'Streamlit 聊天界面（思考展示、工具调用与多轮对话）', tag: '已同步' },
  'scripts/eval_toolcall.py': { group: 'scripts', summary: '工具调用格式与准确率评测脚本', tag: '已同步' },
  'scripts/chat_api.py': { group: 'scripts', summary: 'OpenAI API 极简命令行调用示例', tag: '上游原版' },
  'eval_llm.py': { group: 'eval', summary: '模型推理交互与 LoRA 权重加载测试入口', tag: '已同步 · #867 #889' },
};

const candidates = ['eval_llm.py'];
for (const dir of ['model', 'dataset', 'trainer', 'scripts']) {
  const entries = await readdir(path.join(root, dir));
  for (const name of entries.sort()) {
    if (name.endsWith('.py') && name !== '__init__.py') candidates.push(`${dir}/${name}`);
  }
}

const repoBase = 'https://github.com/jingyaogong/minimind';
const sources = [];
for (const rel of candidates) {
  if (rel.includes('..')) continue;
  const full = path.join(root, rel);
  const info = await stat(full);
  if (!info.isFile() || info.size === 0) continue;
  await mkdir(path.dirname(path.join(site, 'public/source', rel)), { recursive: true });
  await cp(full, path.join(site, 'public/source', rel));
  const text = await readFile(full, 'utf8');
  const lines = text.split('\n').length;
  const meta = sourceMeta[rel] || { group: rel.includes('/') ? rel.split('/')[0] : 'eval', summary: 'MiniMind 源码文件', tag: '' };
  sources.push({
    path: rel,
    group: meta.group,
    lines,
    summary: meta.summary,
    tag: meta.tag || '',
    localOnly: Boolean(meta.localOnly),
    localAnnotated: Boolean(meta.localAnnotated),
    github: meta.localOnly ? null : `${repoBase}/blob/master/${rel}`,
  });
}

const upstream = {
  repo: repoBase,
  commit: '96de892',
  date: '2026-11-26',
  qwen4Date: '2026-12-04',
  specs: [
    ['hidden_size', '768'],
    ['num_layers', '8'],
    ['heads (GQA)', '8Q / 4KV'],
    ['head_dim', '96'],
    ['intermediate', '2432'],
    ['vocab_size', '6400'],
    ['max_seq_len', '32768'],
    ['MoE 默认', '4×top-1'],
    ['tie_word_emb', 'True'],
  ],
  highlights: [
    { pr: '#866 / #960', date: '2026-11-26', file: 'trainer/trainer_utils.py', line: 57, text: 'get_lr 新增可选 warmup_ratio，并修正与 1-based 训练 step 的对齐。' },
    { pr: '#925', date: '2026-11-22', file: 'trainer/trainer_utils.py', line: 47, text: '新增 resolve_dtype 自动检测原生 BF16 支持并回退 FP16，改善 CPU / Windows 兼容。' },
    { pr: '#952', date: '2026-11-22', file: 'trainer/train_agent.py', line: 85, text: 'Agent RL 区分未知工具与工具执行报错，规范化 tool_calls 解析。' },
    { pr: '#810 / #950', date: '2026-11-21', file: 'trainer/train_agent.py', text: '重复惩罚按中文逐字切分（含生僻字覆盖），避免整段汉字漏罚。' },
    { pr: '#907 / #863', date: '2026-11-18', file: 'model/model_minimind.py', line: 128, text: '手动 Attention 先升 float32 防 FP16 NaN，并兼容 boolean padding mask。' },
    { pr: '#912', date: '2026-11-18', file: 'model/model_minimind.py', line: 262, text: 'generate() 在 greedy（do_sample=False）时忽略 temperature / top_k / top_p，并校验正有限温度。' },
    { pr: '#899 / #919', date: '2026-11-18', file: 'model/model_lora.py', line: 6, text: 'LoRA 增加 alpha/rank 缩放并兼容旧权重；合并权重时在 FP32 累加后再转 FP16。' },
    { pr: '#909', date: '2026-11-18', file: 'trainer/train_distillation.py', line: 25, text: '蒸馏阶段遇到空监督 batch 时保持 loss 有限，避免 NaN。' },
    { pr: '#883 / #905', date: '2026-11-18', file: 'scripts/serve_openai_api.py', text: '同步推理移出 API 事件循环；流式输出不再把 tool_calls 混入正文 content。' },
    { pr: '#868 / #896', date: '2026-10-27', file: 'trainer/train_pretrain.py', line: 40, text: 'epoch 末尾残余梯度在保存前完成更新（step == iters）；续训 checkpoint 保留 FP32 权重。' },
    { pr: '#829', date: '2026-09-20', file: 'dataset/lm_dataset.py', line: 149, text: 'DPO 的 chosen / rejected 成对共享是否移除空 <think> 的随机决策，避免格式偏差。' },
    { pr: '#886', date: '2026-10-27', file: 'trainer/train_grpo.py', text: '上游 README 澄清：GRPO Policy Loss 不是越低越好，收敛应看 reward 与生成质量。' },
  ],
};

const manifest = {
  groups,
  lessons,
  sources,
  upstream,
  sourceHash: createHash('sha256').update(raw).digest('hex'),
  builtAt: new Date().toISOString(),
  sourceNote: '原笔记 §1–§18 保持原文不变；§19–§22 为 V6 新增 RLHF / Qwen4 / Colab 实训 / vLLM 推理原理章节。',
};
await writeFile(path.join(site, 'src/content.json'), JSON.stringify(manifest));
await writeFile(path.join(site, 'public/learning-notes.md'), notes);
const v6Count = lessons.filter(l => l.origin === 'v6').length;
console.log(`已生成 ${lessons.length} 篇阅读笔记（含 ${v6Count} 篇 V6 新增），${groups.length} 个学习分组，${sources.length} 个核心源码文件；原 学习笔记.md 零改动。`);
