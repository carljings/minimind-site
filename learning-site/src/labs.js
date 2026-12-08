// 所有动画都由可暂停的离散步骤驱动。形状与公式来自本项目源码，教学分数与 Logit 明确标注。
import { mountDpoLab, mountRlAlgoLab, mountQwen4Lab, mountFrontierLab } from './labs-v6.js';
import { mountTrainingView } from './training-view.js';

export const experiments = [
  { id: 'tokens', no: '01', title: '一个汉字，几个 Token？', short: 'Token 拆解', tag: 'UTF-8 / BPE', description: '把词句拆到字节与特殊标记，再亲手拼回去。', lesson: 'c-01-2' },
  { id: 'training', no: '02', title: '一次预测，怎样变成学习', short: '训练闭环', tag: 'FORWARD / BACKWARD', description: '沿着数据的路径，观察形状与参数的变化。', lesson: 'c-02-4' },
  { id: 'attention', no: '03', title: '当前位置，能看见谁？', short: '因果注意力', tag: 'CAUSAL ATTENTION', description: '移动当前位置，点亮可以读取的上下文。', lesson: 'c-02-2' },
  { id: 'labels', no: '04', title: '题目不评分，答案才评分', short: 'SFT 评分区域', tag: 'LABELS / LOSS', description: '对齐输入和目标，发现错开一位的意义。', lesson: 'c-03-3' },
  { id: 'cache', no: '05', title: '每写一个字，都重读全文？', short: 'KV Cache', tag: 'PREFILL / DECODE', description: '打开缓存，看看哪些计算可以被复用。', lesson: 'c-05-5' },
  { id: 'sampling', no: '06', title: '温度与核采样，怎样选下一个字？', short: '采样解码', tag: 'TEMP / TOP-K / TOP-P', description: '对照 model_minimind.py 的 generate()，调节温度、Top-K、Top-P 与重复惩罚。', lesson: 'c-02-3' },
  { id: 'lr', no: '07', title: 'Warmup 与余弦退火，学习率怎么走？', short: '学习率调度', tag: 'WARMUP / COSINE', description: '对照上游最新 get_lr()，观察线性预热与余弦衰减曲线。', lesson: 'c-02-5' },
  { id: 'dpo', no: '08', title: 'DPO 怎样拉高好回答、压低坏回答？', short: 'DPO 偏好拉推', tag: 'RLHF / BRADLEY-TERRY', description: '拖动 β 与对数概率偏移，观察隐式奖励差、梯度权重与 #829 空标签陷阱。', lesson: 'c-04-3' },
  { id: 'rl-algo', no: '09', title: 'PPO · GRPO · CISPO · GSPO 算法对照', short: 'RL 算法稳定性', tag: 'GRPO / CISPO / GSPO', description: '拖动 G=6 组内得分，对比 Token 级裁剪与 Qwen 序列级 GSPO 几何平均比率。', lesson: 'c-04-4' },
  { id: 'qwen4', no: '10', title: 'Qwen4-35B-A3B 混合架构与 256 专家路由', short: 'Qwen4 混合架构', tag: '3:1 HYBRID / 256E MOE', description: '点击 40 层混合堆叠、点亮 Top-8 路由专家，并对比 1M 上下文显存缩放。', lesson: 'c-06-4' },
  { id: 'colab-run', no: '11', title: 'Colab 四阶段真实训练曲线回放', short: 'Colab 实训回放', tag: 'REAL GPU TELEMETRY', description: '回放 Pretrain → SFT → DPO → RLVR 真实 GPU 指标、比率偏差与生成对比。', lesson: 'c-06-2' },
  { id: 'frontier', no: '12', title: '2026-12 全球开源模型前沿图谱', short: '开源前沿图谱', tag: 'AA INDEX v5.0.2', description: '对比 Kimi K3.1 Pro、DeepSeek V4.1、GLM-5.3、Hy4、Qwen4 等稀疏度、智能度与单价。', lesson: 'c-06-5' },
];

const pipeline = [
  { name: '读入文本', shape: '一条 JSONL', text: '从 text 字段读取文字。下一 Token 的正确答案就藏在原文里。', code: 'sample = self.samples[index]', file: 'dataset/lm_dataset.py', line: 51 },
  { name: 'Token 化', shape: '[32, 340]', text: '文字变成 Token ID，加入 BOS / EOS，再把一批样本补齐到相同长度。', code: 'input_ids = tokens + [pad_id] * padding', file: 'dataset/lm_dataset.py', line: 54 },
  { name: 'Embedding', shape: '[32, 340, 768]', text: '按 ID 查表。每个 Token 从一个编号，变成 768 个数字组成的向量。', code: 'hidden_states = self.embed_tokens(input_ids)', file: 'model/model_minimind.py', line: 219 },
  { name: 'Transformer', shape: '8 × Block', text: '因果 Attention 读取前文，MLP 加工信息。8 层之后形状不变，向量表示改变。', code: 'hidden_states, _ = layer(hidden_states, ...)', file: 'model/model_minimind.py', line: 226 },
  { name: '候选打分', shape: '[32, 340, 6400]', text: 'LM Head 为词表里的每个 Token 打分。Logits 是原始分数，还不是概率。', code: 'logits = self.lm_head(hidden_states)', file: 'model/model_minimind.py', line: 253 },
  { name: '计算 Loss', shape: '一个损失值', text: '当前位置预测下一个 Token。PAD 不评分，正确答案的概率越高，交叉熵越低。', code: 'x = logits[..., :-1, :]\ny = labels[..., 1:]', file: 'model/model_minimind.py', line: 256 },
  { name: '反向传播', shape: 'parameter.grad', text: '沿计算路径求梯度，累积调整方向。这一步还没有改变模型参数。', code: '(loss / accumulation_steps).backward()', file: 'trainer/train_pretrain.py', line: 38 },
  { name: '更新参数', shape: 'AdamW → 下一批', text: '默认每 8 批或在 epoch 末尾（step == iters，上游 #868 修复）裁剪并更新参数，单卡等效 Batch 是 256。', code: 'if step % args.accumulation_steps == 0 or step == iters:\n    scaler.step(optimizer)\n    optimizer.zero_grad(set_to_none=True)', file: 'trainer/train_pretrain.py', line: 40 },
];

