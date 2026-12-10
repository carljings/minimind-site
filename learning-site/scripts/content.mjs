// V7.0 内容编译器：
// - 根目录 学习笔记.md 保持只读零改动，仅复制脱敏归档版至 public/learning-notes.md 供下载。
// - 从 learning-site/chapters/<part>/c-XX-Y.md 读取 6 大篇 31 篇精编章节（带 frontmatter）。
// - 校验全部 61 个历史 n-* ID 均被 legacyIds 完整覆盖（零遗漏、零重复），生成自动重定向表。
// - 复制教学配图（生成暖象牙浅色与炭黑暗色双版本 SVG）、Colab 笔记本与 22 个核心 Python 源码。
import { readFile, writeFile, mkdir, cp, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = path.join(root, 'learning-site');
const rawArchive = await readFile(path.join(root, '学习笔记.md'), 'utf8');
const archiveNotes = rawArchive
  .replaceAll('/Users/guchuan/DevCodes/minimind/', '')
  .replaceAll('/Users/guchuan/DevCodes/', '/path/to/');

const groups = [
  {
    id: 'foundations',
    dir: '01-foundations',
    number: '01',
    roman: 'I',
    title: '起步与分词',
    short: '起步与分词',
    subtitle: '把自然语言编译成模型能计算的整数序列',
    description: '建立大模型训练全链路地图，理解 UTF-8、ByteLevel BPE 分词、词表训练与主流开源词表权衡。',
    icon: 'type',
  },
  {
    id: 'pretrain',
    dir: '02-pretrain',
    number: '02',
    roman: 'II',
    title: '预训练与 Transformer',
    short: '预训练',
    subtitle: '从下一个 Token 预测中涌现语言与知识',
    description: '从零讲透 Transformer 演进、QKV 缩放点积手算、多头 MHA/GQA、RMSNorm、RoPE、SwiGLU、反向传播与显存账本。',
    icon: 'layers',
  },
  {
    id: 'sft',
    dir: '03-sft',
    number: '03',
    roman: 'III',
    title: '对话微调与能力养成',
    short: '对话与能力',
    subtitle: '把续写机器塑造成守规矩、会调工具的助手',
    description: '拆解 SFT、Chat Template、-100 Label Mask、多轮思考与 Tool Call 协议，以及能力涌现矩阵。',
    icon: 'chat',
  },
  {
    id: 'rlhf',
    dir: '04-rlhf',
    number: '04',
    roman: 'IV',
    title: '后训练对齐与强化学习',
    short: '对齐与 RL',
    subtitle: '从行为模仿迈向偏好对齐与可验证推理',
    description: '逐行对照 PPO、DPO、GRPO、CISPO、LoRA 蒸馏与 Agentic RLVR 的数学直觉与工程护栏。',
    icon: 'spark',
  },
  {
    id: 'inference',
    dir: '05-inference',
    number: '05',
    roman: 'V',
    title: '推理引擎与生产部署',
    short: '推理与部署',
    subtitle: '揭开 vLLM 机房服务与本地 PC 分层加速的引擎盖',
    description: '从权重加载与显存规划、Prefill/Decode、Session 路由、PagedAttention 排障到个人电脑部署与 Strata/Magnitude 加速。',
    icon: 'server',
  },
  {
    id: 'frontier',
    dir: '06-frontier',
    number: '06',
    roman: 'VI',
    title: '实训实录与前沿全景',
    short: '实训与前沿',
    subtitle: '真实 GPU 训练曲线与 2026-12 开源旗舰架构',
    description: '复盘 Colab T4 四阶段实训，横评 Qwen4-35B-A3B 混合架构、GSPO 与全球开源模型最新格局。',
    icon: 'orbit',
  },
  {
    id: 'industrial',
    dir: '07-industrial',
    number: '07',
    roman: 'VII',
    title: '工业进阶与面试速通',
    short: '工业与面试',
    subtitle: '补齐 GPU 底层、分布式并行、数据工程与高频手撕题',
    description: '从 64M 单卡跃迁至工业集群与大厂面试：Roofline 与 FlashAttention、ZeRO/3D/EP 并行、数据清洗与 Scaling Law、MLA/Muon/量化/投机解码、10 道手撕题与全流程开源项目全景地图。',
    icon: 'gpu',
  },
];

const EXPECTED_LEGACY_IDS = [
  'n-1', 'n-2', 'n-3', 'n-4', 'n-5', 'n-6', 'n-7', 'n-8', 'n-9', 'n-10', 'n-11', 'n-12', 'n-13', 'n-14',
  'n-15-1', 'n-15-2', 'n-15-3', 'n-15-4', 'n-15-5', 'n-15-6', 'n-15-7', 'n-15-8', 'n-15-9', 'n-15-10',
  'n-16-1', 'n-16-2', 'n-16-3', 'n-16-4', 'n-16-5', 'n-16-6', 'n-16-7', 'n-16-8', 'n-16-9', 'n-16-10', 'n-16-11',
  'n-17-1', 'n-17-2', 'n-17-3', 'n-17-4',
  'n-18-1', 'n-18-2', 'n-18-3', 'n-18-4',
  'n-19-1', 'n-19-2', 'n-19-3', 'n-19-4', 'n-19-5', 'n-19-6',
  'n-20-1', 'n-20-2', 'n-20-3', 'n-20-4', 'n-20-5',
  'n-21-1', 'n-21-2',
  'n-22-1', 'n-22-2', 'n-22-3', 'n-22-4', 'n-22-5',
];

function stripQuotes(v) {
  const s = v.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
  }
  return s;
}

