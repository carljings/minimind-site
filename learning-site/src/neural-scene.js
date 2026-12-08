// PLATE 01 · 交互式大模型数据流图解（V7.1）
// 替代原抽象 3D 线框，直观展示 Pretrain / SFT 掩码 / RLHF·GRPO / Qwen4 3:1 混合架构。
// 所有 MiniMind-3 Token ID 均实测自仓库 model/tokenizer.json（6,400 词表）；概率与打分为教学示意。

const esc = s => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const PRETRAIN_SAMPLES = [
  {
    id: 'capital',
    label: '中国的首都是',
    note: '真实 BPE 贪心合并为「首」+「都是」（词表无整词「首都」）',
    tokens: [
      { text: '中国', id: 1405, vec: [78, 32, 61, 88, 24] },
      { text: '的', id: 296, vec: [28, 54, 42, 19, 63] },
      { text: '首', id: 1408, vec: [64, 71, 29, 52, 81] },
      { text: '都是', id: 2462, vec: [45, 83, 57, 74, 38] },
    ],
    candidates: [
      { text: '北京', id: 5412, prob: 72, top: true },
      { text: '一个', id: 466, prob: 11 },
      { text: '历史', id: 1874, prob: 6 },
      { text: '世界', id: 1950, prob: 4 },
    ],
    restProb: 7,
  },
  {
    id: 'hello',
    label: '你好',
    note: '高频双字词「你好」6 个 UTF-8 字节直接压成 1 个 Token（1968）',
    tokens: [
      { text: '你好', id: 1968, vec: [86, 44, 73, 59, 68] },
    ],
    candidates: [
      { text: '！', id: 1364, prob: 42, top: true },
      { text: '，', id: 294, prob: 31 },
      { text: '请问', id: 5736, prob: 14 },
      { text: '欢迎', id: 2804, prob: 6 },
    ],
    restProb: 7,
  },
  {
    id: 'llm',
    label: '大模型的原理是',
    note: '「模型的」高频连用被直接合并为单个 Token（3457）',
    tokens: [
      { text: '大', id: 565, vec: [52, 66, 31, 79, 44] },
      { text: '模型的', id: 3457, vec: [84, 72, 63, 41, 90] },
      { text: '原理', id: 3817, vec: [61, 39, 85, 67, 50] },
      { text: '是', id: 357, vec: [34, 58, 46, 28, 71] },
    ],
    candidates: [
      { text: '通过', id: 642, prob: 38, top: true },
      { text: '预测', id: 2202, prob: 29 },
      { text: '基于', id: 2061, prob: 18 },
      { text: '利用', id: 1641, prob: 9 },
    ],
    restProb: 6,
  },
];

// 真实 MiniMind-3 ChatML 单轮对话 Token 序列（12 格，桌面端零横向裁切）
const SFT_TOKENS = [
  { text: '<s>', id: 1, role: 'sys', mask: false, title: '<|im_start|>' },
  { text: 'user', id: '832…', role: 'user', mask: false, title: 'us(832)+er(311)' },
  { text: '你好', id: 1968, role: 'user', mask: false },
  { text: '</s>', id: 2, role: 'sys', mask: false, title: '<|im_end|>' },
  { text: '<s>', id: 1, role: 'sys', mask: false, title: '<|im_start|>' },
  { text: 'asst', id: '1388…', role: 'sys', mask: false, title: 'assistant: ass(1388)+ist(570)+ant(811)' },
  { text: '我', id: 463, role: 'ans', mask: true },
  { text: '是', id: 357, role: 'ans', mask: true },
  { text: 'AI', id: 1339, role: 'ans', mask: true },
  { text: '助手', id: 5127, role: 'ans', mask: true },
  { text: '。', id: 302, role: 'ans', mask: true },
  { text: '</s>', id: 2, role: 'ans', mask: true, title: '<|im_end|>' },
];