const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 以下全部 Token ID 均由本仓库 model/tokenizer.json（6,400 词表）实测生成。
const samples = {
  '顾川': {
    unit: '2 个汉字',
    bytes: ['e9','a1','be','e5','b7','9d'],
    parts: [
      { id: 3087, text: '顾', raw: 'é¡¾', bytes: 'e9 a1 be' },
      { id: 427, text: '字节片段', raw: 'å·', bytes: 'e5 b7' },
      { id: 287, text: '字节片段', raw: 'Ŀ', bytes: '9d' },
    ],
    note1: 'UTF-8 把“顾川”表示为 6 个字节。ByteLevel 为每个字节安排可打印字符。',
    note2: 'BPE 根据词表合并字节。“川”的 3 个字节在这个词表中被分到两个 Token。',
  },
  '你好': {
    unit: '2 个汉字',
    bytes: ['e4','bd','a0','e5','a5','bd'],
    parts: [
      { id: 1968, text: '你好', raw: 'ä½łå¥½', bytes: 'e4 bd a0 e5 a5 bd' },
    ],
    note1: 'UTF-8 把“你好”表示为 6 个字节，然后由 ByteLevel 与 BPE 继续处理。',
    note2: '在当前词表中，“你好”的全部字节合并为一个 Token：1968。两个汉字，也可以只占一个 Token。',
  },
  '大模型': {
    unit: '3 个汉字',
    bytes: ['e5','a4','a7','e6','a8','a1','e5','9e','8b'],
    parts: [
      { id: 565, text: '大', raw: 'å¤§', bytes: 'e5 a4 a7' },
      { id: 1135, text: '模型', raw: 'æ¨¡åŀĭ', bytes: 'e6 a8 a1 e5 9e 8b' },
    ],
    note1: '“大模型”3 个汉字共 9 个 UTF-8 字节（每个常用汉字占 3 字节）。',
    note2: '高频双字词“模型”被合并为 1 个 Token（1135），“大”单独占 1 个 Token（565）。',
  },
  '深度学习': {
    unit: '4 个汉字',
    bytes: ['e6','b7','b1','e5','ba','a6','e5','ad','a6','e4','b9','a0'],
    parts: [
      { id: 3508, text: '深度学习', raw: 'æ·±åº¦åŃ¦ä¹ł', bytes: 'e6 b7 b1 e5 ba a6 e5 ad a6 e4 b9 a0' },
    ],
    note1: '4 个汉字对应 12 个 UTF-8 字节。',
    note2: '因为语料里极高频，“深度学习”12 个字节被压成 1 个 Token（3508）——四字一码。',
  },
  'MiniMind': {
    unit: '8 个 ASCII 字符',
    bytes: ['4d','69','6e','69','4d','69','6e','64'],
    parts: [
      { id: 80, text: 'M', raw: 'M', bytes: '4d' },
      { id: 301, text: 'in', raw: 'in', bytes: '69 6e' },
      { id: 108, text: 'i', raw: 'i', bytes: '69' },
      { id: 80, text: 'M', raw: 'M', bytes: '4d' },
      { id: 916, text: 'ind', raw: 'ind', bytes: '69 6e 64' },
    ],
    note1: 'ASCII 字符每个只占 1 字节，共 8 个字节。',
    note2: '6,400 小词表优先覆盖高频中文与常见英文子词，专有名词 MiniMind 被拆成 5 个子词片段。',
  },
  '<think>': {
    unit: 'Special Token',
    special: true,
    bytes: ['3c','74','68','69','6e','6b','3e'],
    parts: [
      { id: 25, text: '特殊标记（原子 ID）', raw: '<think>', bytes: '3c 74 68 69 6e 6b 3e' },
    ],
    note1: '普通文本会先转成 7 个 UTF-8 字节，但 <think> 注册在 added_tokens 中。',
    note2: '特殊控制标记跳过 BPE 拆分，直接映射为预留编号 25，用于开启思考过程。',
  },
  '<tool_call>': {
    unit: 'Special Token',
    special: true,
    bytes: ['3c','74','6f','6f','6c','5f','63','61','6c','6c','3e'],
    parts: [
      { id: 21, text: '特殊标记（原子 ID）', raw: '<tool_call>', bytes: '3c 74 6f 6f 6c 5f 63 61 6c 6c 3e' },
    ],
    note1: 'MiniMind-3 在词表前 36 位预留了对话、思考、工具与多模态控制标记。',
    note2: '<tool_call> 直接映射为原子 Token 21，不会和正文里的尖括号混淆。',
  },
};