function parseFrontmatter(text, fileLabel) {
  const normalized = text.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    throw new Error(`缺少 frontmatter 开头 (---): ${fileLabel}`);
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    throw new Error(`缺少 frontmatter 结尾 (---): ${fileLabel}`);
  }
  const header = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const meta = {};
  let currentKey = null;

  for (const rawLine of header.split('\n')) {
    const line = rawLine.trimEnd();
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const listItem = line.match(/^\s+-\s+(.+)$/);
    if (listItem) {
      if (!currentKey) throw new Error(`孤立列表项 "${line}" in ${fileLabel}`);
      if (!Array.isArray(meta[currentKey])) meta[currentKey] = [];
      meta[currentKey].push(stripQuotes(listItem[1]));
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) throw new Error(`无法解析 frontmatter 行 "${line}" in ${fileLabel}`);
    const [, key, rest] = kv;
    currentKey = key;
    if (rest === '' || rest === '[]') {
      meta[key] = rest === '[]' ? [] : '';
    } else if (rest.startsWith('[') && rest.endsWith(']')) {
      meta[key] = rest
        .slice(1, -1)
        .split(',')
        .map(s => stripQuotes(s))
        .filter(Boolean);
    } else {
      meta[key] = stripQuotes(rest);
    }
  }

  return { meta, body };
}