// 精确均值 μ = +0.50, unbiased=False 标准差 σ = sqrt(17.5/6) ≈ 1.7078
const GRPO_ROLLOUTS = [
  { no: '#1', text: '调计算器 → −247（格式+结果全对）', reward: '+3.0', adv: 1.46, dir: 'pos', act: '↑ 强拉升' },
  { no: '#2', text: '竖式借位 → −247（正确但偏啰嗦）', reward: '+2.0', adv: 0.88, dir: 'pos', act: '↑ 拉升' },
  { no: '#3', text: '调工具成功，漏写负号 247', reward: '+1.0', adv: 0.29, dir: 'pos', act: '↑ 略升' },
  { no: '#4', text: '格式正确，口算误算为 −257', reward: '0.0', adv: -0.29, dir: 'neg', act: '↓ 略压' },
  { no: '#5', text: '未验算直接猜测 −147', reward: '−1.0', adv: -0.88, dir: 'neg', act: '↓ 压低' },
  { no: '#6', text: '标签未闭合且输出重复乱码', reward: '−2.0', adv: -1.46, dir: 'neg', act: '↓ 强压低' },
];

const QWEN4_ROUTING_PRESETS = [
  { token: '「北京」', experts: [12, 41, 67, 108, 134, 179, 211, 244], domain: '地理 / 实体知识' },
  { token: '「def 」', experts: [5, 29, 88, 114, 152, 166, 203, 238], domain: 'Python 代码语法' },
  { token: '「∫ x dx」', experts: [19, 54, 73, 121, 147, 185, 222, 251], domain: '符号数学推理' },
  { token: '「因此」', experts: [8, 36, 95, 102, 160, 192, 217, 233], domain: '逻辑连接与归纳' },
];

const MODES = {
  pretrain: {
    id: 'pretrain',
    short: 'Pretrain',
    labHref: '#/lab/training',
    labText: '打开训练闭环实验',
    footnote: 'Token ID 实测自 model/tokenizer.json（6,400 词表）；候选概率为教学示意值。',
    stages: [
      { no: '01', short: '分词与查表', detail: '先用 BPE 把汉字切成词表编号（Token ID），再按编号查 Embedding 表，把每个编号展开成 768 个小数。' },
      { no: '02', short: '8 层加工', detail: '向量依次穿过 8 层 Transformer（RMSNorm → GQA 注意力读前文 → SwiGLU 前馈加工），形状始终保持 [1, L, 768]。' },
      { no: '03', short: '概率猜词', detail: '取末位 768 维向量，经 lm_head 给全部 6,400 词打分，Softmax 转为概率后选出下一词。' },
    ],
  },
  sft: {
    id: 'sft',
    short: 'SFT 掩码',
    labHref: '#/lab/labels',
    labText: '打开 SFT 掩码实验',
    footnote: '对照 dataset/lm_dataset.py；下方 83.6% / 16.4% 为 Colab T4 实测全数据集占比。',
    stages: [
      { no: '01', short: '角色封装', detail: '把用户提问和助手回答包进 <|im_start|> / <|im_end|> 对话模板，所有 Token 都会完整做前向计算。' },
      { no: '02', short: '盖 −100 遮罩', detail: 'PyTorch 交叉熵默认 ignore_index=-100：系统标记与用户提问全部盖灰跳过，防止模型死记硬背题目。' },
      { no: '03', short: '只训回答段', detail: '只有绿色 assistant 回答段（含结束符 </s>）计入 Loss 并回传梯度，让模型学会「看题作答 + 及时停笔」。' },
    ],
  },
  rlhf: {
    id: 'rlhf',
    short: 'RLHF · GRPO',
    labHref: '#/lab/rl-algo',
    labText: '打开 RL 算法工作台',
    footnote: '题目取自 Colab RLVR 实训；Aᵢ = (rᵢ − μ) / σ（unbiased=False，μ=+0.50, σ≈1.71）。',
    stages: [
      { no: '01', short: '同题采 6 份', detail: '面对同一道算术题，策略模型并行采样 G=6 条完整候选轨迹（含思考与工具调用），无需额外 Critic 网络。' },
      { no: '02', short: '组内比高低', detail: '规则验真打分后减去组均分 μ 再除以 σ：高于平均分的获正优势 A>0（绿），低于平均分的获负优势 A<0（橙）。' },
      { no: '03', short: '拉优压劣', detail: '策略梯度把高分路径概率拉高、低分路径概率压低，同时由冻结参考模型 π_ref 的 KL 惩罚防止跑偏乱码。' },
    ],
  },
  qwen4: {
    id: 'qwen4',
    short: 'Qwen4 3:1',
    labHref: '#/lab/qwen4',
    labText: '打开 Qwen4 架构台',
    footnote: '依据 Qwen4-35B-A3B 公开架构参数；256 专家路由点亮位置为教学示意。',
    stages: [
      { no: '01', short: 'L2 记忆表', detail: '第 2 层挂载 ~20.5B Engram 静态 N-gram 表，常见实体/短语 O(1) 直接查表命中，可卸载至主机内存省显存。' },
      { no: '02', short: '3:1 混合栈', detail: '40 层按「3 层 GatedDeltaNet（定长状态）+ 1 层 QSA（稀疏回查）」重复 10 组，把 1M 长文 KV 显存压降约 75%。' },
      { no: '03', short: '256 选 8 专家', detail: '每个 Token 只唤醒 256 个路由专家中的 8 个 + 1 个共享专家，35B 总参每次推理仅激活约 3.8B（~10.9%）。' },
    ],
  },
};