const baseCandidates = [
  { token: '北京', logit: 4.8, seen: false },
  { token: '首都', logit: 3.9, seen: true },
  { token: '中国', logit: 3.2, seen: true },
  { token: '上海', logit: 2.6, seen: false },
  { token: '一个', logit: 2.0, seen: false },
  { token: '南京', logit: 1.4, seen: false },
  { token: '历史', logit: 0.7, seen: false },
  { token: '天气', logit: -0.4, seen: false },
];

const lrPresets = [
  { id: 'pretrain', label: 'Pretrain · 5e-4', lr: 5e-4 },
  { id: 'sft', label: 'SFT · 1e-5', lr: 1e-5 },
  { id: 'lora', label: 'LoRA · 1e-4', lr: 1e-4 },
  { id: 'dpo', label: 'DPO · 4e-8', lr: 4e-8 },
];

function computeMiniMindLr(currentStep, totalSteps, lr, warmupRatio) {
  const warmup = warmupRatio > 0 ? Math.max(1, Math.floor(warmupRatio * totalSteps)) : 0;
  if (warmup > 0 && currentStep <= warmup) return { value: lr * currentStep / warmup, phase: 'warmup', warmup };
  const angle = Math.PI * (currentStep - warmup) / Math.max(1, totalSteps - warmup);
  return { value: lr * (0.1 + 0.45 * (1 + Math.cos(angle))), phase: 'cosine', warmup };
}

function fmtLr(v) {
  if (v === 0) return '0';
  return v >= 1e-4 ? v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '') : v.toExponential(2);
}