function stripMarkdownForSearch(md) {
  return md
    .replace(/^:::lab\s+[^\n]*$/gim, ' ')
    .replace(/```mermaid[\s\S]*?```/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, ' $1 ')
    .replace(/^>\s*\[!(INTUITION|NOTE|TIP|WARNING|CHECK)\]\s*/gim, ' ')
    .replace(/[#>*_`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const chaptersRoot = path.join(site, 'chapters');
const lessons = [];
const legacyRedirects = {};
const seenIds = new Set();

for (const group of groups) {
  const dirPath = path.join(chaptersRoot, group.dir);
  const files = (await readdir(dirPath)).filter(f => f.endsWith('.md')).sort();
  if (files.length === 0) {
    throw new Error(`篇章目录为空: ${group.dir}`);
  }
  const groupLessons = [];
  for (const file of files) {
    const relLabel = `chapters/${group.dir}/${file}`;
    const rawText = await readFile(path.join(dirPath, file), 'utf8');
    const { meta, body } = parseFrontmatter(rawText, relLabel);

    for (const req of ['id', 'num', 'part', 'title', 'summary']) {
      if (!meta[req]) throw new Error(`缺少必填字段 "${req}" in ${relLabel}`);
    }
    if (meta.part !== group.id) {
      throw new Error(`part 不匹配: 期望 ${group.id}, 实际 ${meta.part} in ${relLabel}`);
    }
    if (seenIds.has(meta.id)) {
      throw new Error(`重复章节 ID: ${meta.id} in ${relLabel}`);
    }
    seenIds.add(meta.id);

    const legacyIds = Array.isArray(meta.legacyIds) ? meta.legacyIds : [];
    for (const oldId of legacyIds) {
      if (legacyRedirects[oldId]) {
        throw new Error(`重复的 legacyId "${oldId}": ${legacyRedirects[oldId]} vs ${meta.id}`);
      }
      legacyRedirects[oldId] = meta.id;
    }

    const plain = stripMarkdownForSearch(body);
    const minutes = meta.readMin
      ? Number(meta.readMin)
      : Math.max(4, Math.ceil(plain.length / 540));

    const labsList = Array.isArray(meta.labs)
      ? meta.labs.filter(Boolean)
      : meta.lab
        ? [String(meta.lab)]
        : [];
    groupLessons.push({
      id: meta.id,
      number: String(meta.num),
      group: group.id,
      partNumber: group.number,
      title: meta.title,
      subtitle: meta.subtitle || '',
      summary: meta.summary,
      level: meta.level || '核心',
      lab: labsList[0] || '',
      labs: labsList,
      sources: Array.isArray(meta.sources) ? meta.sources : [],
      takeaways: Array.isArray(meta.takeaways) ? meta.takeaways : [],
      legacyIds,
      minutes,
      chars: plain.length,
      markdown: body,
      searchText: `${meta.num} ${meta.title} ${meta.subtitle || ''} ${meta.summary} ${(Array.isArray(meta.takeaways) ? meta.takeaways.join(' ') : '')} ${plain}`.slice(0, 6000),
    });
  }
  const numKey = s => String(s).split('.').map(n => Number.parseInt(n, 10) || 0);
  groupLessons.sort((a, b) => {
    const ka = numKey(a.number), kb = numKey(b.number);
    for (let i = 0; i < Math.max(ka.length, kb.length); i += 1) {
      const diff = (ka[i] ?? 0) - (kb[i] ?? 0);
      if (diff !== 0) return diff;
    }
    return a.id.localeCompare(b.id);
  });
  lessons.push(...groupLessons);
}

const missingLegacy = EXPECTED_LEGACY_IDS.filter(id => !legacyRedirects[id]);
if (missingLegacy.length > 0) {
  throw new Error(`legacyIds 遗漏历史章节 (${missingLegacy.length}): ${missingLegacy.join(', ')}`);
}

// 校验所有引用的 notes_images/* 文件均真实存在
const availableImages = new Set(await readdir(path.join(root, 'notes_images')));
for (const lesson of lessons) {
  const imgMatches = lesson.markdown.matchAll(/!\[[^\]]*\]\((?:\.?\/)?notes_images\/([^)\s]+)\)/g);
  for (const m of imgMatches) {
    if (!availableImages.has(m[1])) {
      throw new Error(`章节 ${lesson.id} 引用了不存在的图片: notes_images/${m[1]}`);
    }
  }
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

// 教学 SVG 生成暖象牙浅色 (.light.svg) 与炭黑暗色 (.svg) 双主题版本，原 notes_images/*.svg 不改动。
for (const name of ['learn-training-loop.svg', 'learn-label-mask.svg', 'learn-kv-cache.svg']) {
  const file = path.join(site, 'public/notes_images', name);
  const orig = await readFile(file, 'utf8');
  const lightSvg = orig
    .replaceAll('#faf9f6', '#faf8f4')
    .replaceAll('#173f35', '#155e63')
    .replaceAll('#2d8067', '#155e63')
    .replaceAll('#d7e2dc', '#ded8cc')
    .replaceAll('#62766e', '#5c6368')
    .replaceAll('#d97955', '#b5542d')
    .replaceAll('#f6e2d8', '#f5e6de');
  await writeFile(file.replace(/\.svg$/, '.light.svg'), lightSvg);

  let darkSvg = orig
    .replaceAll('fill="#173f35"', 'fill="#1d3538"')
    .replaceAll('fill:#173f35', 'fill:#edeae3')
    .replaceAll('fill="#ffffff"', 'fill="#181b1f"');
  const darkMap = {
    '#faf9f6': '#13161a',
    '#62766e': '#9ba1a6',
    '#d7e2dc': '#343b42',
    '#2d8067': '#5ec4be',
    '#e9f1eb': '#192a2c',
    '#dfeee3': '#1d322c',
    '#edf3ee': '#172528',
    '#eeefec': '#1f2329',
    '#f6e2d8': '#38261e',
    '#d97955': '#e38b5d',
  };
  for (const [from, to] of Object.entries(darkMap)) darkSvg = darkSvg.replaceAll(from, to);
  await writeFile(file, darkSvg);
}

// 复制核心纯文本 Python 源码（不含数据集、权重或环境配置）。
const sourceMeta = {
  'model/model_minimind.py': { group: 'model', summary: 'MiniMind-3 核心架构（RMSNorm、YaRN RoPE、GQA、QK-Norm、MoE 与 generate 采样）', tag: '已同步 · #907 #912' },
  'model/model_lora.py': { group: 'model', summary: 'LoRA 低秩适配器注入、alpha/rank 缩放、保存与 FP32 累加合并', tag: '已同步 · #899 #919' },
  'dataset/lm_dataset.py': { group: 'dataset', summary: 'Pretrain / SFT / DPO / RLHF 数据集加载与 <think> 空标签后处理', tag: '已同步 · #829' },
  'trainer/trainer_utils.py': { group: 'trainer', summary: 'get_lr（含 warmup_ratio）、resolve_dtype、DDP 初始化与 FP32 续训检查点', tag: '已同步 · #866 #960' },
  'trainer/train_tokenizer.py': { group: 'trainer', summary: 'ByteLevel BPE 分词器训练脚本（含逐行中文学习注释）', tag: '中文注释版', localAnnotated: true },
  'trainer/train_pretrain.py': { group: 'trainer', summary: '从零预训练主循环（混合精度、梯度累积、残余梯度更新与 warmup）', tag: '已同步 · #868 #960' },
  'trainer/train_full_sft.py': { group: 'trainer', summary: '全参监督微调（对话模板与 assistant 区域 loss mask）', tag: '已同步 · #868 #960' },
  'trainer/train_lora.py': { group: 'trainer', summary: 'LoRA 参数高效微调（支持自定义 rank 与 alpha）', tag: '已同步 · #894 #899' },
  'trainer/train_dpo.py': { group: 'trainer', summary: '直接偏好优化（DPO）对齐训练与参考模型 log-prob 对比', tag: '已同步' },
  'trainer/train_ppo.py': { group: 'trainer', summary: 'PPO 强化学习（Actor-Critic 双网络与 GAE 优势估计）', tag: '已同步' },
  'trainer/train_grpo.py': { group: 'trainer', summary: 'GRPO / CISPO 组相对策略优化（无 Critic 单网络）', tag: '已同步' },
  'trainer/train_agent.py': { group: 'trainer', summary: '多轮 Tool-Use Agentic RL 训练（含数值 GT 匹配与工具报错区分）', tag: '已同步 · #904 #952' },
  'trainer/rollout_engine.py': { group: 'trainer', summary: 'Agentic RL 在线采样与多轮工具调用执行引擎', tag: '已同步' },
  'trainer/train_distillation.py': { group: 'trainer', summary: '知识蒸馏训练（KL 散度与空监督 batch 数值保护）', tag: '已同步 · #909' },
  'scripts/colab_train_minimind.py': { group: 'scripts', summary: 'Google Colab 四阶段真实训练脚本（Pretrain/SFT/DPO/RLVR + GSPO ratio）', tag: '实训脚本', localOnly: true },
  'scripts/tokenizer_inspect.py': { group: 'scripts', summary: '词表探索与编码解码观察脚本（学习手册配套工具）', tag: '配套脚本', localOnly: true },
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
  edition: 'V7.0',
  editionDate: '2026-12-08',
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
  version: '7.0',
  groups: groups.map(({ dir, ...rest }) => rest),
  lessons,
  legacyRedirects,
  sources,
  upstream,
  sourceHash: createHash('sha256').update(rawArchive).digest('hex'),
  builtAt: new Date().toISOString(),
  sourceNote: 'V7.0 精编版：6 大篇 31 篇统一课程（原 61 篇历史链接全量自动重定向）；仓库根目录 学习笔记.md 保持只读归档下载。',
};

await writeFile(path.join(site, 'src/content.json'), JSON.stringify(manifest));
await writeFile(path.join(site, 'public/learning-notes.md'), archiveNotes);

const totalChars = lessons.reduce((acc, l) => acc + l.chars, 0);
console.log(
  `[V7.0] 已编译 ${lessons.length} 篇精编章节（${groups.length} 大篇，总计 ~${Math.round(totalChars / 1000)}k 字），` +
  `覆盖 ${Object.keys(legacyRedirects).length}/61 条旧链接重定向，${sources.length} 个源码文件；原 学习笔记.md 零改动。`
);