const MODE_ORDER = ['pretrain', 'sft', 'rlhf', 'qwen4'];

export function neuralSceneMarkup() {
  return `<section class="df-widget" aria-label="交互式大模型数据流图解" data-mode="pretrain" data-stage="0">
    <div class="df-head">
      <div class="df-tabs" role="tablist" aria-label="演示模式">
        ${MODE_ORDER.map((id, i) => `<button type="button" role="tab" data-df-mode="${id}" aria-selected="${i === 0}">${esc(MODES[id].short)}</button>`).join('')}
      </div>
      <button type="button" class="df-play-btn" data-df-play aria-pressed="false">
        <span data-df-play-icon>▶</span><span data-df-play-txt>逐步演示</span>
      </button>
    </div>

    <div class="df-stage" data-df-stage></div>

    <div class="df-stepper" role="group" aria-label="演示步骤" data-df-stepper></div>

    <div class="df-explain">
      <p data-df-detail></p>
    </div>

    <div class="df-foot">
      <span data-df-footnote></span>
      <a class="df-deep-link" data-df-link href="#/lab/training">打开训练闭环实验 →</a>
    </div>
  </section>`;
}

function renderPretrain(sampleIdx, stage, activeLayer) {
  const s = PRETRAIN_SAMPLES[sampleIdx];
  const seqLen = s.tokens.length;
  const s0 = stage === 0;
  const s1 = stage === 1;
  const s2 = stage === 2;

  return `<div class="df-pretrain">
    <div class="df-subbar">
      <span class="df-sub-lbl">输入文本</span>
      <div class="df-sample-chips" role="group" aria-label="切换示例句子">
        ${PRETRAIN_SAMPLES.map((p, i) => `<button type="button" class="df-chip ${i === sampleIdx ? 'is-on' : ''}" data-df-sample="${i}">${esc(p.label)}</button>`).join('')}
      </div>
    </div>

    <div class="df-band ${s0 ? 'is-active' : 'is-done'}">
      <div class="df-band-head">
        <b>① 分词 &amp; Embedding 查表</b>
        <code>[1, ${seqLen}] → [1, ${seqLen}, 768]</code>
      </div>
      <div class="df-tok-row">
        ${s.tokens.map((t, idx) => `<div class="df-tok-card ${idx === seqLen - 1 && s2 ? 'is-focus' : ''}">
          <span class="df-tok-txt">${esc(t.text)}</span>
          <code class="df-tok-id">#${t.id}</code>
          <div class="df-vec-bars" aria-hidden="true">${t.vec.map(h => `<i style="height:${Math.max(3, Math.round(h * 0.13))}px"></i>`).join('')}</div>
        </div>`).join('')}
        <div class="df-tok-card is-ghost" aria-label="待预测位置">
          <span class="df-tok-txt">${s2 ? esc(s.candidates[0].text) : '?'}</span>
          <code class="df-tok-id">${s2 ? `#${s.candidates[0].id}` : '预测'}</code>
          <div class="df-tok-tag">${s2 ? `${s.candidates[0].prob}%` : 'NEXT'}</div>
        </div>
      </div>
      <div class="df-band-hint">${esc(s.note)}</div>
    </div>

    <div class="df-arrow" aria-hidden="true">↓</div>

    <div class="df-band ${s1 ? 'is-active' : (s2 ? 'is-done' : 'is-dim')}">
      <div class="df-band-head">
        <b>② 8 层 Transformer Block</b>
        <code>GQA (8Q/4KV) + SwiGLU</code>
      </div>
      <div class="df-layer-row">
        ${Array.from({ length: 8 }, (_, i) => {
          const isCur = s1 && i === activeLayer;
          const isPass = (s1 && i < activeLayer) || s2;
          return `<div class="df-lbox ${isCur ? 'is-cur' : isPass ? 'is-pass' : ''}"><span>L${i + 1}</span></div>`;
        }).join('')}
      </div>
      <div class="df-op-strip">
        <span>RMSNorm</span><i>→</i><span>因果注意力读前文</span><i>→</i><span>+残差</span><i>→</i><span>SwiGLU 前馈</span>
      </div>
    </div>

    <div class="df-arrow" aria-hidden="true">↓</div>

    <div class="df-band ${s2 ? 'is-active' : 'is-dim'}">
      <div class="df-band-head">
        <b>③ lm_head 词表打分 → Softmax 概率</b>
        <code>末位 [768] → V=6,400</code>
      </div>
      <div class="df-prob-list">
        ${s.candidates.map(c => `<div class="df-prob-row ${c.top ? 'is-top' : ''}">
          <span class="df-prob-tok">${esc(c.text)} <code>#${c.id}</code></span>
          <div class="df-prob-track"><i style="width:${s2 ? c.prob : 12}%"></i></div>
          <strong class="df-prob-val">${c.prob}%</strong>
        </div>`).join('')}
        <div class="df-prob-rest">其余 6,396 个词合计约 ${s.restProb}%（教学示意分布）</div>
      </div>
    </div>
  </div>`;
}

function renderSft(stage) {
  const showMask = stage >= 1;
  const showGrad = stage === 2;
  return `<div class="df-sft">
    <div class="df-subbar">
      <span class="df-sub-lbl">单轮对话样本</span>
      <span class="df-sub-note">用户：「你好」 → 助手：「我是AI助手。」</span>
    </div>

    <div class="df-sft-legend">
      <span><i class="lg-sys"></i>模板/提问（只读前向）</span>
      <span><i class="lg-ans"></i>助手回答（计入 Loss）</span>
    </div>

    <div class="df-sft-grid">
      <div class="df-sft-row-lbl">输入<br/><code>input</code></div>
      <div class="df-sft-cells">
        ${SFT_TOKENS.map(t => `<div class="df-scell is-${t.role}" title="${esc(t.title || t.text)}">
          <b>${esc(t.text)}</b><small>${esc(t.id)}</small>
        </div>`).join('')}
      </div>

      <div class="df-sft-row-lbl">标签<br/><code>labels</code></div>
      <div class="df-sft-cells">
        ${SFT_TOKENS.map(t => {
          if (!showMask) {
            return `<div class="df-scell is-wait"><b>${esc(t.text)}</b><small>待遮罩</small></div>`;
          }
          return t.mask
            ? `<div class="df-scell is-score ${showGrad ? 'is-pulse' : ''}"><b>✓ 算分</b><small>${showGrad ? '← 梯度' : 'Loss'}</small></div>`
            : `<div class="df-scell is-masked"><b>−100</b><small>跳过</small></div>`;
        }).join('')}
      </div>
    </div>

    <div class="df-sft-ratio">
      <div class="df-ratio-head">
        <span>Colab T4 全量 SFT 实测监督比例</span>
        <code>effective = 16.4%</code>
      </div>
      <div class="df-ratio-bar">
        <div class="is-masked" style="width:83.6%">83.6% 遮罩 (−100)</div>
        <div class="is-score" style="width:16.4%">16.4%</div>
      </div>
    </div>

    <div class="df-sft-cards">
      <div class="${stage === 0 ? 'is-on' : ''}"><strong>前向传播：100% 参与</strong><span>Attention 必须读懂题目，才能预测答案。</span></div>
      <div class="${showGrad ? 'is-on-ok' : ''}"><strong>反向更新：仅回答段</strong><span>题目不背诵，错误只从助手字眼往回追责。</span></div>
    </div>
  </div>`;
}

function renderGrpo(stage) {
  const showAdv = stage >= 1;
  const showAct = stage === 2;
  return `<div class="df-grpo">
    <div class="df-grpo-prompt">
      <span class="df-tag-plum">SAME PROMPT</span>
      <strong>计算 6511 − 6758 = ?</strong>
      <code>标准答案 −247</code>
    </div>

    <div class="df-grpo-stats">
      <span>并行采样 <b>G = 6</b></span>
      <span>组均分 <b>μ = +0.50</b></span>
      <span>标准差 <b>σ = 1.71</b></span>
      <span class="is-kl">✓ 无 Critic · KL 约束 π_ref</span>
    </div>

    <div class="df-grpo-list">
      ${GRPO_ROLLOUTS.map(r => {
        const halfPct = showAdv ? Math.min(48, (Math.abs(r.adv) / 1.55) * 48) : 0;
        const left = r.dir === 'pos' ? 50 : 50 - halfPct;
        return `<div class="df-grow ${showAct ? `is-${r.dir}` : ''}">
          <div class="df-grow-info">
            <code>${r.no}</code>
            <span>${esc(r.text)}</span>
          </div>
          <div class="df-grow-bar" aria-hidden="true">
            <b class="df-zero"></b>
            <i class="is-${r.dir}" style="left:${left}%;width:${halfPct}%"></i>
          </div>
          <div class="df-grow-val">
            ${showAct
              ? `<strong class="is-${r.dir}">${r.act}</strong>`
              : showAdv
                ? `<code class="is-${r.dir}">A=${r.adv > 0 ? '+' : ''}${r.adv.toFixed(2)}</code>`
                : `<code>r=${r.reward}</code>`}
          </div>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

function renderQwen4(stage, routeIdx) {
  const preset = QWEN4_ROUTING_PRESETS[routeIdx];
  const activeSet = new Set(preset.experts);
  return `<div class="df-qwen">
    <div class="df-qwen-kpis">
      <div><span>总参数</span><strong>35B</strong></div>
      <div><span>单次激活</span><strong>3.8B (10.9%)</strong></div>
      <div><span>最长上下文</span><strong>1M tok</strong></div>
      <div><span>混合比例</span><strong>30 : 10</strong></div>
    </div>

    <div class="df-band ${stage <= 1 ? 'is-active' : 'is-done'}">
      <div class="df-band-head">
        <b>40 层 3:1 混合堆叠（10 组）</b>
        <code>${stage === 0 ? 'L2 挂载 ~20.5B Engram 表' : 'KV 显存较全注意力省 ~75%'}</code>
      </div>
      <div class="df-q4-stack">
        ${Array.from({ length: 40 }, (_, i) => {
          const layerNo = i + 1;
          const isQsa = layerNo % 4 === 0;
          const isEngram = layerNo === 2;
          return `<span class="df-ql ${isQsa ? 'is-qsa' : 'is-dlt'} ${isEngram ? 'is-engram' : ''} ${stage === 0 && isEngram ? 'is-hi' : ''}" title="Layer ${layerNo}: ${isQsa ? 'QSA 稀疏注意力' : 'GatedDeltaNet 定长状态'}${isEngram ? ' + Engram 20.5B 表' : ''}">${isEngram ? 'L2' : isQsa ? 'Q' : ''}</span>`;
        }).join('')}
      </div>
      <div class="df-q4-legend">
        <span><i class="lg-dlt"></i>GatedDeltaNet ×30（定长 O(1)）</span>
        <span><i class="lg-qsa"></i>QSA ×10（稀疏检索）</span>
        <span><i class="lg-eng"></i>L2 Engram 表（~20.5B）</span>
      </div>
    </div>

    <div class="df-band ${stage === 2 ? 'is-active' : 'is-dim'}">
      <div class="df-band-head">
        <b>MoE 路由：当前 ${esc(preset.token)} → 256 选 8 专家</b>
        <button type="button" class="df-route-btn" data-df-reroute>换词重路由 ↻</button>
      </div>
      <div class="df-moe-dots" aria-label="256 个路由专家矩阵，高亮 8 个激活专家">
        ${Array.from({ length: 256 }, (_, i) => `<i class="${activeSet.has(i) ? 'on' : ''}"></i>`).join('')}
      </div>
      <div class="df-moe-foot">
        <span>+ 1 个共享专家常驻</span>
        <code>激活偏好：${esc(preset.domain)}</code>
      </div>
    </div>
  </div>`;
}

export function mountNeuralScene(container) {
  const widget = container?.matches?.('.df-widget') ? container : container?.querySelector('.df-widget');
  if (!widget) return () => {};

  const stageEl = widget.querySelector('[data-df-stage]');
  const stepperEl = widget.querySelector('[data-df-stepper]');
  const detailEl = widget.querySelector('[data-df-detail]');
  const footEl = widget.querySelector('[data-df-footnote]');
  const linkEl = widget.querySelector('[data-df-link]');
  const playBtn = widget.querySelector('[data-df-play]');
  const playIcon = widget.querySelector('[data-df-play-icon]');
  const playTxt = widget.querySelector('[data-df-play-txt]');

  let mode = 'pretrain';
  let stage = 0;
  let sampleIdx = 0;
  let routeIdx = 0;
  let activeLayer = 0;
  let playing = false;
  let timer = 0;
  let layerTimer = 0;

  function stopLayerSweep() {
    if (layerTimer) {
      clearInterval(layerTimer);
      layerTimer = 0;
    }
  }

  function startLayerSweep() {
    stopLayerSweep();
    if (mode !== 'pretrain' || stage !== 1) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      activeLayer = 7;
      return;
    }
    activeLayer = 0;
    layerTimer = setInterval(() => {
      if (!widget.isConnected || mode !== 'pretrain' || stage !== 1) {
        stopLayerSweep();
        return;
      }
      activeLayer = (activeLayer + 1) % 8;
      widget.querySelectorAll('.df-lbox').forEach((box, idx) => {
        box.classList.toggle('is-cur', idx === activeLayer);
        box.classList.toggle('is-pass', idx < activeLayer);
      });
    }, 240);
  }

  function stopAuto() {
    playing = false;
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
    playBtn.setAttribute('aria-pressed', 'false');
    playIcon.textContent = '▶';
    playTxt.textContent = '逐步演示';
  }

  function startAuto() {
    stopAuto();
    playing = true;
    playBtn.setAttribute('aria-pressed', 'true');
    playIcon.textContent = '⏸';
    playTxt.textContent = '暂停';
    timer = setInterval(() => {
      if (!widget.isConnected) {
        stopAuto();
        return;
      }
      if (stage < 2) {
        stage += 1;
      } else {
        stage = 0;
        if (mode === 'qwen4') routeIdx = (routeIdx + 1) % QWEN4_ROUTING_PRESETS.length;
      }
      paint();
    }, 2200);
  }

  function paint() {
    const m = MODES[mode];
    widget.dataset.mode = mode;
    widget.dataset.stage = String(stage);

    widget.querySelectorAll('[data-df-mode]').forEach(btn => {
      btn.setAttribute('aria-selected', String(btn.dataset.dfMode === mode));
    });

    if (mode === 'pretrain') stageEl.innerHTML = renderPretrain(sampleIdx, stage, activeLayer);
    else if (mode === 'sft') stageEl.innerHTML = renderSft(stage);
    else if (mode === 'rlhf') stageEl.innerHTML = renderGrpo(stage);
    else stageEl.innerHTML = renderQwen4(stage, routeIdx);

    stepperEl.innerHTML = m.stages
      .map((st, idx) => `<button type="button" data-df-step="${idx}" aria-pressed="${idx === stage}"><span>${st.no}</span><b>${esc(st.short)}</b></button>`)
      .join('');

    detailEl.textContent = m.stages[stage].detail;
    footEl.textContent = m.footnote;
    linkEl.href = m.labHref;
    linkEl.textContent = `${m.labText} →`;

    startLayerSweep();
  }

  function onClick(e) {
    const modeBtn = e.target.closest('[data-df-mode]');
    if (modeBtn) {
      mode = modeBtn.dataset.dfMode;
      stage = mode === 'pretrain' ? 2 : 1; // 默认落在该模式信息量最直观的一步
      activeLayer = 0;
      paint();
      return;
    }
    const stepBtn = e.target.closest('[data-df-step]');
    if (stepBtn) {
      stopAuto();
      stage = Number(stepBtn.dataset.dfStep);
      activeLayer = 0;
      paint();
      return;
    }
    const sampleBtn = e.target.closest('[data-df-sample]');
    if (sampleBtn) {
      sampleIdx = Number(sampleBtn.dataset.dfSample);
      paint();
      return;
    }
    if (e.target.closest('[data-df-reroute]')) {
      routeIdx = (routeIdx + 1) % QWEN4_ROUTING_PRESETS.length;
      stage = 2;
      paint();
      return;
    }
    if (e.target.closest('[data-df-play]')) {
      if (playing) {
        stopAuto();
      } else {
        stage = 0;
        activeLayer = 0;
        paint();
        startAuto();
      }
    }
  }

  // 初次进入默认展示 Pretrain 完整预测态（第 03 步：同时看清分词 ID + 8 层 + 北京 72% 概率条），一眼看懂！
  stage = 2;
  paint();
  widget.addEventListener('click', onClick);

  return () => {
    stopAuto();
    stopLayerSweep();
    widget.removeEventListener('click', onClick);
  };
}