export function mountLab(root, id) {
  if (id === 'dpo') return mountDpoLab(root);
  if (id === 'rl-algo') return mountRlAlgoLab(root);
  if (id === 'qwen4') return mountQwen4Lab(root);
  if (id === 'frontier') return mountFrontierLab(root);
  if (id === 'colab-run') {
    let alive = true, stopInner = () => {};
    root.innerHTML = '<div id="training-stage-root"><p class="v6-loading">正在读取训练报告…</p></div>';
    mountTrainingView(root, () => alive).then(fn => { if (alive) stopInner = fn; else fn(); });
    return () => { alive = false; stopInner(); };
  }
  const info = experiments.find(x=>x.id===id) || experiments[0];
  let step = 0, playing = false, timer, sample='顾川', selected=3, mode='sft', cached=true;
  let cacheLength=768, kvHeads=4;
  // Lab 06: sampling
  let doSample = true, temperature = 0.85, topK = 5, topP = 0.85, repPenalty = 1.0;
  // Lab 07: lr schedule
  let lrPreset = 'pretrain', warmupRatio = 0.05, lrStep = 120;
  const lrTotal = 1000;

  const maxStep = () => id==='training'?7:id==='tokens'?3:id==='labels'?12:5;
  const stop = () => { playing=false; clearInterval(timer); };
  const controls = () => `<div class="playback"><div class="play-buttons"><button type="button" data-act="play" class="button primary compact" aria-label="${playing?'暂停动画':'播放动画'}">${playing?'Ⅱ 暂停':'▷ 播放演示'}</button><button class="button compact" data-act="prev" ${step===0?'disabled':''} aria-label="上一步">←</button><button class="button compact" data-act="next" ${step===maxStep()?'disabled':''} aria-label="下一步">→</button><button class="text-button" data-act="reset">重置</button></div><span class="step-counter">${String(step+1).padStart(2,'0')} / ${String(maxStep()+1).padStart(2,'0')}</span></div>`;

  function tokenView() {
    const s=samples[sample];
    const captions=[
      '先看原文。汉字数、字节数和 Token 数之间没有固定的一一对应关系。',
      s.note1,
      s.note2,
      s.special ? '特殊标记按原子 ID 直接还原为控制标签。' : '先连接所有 Token 的字节，再整段 UTF-8 解码，原文就完整回来了。',
    ];
    return `<div class="lab-toolbar"><label>查看示例 <select data-field="sample" aria-label="选择Token示例">${Object.keys(samples).map(x=>`<option value="${esc(x)}" ${x===sample?'selected':''}>${esc(x)}</option>`).join('')}</select></label><span class="micro-label">本项目真实词表 · 6,400 TOKENS</span></div>
      <div class="token-stages"><div class="token-stage ${step===0?'active':''}"><span class="stage-no">01 · 原文</span><strong class="sample-word">${esc(sample)}</strong><span>${esc(s.unit)}</span></div>
      <span class="stage-arrow">→</span><div class="token-stage ${step===1?'active':''}"><span class="stage-no">02 · UTF-8 字节</span><div class="byte-row">${s.bytes.map((b,i)=>`<code class="byte ${Math.floor(i/3)%2===1?'clay':''}">${b}</code>`).join('')}</div><span>${s.bytes.length} 个字节</span></div>
      <span class="stage-arrow">→</span><div class="token-stage ${step===2?'active':''}"><span class="stage-no">03 · ${s.special?'特殊标记':'BPE 合并'}</span><div class="token-id-row">${s.parts.map(p=>`<span class="token-id">${p.id}<small>${esc(p.text)}</small></span>`).join('')}</div><span>${s.parts.length} 个 Token</span></div>
      <span class="stage-arrow">→</span><div class="token-stage ${step===3?'active':''}"><span class="stage-no">04 · 整段解码</span><strong class="sample-word">${esc(sample)}</strong><span class="success-text">✓ 完整还原</span></div></div>
      <div class="lab-explanation" aria-live="polite"><span class="explanation-dot"></span><p>${esc(captions[step])}</p></div>
      <div class="table-scroll"><table class="detail-table"><thead><tr><th>Token ID</th><th>词表内部表示</th><th>UTF-8 字节</th><th>单独解码</th></tr></thead><tbody>${s.parts.map(p=>`<tr><td><code>${p.id}</code></td><td><code>${esc(p.raw)}</code></td><td><code>${p.bytes}</code></td><td>${esc(p.text)}</td></tr>`).join('')}</tbody></table></div>${controls()}`;
  }

  function trainingView() {
    const p=pipeline[step];
    return `<div class="lab-toolbar"><span class="micro-label">MINIMIND DENSE · 默认参数</span><span>32 条 / 批 · 340 Token / 条</span></div><div class="pipeline-board">${pipeline.map((p,i)=>`<button data-stage="${i}" class="pipeline-node ${i===step?'active':''} ${i<step?'done':''}"><span class="node-count">${i<step?'✓':String(i+1).padStart(2,'0')}</span><strong>${p.name}</strong><code>${p.shape}</code></button>`).join('')}</div>
      <div class="stage-detail" aria-live="polite"><div><span class="eyebrow">STEP ${String(step+1).padStart(2,'0')}</span><h3>${p.name}</h3><p>${p.text}</p></div><div class="source-card"><a class="source-card-link" href="#/source/${encodeURI(p.file)}${p.line?`?line=${p.line}`:''}">${p.file} →</a><pre><code>${esc(p.code)}</code></pre><small>帮助理解的源码节选 · 点击路径查看完整高亮源码</small></div></div>${controls()}`;
  }

  function attentionView() {
    const tokens=['小明','把','苹果','放进','冰箱','。'];
    const scores=[0.4,0.1,1.6,0.8,1.1,0.2];
    function probs(r){const weights=scores.map((s,i)=>i<=r?Math.exp(s+(i===r?0.6:0)):0); const total=weights.reduce((a,b)=>a+b,0);return weights.map(w=>w/total);}
    const p=probs(selected);
    return `<div class="lab-toolbar"><span class="micro-label">教学分数 · 非模型实测</span><span>点选一行，观察这个位置的视野</span></div><div class="attention-layout"><div class="heatmap-wrap"><div class="heatmap" style="--cols:7"><span class="axis-label">Q ↓ / K →</span>${tokens.map(t=>`<span class="col-label">${t}</span>`).join('')}${tokens.map((t,r)=>`<button class="row-label ${selected===r?'chosen':''}" data-query="${r}" aria-label="观察第${r+1}个位置${t}">${t}</button>${probs(r).map((v,c)=>`<button data-query="${r}" class="heat-cell ${c>r?'masked':''} ${r===selected?'selected-row':''}" style="--weight:${v}" aria-label="${t}读取${tokens[c]}，${c>r?'未来不可见':(v*100).toFixed(1)+'%'}">${c>r?'—':Math.round(v*100)+'%'}</button>`).join('')}`).join('')}</div><div class="heat-legend"><span><i class="key-square"></i> 权重从浅到深</span><span><i class="key-square masked"></i> 未来不可见</span></div></div><div class="attention-detail" aria-live="polite"><span class="eyebrow">当前位置 / QUERY</span><strong class="query-word">${tokens[selected]}</strong><p>可以读取前 ${selected+1} 个位置，包括自己。</p>${p.map((v,i)=>`<div class="attention-bar"><span>${tokens[i]}</span><div><i style="width:${v*100}%"></i></div><code>${v===0?'遮罩':(v*100).toFixed(1)+'%'}</code></div>`).join('')}<p class="sum-label">可见位置权重之和 = 1</p></div></div><div class="lab-explanation"><span class="explanation-dot"></span><p>训练时整段文本一起输入，但当前 Query 不能偷看后文。这里将每个词块当作一个示意 Token；真实分词可能不同。相关内容多了，并不意味着权重必须平均分配。</p></div>`;
  }

  function labelsView() {
    const units=['〈start〉','user','换行','中国首都？','〈end〉','换行','〈start〉','assistant','换行','北京','〈end〉','换行','PAD','PAD'];
    const valid=i=>mode==='sft'?i>=9&&i<=11:i>0&&i<=11;
    return `<div class="lab-toolbar"><div class="segmented" role="group" aria-label="训练目标"><button data-mode="sft" aria-pressed="${mode==='sft'}">SFT</button><button data-mode="pretrain" aria-pressed="${mode==='pretrain'}">预训练</button></div><span class="micro-label">词块示意 · 不是实际分词</span></div><div class="label-scroll"><div class="label-grid" style="--cols:15"><span class="grid-heading">位置</span>${units.map((_,i)=>`<span class="position ${step===i?'current':''}">${i}</span>`).join('')}<span class="grid-heading">input_ids</span>${units.map((t,i)=>`<span class="label-cell ${i>=9&&i<=11?'answer':''} ${step===i?'current':''}">${esc(t)}</span>`).join('')}<span class="grid-heading">labels</span>${units.map((t,i)=>`<span class="label-cell ${valid(i)?'answer':'ignored'} ${step+1===i?'target':''}">${valid(i)?esc(t):'-100'}</span>`).join('')}</div></div><div class="alignment-card" aria-live="polite"><div><small>当前位置 logits[${step}]</small><strong>${esc(units[step])}</strong></div><span class="prediction-arrow">预测下一个 →</span><div class="${valid(step+1)?'scored':'unscored'}"><small>目标 labels[${step+1}]</small><strong>${valid(step+1)?esc(units[step+1]):'-100'}</strong></div><span class="score-status">${valid(step+1)?'✓ 计入 Loss':'不在这里评分'}</span></div><div class="lab-explanation"><span class="explanation-dot"></span><p>${mode==='sft'?'User 是题目，仍然被 Attention 读取；Assistant 正文与结束标记是答题区域。忽略某个目标不等于删除它的上下文。':'预训练通常对有效文本的下一个 Token 评分，不区分用户和助手角色；这里用同一串示意文本比较监督范围。'}</p></div>${controls()}<p class="lab-footnote">本项目会将移位后的整个 Batch 一起算交叉熵。单条样本全为 -100 不必然让 Batch Loss 变成 NaN；整个 Batch 没有有效目标才会遇到该问题。</p>`;
  }

  function cacheView() {
    const tokens=['我','喜欢','学习','模型','的','工作','原理','。','然后'];
    const n=4+step, calculated=cached?4+step:(step+1)*(8+step)/2;
    const memory=2*8*cacheLength*kvHeads*96*2/1024/1024;
    return `<div class="lab-toolbar"><div class="segmented" role="group" aria-label="KV缓存开关"><button data-cache="on" aria-pressed="${cached}">开启 KV Cache</button><button data-cache="off" aria-pressed="${!cached}">关闭缓存</button></div><span class="micro-label">${step===0?'PREFILL · 处理前缀':'DECODE · 新增一个位置'}</span></div><div class="cache-board"><div class="cache-track"><span class="track-label">当前前缀</span><div>${tokens.slice(0,n).map((t,i)=>`<span class="cache-token ${i===n-1&&step>0?'fresh':''}">${t}</span>`).join('')}</div></div><div class="cache-track"><span class="track-label">本步计算</span><div>${tokens.slice(0,n).map((t,i)=>`<span class="cache-token ${cached&&step>0&&i<n-1?'reused':'fresh'}">${cached&&step>0&&i<n-1?'复用':t}</span>`).join('')}</div></div><div class="cache-track kv-track"><span class="track-label">K / V</span><div>${tokens.slice(0,n).map((_,i)=>`<span class="kv-pair ${i===n-1&&step>0?'fresh':''}"><i>K${i+1}</i><i>V${i+1}</i></span>`).join('')}</div></div></div><div class="cache-stats"><div><strong>${n}</strong><span>当前上下文位置</span></div><div><strong>${cached&&step>0?1:n}</strong><span>本步送入前向的位置</span></div><div><strong>${calculated}</strong><span>累计送入前向的位置</span></div></div><div class="lab-explanation" aria-live="polite"><span class="explanation-dot"></span><p>${step===0?'先一次处理全部 4 个前缀位置，为每层建立 K/V。接下来每一步新增一个 Token。':cached?'旧前缀不变，旧 K/V 可直接复用。新 Query 仍需要读取历史 K/V；缓存省掉重复前向，不会省掉所有注意力计算。':'没有缓存，每步把整个增长的前缀重新送入模型。模型参数没有改变，但历史 Token 被重复计算。'}</p></div>${controls()}<div class="cache-calculator"><div><h3>上下文变长，缓存占多少空间？</h3><p>MiniMind · 8 层 · Head Dim 96 · Batch 1 · FP16/BF16，仅计算 KV</p></div><label>上下文长度 <input aria-label="上下文Token长度" data-field="length" type="range" min="256" max="32768" step="256" value="${cacheLength}" /><output>${cacheLength.toLocaleString()} Token</output></label><label>KV Heads <select data-field="heads" aria-label="KV Head 数量"><option value="4" ${kvHeads===4?'selected':''}>4 · GQA</option><option value="8" ${kvHeads===8?'selected':''}>8 · 对照</option></select></label><div class="memory-result"><strong>${memory.toFixed(1)} <small>MiB</small></strong><span>2 × 8 × 长度 × ${kvHeads} × 96 × 2 字节</span></div></div><p class="lab-footnote">K/V 是当前上下文的中间结果，Wk/Wv 是训练得到的固定权重。缓存不增加模型记忆能力；同一前缀、位置、参数保持不变时才可直接复用。</p>`;
  }

  function samplingView() {
    // 严格对齐上游 model/model_minimind.py generate()（含 #912 greedy 修复）
    const items = baseCandidates.map(c => {
      let s = doSample ? c.logit / temperature : c.logit;
      if (repPenalty !== 1.0 && c.seen) s = s > 0 ? s / repPenalty : s * repPenalty;
      return { ...c, score: s, status: 'kept', prob: 0 };
    });
    const sorted = [...items].sort((a, b) => b.score - a.score);
    if (!doSample) {
      sorted.forEach((it, idx) => { it.status = idx === 0 ? 'top' : 'greedy-cut'; it.prob = idx === 0 ? 1 : 0; });
    } else {
      if (topK > 0 && topK < sorted.length) {
        const cutoff = sorted[topK - 1].score;
        sorted.forEach(it => { if (it.score < cutoff) it.status = 'topk'; });
      }
      const afterK = sorted.filter(it => it.status === 'kept');
      const maxK = Math.max(...afterK.map(it => it.score));
      const expsK = afterK.map(it => Math.exp(it.score - maxK));
      const sumK = expsK.reduce((a, b) => a + b, 0);
      if (topP < 1.0) {
        let cum = 0;
        afterK.forEach((it, idx) => {
          const prevCum = cum;
          cum += expsK[idx] / sumK;
          if (idx > 0 && prevCum > topP) it.status = 'topp';
        });
      }
      const kept = sorted.filter(it => it.status === 'kept');
      const maxF = Math.max(...kept.map(it => it.score));
      const expsF = kept.map(it => Math.exp(it.score - maxF));
      const sumF = expsF.reduce((a, b) => a + b, 0);
      kept.forEach((it, idx) => { it.prob = expsF[idx] / sumF; });
      if (kept[0]) kept[0].status = 'top';
    }
    const keptCount = sorted.filter(it => it.status === 'kept' || it.status === 'top').length;
    const statusText = s => s === 'topk' ? 'Top-K 截' : s === 'topp' ? 'Top-P 截' : '未选中';

    return `<div class="lab-toolbar">
        <div class="segmented" role="group" aria-label="解码模式">
          <button data-sample-mode="sample" aria-pressed="${doSample}">采样 do_sample=True</button>
          <button data-sample-mode="greedy" aria-pressed="${!doSample}">贪心 argmax</button>
        </div>
        <span class="micro-label">教学 LOGIT · 非实测权重 · <a class="source-card-link" href="#/source/model/model_minimind.py?line=262">generate() 源码</a></span>
      </div>
      <div class="sampling-layout">
        <div class="sampling-controls">
          <label class="${!doSample?'is-dim':''}">
            <span>Temperature <output>${temperature.toFixed(2)}</output></span>
            <input type="range" data-sfield="temp" min="0.1" max="2.0" step="0.05" value="${temperature}" ${!doSample?'disabled':''} aria-label="Temperature 温度" />
          </label>
          <label class="${!doSample?'is-dim':''}">
            <span>Top-K（0 = 关闭）<output>${topK === 0 ? '关闭' : topK}</output></span>
            <input type="range" data-sfield="topk" min="0" max="8" step="1" value="${topK}" ${!doSample?'disabled':''} aria-label="Top-K 数量" />
          </label>
          <label class="${!doSample?'is-dim':''}">
            <span>Top-P 核采样 <output>${topP.toFixed(2)}</output></span>
            <input type="range" data-sfield="topp" min="0.15" max="1.0" step="0.05" value="${topP}" ${!doSample?'disabled':''} aria-label="Top-P 阈值" />
          </label>
          <label>
            <span>Repetition Penalty <output>${repPenalty.toFixed(2)}</output></span>
            <input type="range" data-sfield="rep" min="1.0" max="2.0" step="0.05" value="${repPenalty}" aria-label="重复惩罚系数" />
          </label>
        </div>
        <div class="sampling-bars" aria-live="polite">
          ${sorted.map(it => {
            const cut = it.status !== 'kept' && it.status !== 'top';
            return `<div class="cand-row ${it.status === 'top' ? 'is-top' : cut ? 'is-cut' : 'is-kept'}">
              <span class="cand-token">${esc(it.token)}${it.seen ? '<b class="cand-seen">已出现</b>' : ''}</span>
              <span class="cand-logit">${it.logit.toFixed(1)} → ${it.score.toFixed(2)}</span>
              <span class="cand-track"><i style="width:${(it.prob * 100).toFixed(1)}%"></i></span>
              <span class="cand-prob">${cut ? statusText(it.status) : (it.prob * 100).toFixed(1) + '%'}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="lab-explanation"><span class="explanation-dot"></span><p>${!doSample
        ? '上游 #912 修复了 greedy 解码：当 do_sample=False 时不再除以 temperature，也不做 Top-K / Top-P，直接取 repetition_penalty 后的 argmax（当前唯一选中「' + sorted[0].token + '」）。'
        : `当前保留 ${keptCount} / ${sorted.length} 个候选 Token 参与多项式采样（概率和 = 100%）。温度越低分布越尖锐；调高 Repetition Penalty 会压低带「已出现」标记词的分数。`}</p></div>
      <p class="lab-footnote">提示词示意：“中国的首都是？”，其中「首都」「中国」已在前文出现。正 logit 除以 penalty，负 logit 乘以 penalty，与 <code>model/model_minimind.py</code> 一致。</p>`;
  }

  function lrView() {
    const preset = lrPresets.find(p => p.id === lrPreset) || lrPresets[0];
    const baseLr = preset.lr;
    const cur = computeMiniMindLr(lrStep, lrTotal, baseLr, warmupRatio);
    const W = 640, H = 228, padL = 56, padR = 18, padT = 26, padB = 32;
    const pw = W - padL - padR, ph = H - padT - padB;
    const xOf = s => padL + (s / lrTotal) * pw;
    const yOf = v => padT + (1 - v / baseLr) * ph;
    const pts = [];
    for (let s = 1; s <= lrTotal; s += 4) {
      const r = computeMiniMindLr(s, lrTotal, baseLr, warmupRatio);
      pts.push(`${xOf(s).toFixed(1)},${yOf(r.value).toFixed(1)}`);
    }
    const endPt = computeMiniMindLr(lrTotal, lrTotal, baseLr, warmupRatio);
    pts.push(`${xOf(lrTotal).toFixed(1)},${yOf(endPt.value).toFixed(1)}`);
    const cx = xOf(lrStep), cy = yOf(cur.value), wx = xOf(cur.warmup);
    const floorY = yOf(baseLr * 0.1);

    return `<div class="lab-toolbar">
        <div class="segmented" role="group" aria-label="训练阶段默认学习率">
          ${lrPresets.map(p => `<button data-lr-preset="${p.id}" aria-pressed="${p.id===lrPreset}">${p.label}</button>`).join('')}
        </div>
        <span class="micro-label">上游 #866 / #960 · <a class="source-card-link" href="#/source/trainer/trainer_utils.py?line=57">get_lr() 源码</a></span>
      </div>
      <div class="lr-chart-wrap">
        <svg class="lr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="MiniMind 学习率 Warmup 与余弦退火曲线">
          ${cur.warmup > 0 ? `<rect x="${padL}" y="${padT}" width="${Math.max(2, wx - padL).toFixed(1)}" height="${ph}" fill="var(--lab-orange)" opacity="0.12"></rect>` : ''}
          <line x1="${padL}" y1="${padT}" x2="${W-padR}" y2="${padT}" stroke="var(--lab-line)" stroke-dasharray="3 4"></line>
          <line x1="${padL}" y1="${floorY.toFixed(1)}" x2="${W-padR}" y2="${floorY.toFixed(1)}" stroke="var(--lab-line)" stroke-dasharray="4 4"></line>
          <line x1="${padL}" y1="${padT+ph}" x2="${W-padR}" y2="${padT+ph}" stroke="var(--lab-line)"></line>
          <text x="${padL-8}" y="${padT+4}" text-anchor="end" font-size="10" fill="var(--lab-muted)" font-family="var(--mono)">1.0×lr</text>
          <text x="${padL-8}" y="${(floorY+4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--lab-muted)" font-family="var(--mono)">0.1×lr</text>
          <text x="${padL-8}" y="${padT+ph+4}" text-anchor="end" font-size="10" fill="var(--lab-muted)" font-family="var(--mono)">0</text>
          <text x="${padL}" y="${H-10}" font-size="10" fill="var(--lab-muted)" font-family="var(--mono)">step 1</text>
          ${cur.warmup > 0 ? `<line x1="${wx.toFixed(1)}" y1="${padT}" x2="${wx.toFixed(1)}" y2="${padT+ph}" stroke="var(--lab-orange)" stroke-dasharray="2 3" opacity="0.55"></line><text x="${Math.min(W - padR - 64, Math.max(padL, wx)).toFixed(1)}" y="${padT - 8}" text-anchor="${wx - padL < 36 ? 'start' : 'middle'}" font-size="10" fill="var(--lab-orange)" font-family="var(--mono)">warmup ${cur.warmup}</text>` : ''}
          <text x="${W-padR}" y="${H-10}" text-anchor="end" font-size="10" fill="var(--lab-muted)" font-family="var(--mono)">step ${lrTotal}</text>
          <polyline fill="none" stroke="var(--lab-cyan)" stroke-width="2.5" points="${pts.join(' ')}"></polyline>
          <line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT+ph}" stroke="var(--lab-lime)" stroke-dasharray="2 3" opacity="0.7"></line>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="var(--lab-lime)"></circle>
        </svg>
      </div>
      <div class="lr-stats" aria-live="polite">
        <div><strong>${fmtLr(cur.value)}</strong><span>当前学习率（${(cur.value / baseLr * 100).toFixed(1)}% 峰值）</span></div>
        <div><strong>${cur.phase === 'warmup' ? '线性预热' : '余弦退火'}</strong><span>Step ${lrStep} / ${lrTotal}（1-based）</span></div>
        <div><strong>${cur.warmup} 步</strong><span>Warmup 步数（ratio = ${(warmupRatio * 100).toFixed(0)}%）</span></div>
      </div>
      <div class="lr-controls">
        <label>
          <span>--warmup_ratio <output>${warmupRatio.toFixed(2)}（${(warmupRatio * 100).toFixed(0)}%）</output></span>
          <input type="range" data-lfield="warmup" min="0" max="0.25" step="0.01" value="${warmupRatio}" aria-label="Warmup 比例" />
        </label>
        <label>
          <span>当前训练步数 current_step <output>${lrStep} / ${lrTotal}</output></span>
          <input type="range" data-lfield="step" min="1" max="${lrTotal}" step="1" value="${lrStep}" aria-label="当前训练步数" />
        </label>
      </div>
      <div class="lab-explanation"><span class="explanation-dot"></span><p>${cur.warmup === 0
        ? '默认 warmup_ratio = 0.0，与旧版完全一致：从峰值 lr 直接按余弦衰减到 0.1 × lr，末尾保留 10% 学习率防止参数过早停滞。'
        : cur.phase === 'warmup'
          ? `当前处于线性预热阶段（1 ≤ step ≤ ${cur.warmup}）：lr × current_step / warmup。上游 #960 修正为 1-based 对齐，确保第 ${cur.warmup} 步刚好到达 1.0 × lr 峰值。`
          : `当前处于余弦退火阶段（step > ${cur.warmup}）：lr × (0.1 + 0.45 × (1 + cos(π · (step - warmup) / (total - warmup))))，平滑降向 0.1 × lr。`}</p></div>`;
  }

  function render(){
    const focused=document.activeElement;
    const key=root.contains(focused)&&focused?.dataset.act;
    root.innerHTML=`<div class="lab-panel" data-experiment="${info.id}">${({
      tokens: tokenView,
      training: trainingView,
      attention: attentionView,
      labels: labelsView,
      cache: cacheView,
      sampling: samplingView,
      lr: lrView,
    })[id]()}</div>`;
    if(key)root.querySelector(`[data-act="${key}"]:not(:disabled)`)?.focus({preventScroll:true});
  }
  function click(e){
    const button=e.target.closest('button'); if(!button)return;
    if(button.dataset.query!==undefined){selected=+button.dataset.query;render();return;}
    if(button.dataset.mode){mode=button.dataset.mode;render();return;}
    if(button.dataset.cache){cached=button.dataset.cache==='on';render();return;}
    if(button.dataset.sampleMode){doSample=button.dataset.sampleMode==='sample';render();return;}
    if(button.dataset.lrPreset){lrPreset=button.dataset.lrPreset;render();return;}
    if(button.dataset.stage!==undefined){stop();step=+button.dataset.stage;render();return;}
    const a=button.dataset.act;
    if(a==='play'){ if(playing)stop();else{if(step===maxStep())step=0;playing=true;timer=setInterval(()=>{if(step>=maxStep()){stop();}else{step++;}render();},reduceMotion()?2400:1800);} }
    else if(a==='next'){stop();step=Math.min(maxStep(),step+1);}
    else if(a==='prev'){stop();step=Math.max(0,step-1);}
    else if(a==='reset'){stop();step=0;}
    render();
  }
  function change(e){
    if(e.target.dataset.field==='sample'){sample=e.target.value;stop();step=0;render();}
    if(e.target.dataset.field==='heads'){kvHeads=+e.target.value;render();}
  }
  function input(e){
    if(e.target.dataset.field==='length'){
      cacheLength=+e.target.value;
      const box=root.querySelector('.memory-result');
      const mem=2*8*cacheLength*kvHeads*96*2/1024/1024;
      box.querySelector('strong').innerHTML=`${mem.toFixed(1)} <small>MiB</small>`;
      e.target.nextElementSibling.textContent=cacheLength.toLocaleString()+' Token';
      return;
    }
    const sf=e.target.dataset.sfield;
    if(sf){
      const val=+e.target.value;
      if(sf==='temp')temperature=val;
      else if(sf==='topk')topK=val;
      else if(sf==='topp')topP=val;
      else if(sf==='rep')repPenalty=val;
      const sel=`[data-sfield="${sf}"]`;
      render();
      root.querySelector(sel)?.focus({preventScroll:true});
      return;
    }
    const lf=e.target.dataset.lfield;
    if(lf){
      const val=+e.target.value;
      if(lf==='warmup')warmupRatio=val;
      else if(lf==='step')lrStep=val;
      const sel=`[data-lfield="${lf}"]`;
      render();
      root.querySelector(sel)?.focus({preventScroll:true});
    }
  }
  root.addEventListener('click',click);root.addEventListener('change',change);root.addEventListener('input',input);
  function visibility(){if(document.hidden){stop();render();}} document.addEventListener('visibilitychange',visibility);
  render();
  return ()=>{stop();root.removeEventListener('click',click);root.removeEventListener('change',change);root.removeEventListener('input',input);document.removeEventListener('visibilitychange',visibility);};
}
