// V8.2 新增三台 Transformer 基础铜版全景 SVG 交互仪器：
//   Lab 02 · FIG. L02 — Transformer 架构全景：Decoder Block（Pre/Post-Norm）、三大家族与 RoPE 二维旋转
//   Lab 03 · FIG. L03 — Q / K / V 矩阵投影与缩放点积手算（d_k=4 精确算术 + ÷√d_k 饱和对照）
//   Lab 04 · FIG. L04 — 多头注意力：MHA · GQA · MQA 与 Concat + W_o 跨头融合
// 零内联事件（严格 CSP 兼容），共享 src/svg-plate.js 铜版印刷语法与 rAF 脉冲驱动。

import {
  nextPlateUid, esc, clamp, reduceMotion,
  plateDefs, plateChrome, plateWrap, crosshair, createPulseRunner,
} from './svg-plate.js';

// =========================================================================
// LAB 02 · FIG. L02 — Transformer Block 全解剖 × 三大家族 × RoPE 旋转相位
// =========================================================================
const BLOCK_STEPS = [
  {
    id: 'ln1', no: '01', name: 'RMSNorm 1', short: 'input_ln',
    shape: '[B, L, 768]', params: '768', cross: false, line: 50,
    text: '在进入注意力前用均方根稳住每个 Token 向量的尺度（仅除 RMS、不减均值），防止大幅值激活主导点积。先升 float32 计算再转回原 dtype。',
    code: 'x_norm = self.input_layernorm(hidden_states)\n# (x / sqrt(mean(x^2) + 1e-6)) * weight',
  },
  {
    id: 'qkv', no: '02', name: 'QKV + QK-Norm + RoPE', short: 'QKV/RoPE',
    shape: 'Q:8×96 · KV:4×96', params: '1,179,840', cross: false, line: 113,
    text: '经 q_proj/k_proj/v_proj 拆成 8 个 Q 头与 4 个 KV 头；RoPE 旋转前先做逐头 QK-Norm（+192 参数），再用 cos/sin 旋转注入相对位置。',
    code: 'xq, xk, xv = self.q_proj(x), self.k_proj(x), self.v_proj(x)\nxq, xk = self.q_norm(xq), self.k_norm(xk)\nxq, xk = apply_rotary_pos_emb(xq, xk, cos, sin)',
  },
  {
    id: 'gqa', no: '03', name: 'GQA 因果注意力', short: 'GQA Attn',
    shape: '[B, 8, L, 96]', params: '0 (纯计算)', cross: true, line: 124,
    text: '整个 Block 唯一跨 Token 交流的通道！repeat_kv(×2) 让每 2 个 Q 共享 1 组 KV，按 softmax(QKᵀ/√96 + Mask)·V 聚合前文信息。',
    code: 'xk, xv = repeat_kv(xk, 2), repeat_kv(xv, 2)\nscores = (xq @ xk.transpose(-2, -1)).float() / math.sqrt(96)',
  },
  {
    id: 'oproj', no: '04', name: 'Concat + o_proj (W_o)', short: 'o_proj',
    shape: '[B, L, 768]', params: '589,824', cross: false, line: 132,
    text: '把 8 个 96 维头拼接回 768 维后，必须乘以 W_o [768×768] 做跨头线性融合，让不同头的语义线索充分混合，再汇入残差流 (+1)。',
    code: 'output = output.transpose(1, 2).reshape(bsz, seq_len, -1)\nhidden_states = residual + self.o_proj(output)',
  },
  {
    id: 'ln2', no: '05', name: 'RMSNorm 2', short: 'post_ln',
    shape: '[B, L, 768]', params: '768', cross: false, line: 198,
    text: '注意力批注写回残差流后，再次用 RMSNorm 稳定尺度，准备送入 SwiGLU 门控前馈网络。',
    code: 'h_norm = self.post_attention_layernorm(hidden_states)',
  },
  {
    id: 'swiglu', no: '06', name: 'SwiGLU 门控 FFN', short: 'SwiGLU',
    shape: '768→2432→768', params: '5,603,328 (76%)', cross: false, line: 145,
    text: '逐 Token 独立消化特征！gate_proj 过 SiLU 做软开关，与 up_proj 逐元素相乘筛选特征，再由 down_proj 压回 768。占单层 76.0% 参数！',
    code: 'return self.down_proj(F.silu(self.gate_proj(x)) * self.up_proj(x))',
  },
  {
    id: 'resid', no: '07', name: '残差直通高速路', short: 'Residual',
    shape: '[B, L, 768]', params: '0 (恒等相加)', cross: false, line: 197,
    text: 'Pre-Norm 保留一条无归一化阻挡的主干 x → +1 → +2。反向求导 ∂y/∂x = I + ∂f/∂x，恒等项 I 让顶层梯度直达底层不消失。',
    code: 'hidden_states = hidden_states + self.mlp(h_norm)\n# 单层总参数精确 = 7,374,528（8 层 + 词表 = 63.912M）',
  },
];

const ROPE_FREQS = [
  { key: 'hi',  label: '高频 i=0 (近距语法)', theta: 0.72 },
  { key: 'mid', label: '中频 i=16 (短语)',    theta: 0.45 },
  { key: 'lo',  label: '低频 i=40 (长程)',    theta: 0.14 },
];

export function mountTransformerLab(container) {
  const uid = nextPlateUid('trf');
  let tab = 'block'; // 'block' | 'families' | 'rope'
  let normStyle = 'pre'; // 'pre' | 'post'
  let step = 2; // 默认高亮 GQA 因果注意力
  let playing = false;
  let timer = 0;
  let posM = 5, posN = 2, freqKey = 'mid';
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="transformer">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="Transformer 视图切换">
        <button type="button" role="tab" data-tab="block" aria-selected="true">A · Decoder Block 全解剖</button>
        <button type="button" role="tab" data-tab="families" aria-selected="false">B · 三大家族与 2017→2026 演进</button>
        <button type="button" role="tab" data-tab="rope" aria-selected="false">C · RoPE 二维旋转相位</button>
      </div>
      <div class="inst-toolbar-right">
        <span data-ctx-slot></span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 430" data-plate-svg role="img" aria-label="Transformer 架构全景与 RoPE 旋转交互图"></svg>`)}
    <div class="inst-console lp-console-row" data-console></div>
    <div class="lp-detail-split" data-detail aria-live="polite"></div>
    <div class="inst-foot">
      <span class="inst-honesty">MiniMind-3 单层精确参数 = <code>7,374,528</code>（Attention <code>24.0%</code> / SwiGLU <code>76.0%</code>），8 层 + 共享词表 + final_norm = <code>63.912M</code>。RoPE 演示取 q₀=(1.0, 0.4), k₀=(0.8, 0.6)。</span>
      <span class="inst-foot-links"><a href="#/source/model/model_minimind.py?line=183">MiniMindBlock 源码 ↗</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const ctxSlot = container.querySelector('[data-ctx-slot]');
  const consoleEl = container.querySelector('[data-console]');
  const detailEl = container.querySelector('[data-detail]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function buildContextSlot() {
    if (tab === 'block') {
      ctxSlot.innerHTML = `<div class="inst-seg" role="group" aria-label="归一化位置">
        <button type="button" data-norm="pre" aria-pressed="${normStyle === 'pre'}">Pre-Norm (现代)</button>
        <button type="button" data-norm="post" aria-pressed="${normStyle === 'post'}">Post-Norm (2017)</button>
      </div>`;
    } else if (tab === 'rope') {
      ctxSlot.innerHTML = `<div class="inst-seg" role="group" aria-label="频率通道">
        ${ROPE_FREQS.map(f => `<button type="button" data-freq="${f.key}" aria-pressed="${f.key === freqKey}">${esc(f.label.split(' ')[0])}</button>`).join('')}
      </div>`;
    } else {
      ctxSlot.innerHTML = `<span class="inst-meta-pill">ATTENTION IS ALL YOU NEED (2017) → 2026</span>`;
    }
  }

  function buildConsole() {
    if (tab === 'block') {
      consoleEl.innerHTML = `<div class="lp-play-group">
          <button type="button" class="lp-btn is-primary" data-act="play">${playing ? 'Ⅱ 暂停' : '▷ 逐步导览'}</button>
          <button type="button" class="lp-btn" data-act="prev" ${step === 0 ? 'disabled' : ''} aria-label="上一步">←</button>
          <button type="button" class="lp-btn" data-act="next" ${step === 6 ? 'disabled' : ''} aria-label="下一步">→</button>
          <code class="lp-step-code">${String(step + 1).padStart(2, '0')} / 07</code>
        </div>
        <span class="inst-micro-note">点击图中任意模块查看精确参数量与 PyTorch 源码 · 切换 Pre/Post-Norm 对比残差高速路</span>`;
    } else if (tab === 'rope') {
      consoleEl.innerHTML = `<div class="lp-sliders-pair">
          <label class="inst-temp-ctrl">
            <span>Query 位置 <code>m</code></span>
            <input type="range" data-pos="m" min="0" max="12" step="1" value="${posM}" aria-label="Query 位置 m" />
            <strong data-out-m>${posM}</strong>
          </label>
          <label class="inst-temp-ctrl">
            <span>Key 位置 <code>n</code></span>
            <input type="range" data-pos="n" min="0" max="12" step="1" value="${posN}" aria-label="Key 位置 n" />
            <strong data-out-n>${posN}</strong>
          </label>
        </div>
        <div class="lp-play-group">
          <button type="button" class="lp-btn is-primary" data-shift="+3">同时平移 m+3, n+3（看点积！）</button>
          <button type="button" class="lp-btn is-ghost" data-shift="reset">重置 (5, 2)</button>
        </div>`;
    } else {
      consoleEl.innerHTML = `<p class="lp-console-caption">现代通用大模型几乎全部采用 <strong>Decoder-Only + Pre-Norm + RMSNorm + RoPE + GQA + SwiGLU</strong>：单一「预测下一词」目标统一翻译、代码、对话与推理，天然支持 KV Cache 流式生成。</p>`;
    }
  }

  function renderBlockSvg() {
    const W = 1200, H = 430;
    const isPre = normStyle === 'pre';
    const isResid = step === 6;
    const hwY = 104; // Residual highway Y
    const branchY = 214; // Attention sub-branch Y

    const box = (idx, x, y, w, h, title, sub, tone = 'accent') => {
      const active = step === idx;
      const cls = tone === 'ok' ? 'lp-die-ok' : tone === 'warm' ? 'lp-die-warm' : tone === 'muted' ? 'inst-tok-box' : 'lp-die-accent';
      return `<g class="inst-clickable" data-bstep="${idx}" role="button" tabindex="0">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" class="${cls} ${active ? (tone === 'ok' ? 'lp-is-active-ok' : 'lp-is-active') : ''}" />
        <text x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle" class="inst-col-title" font-size="11.5">${esc(title)}</text>
        <text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" class="inst-micro-muted" font-size="8.5">${esc(sub)}</text>
      </g>`;
    };

    const postWarn1 = !isPre ? `<rect x="614" y="${hwY - 16}" width="54" height="32" rx="2.5" class="lp-die-warm" /><text x="641" y="${hwY + 3}" text-anchor="middle" class="inst-micro-warm-bold" font-size="8.5">Norm</text>` : '';
    const postWarn2 = !isPre ? `<rect x="1068" y="${hwY - 16}" width="54" height="32" rx="2.5" class="lp-die-warm" /><text x="1095" y="${hwY + 3}" text-anchor="middle" class="inst-micro-warm-bold" font-size="8.5">Norm</text>` : '';

    // Parameter distribution bar (y: 356..380)
    const pBarX = 110, pBarW = 1038;
    const attnW = Math.round(pBarW * (1769664 / 7374528)); // 24.0%
    const mlpW = pBarW - attnW; // 76.0%

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L02A', `MINIMIND DECODER BLOCK · ${isPre ? 'PRE-NORM (MODERN LLM)' : 'POST-NORM (2017 ORIGINAL)'}`, { dividers: [684], divTop: 64, divBot: 332, rightTag: '7,374,528 PARAMS / LAYER' })}
      <text x="36" y="54" class="inst-col-no">SUB-BLOCK 01</text><text x="128" y="54" class="inst-col-title">Self-Attention <tspan class="inst-col-sub">(唯一跨 Token 交流通道 · 占 24.0% 参数)</tspan></text>
      <text x="702" y="54" class="inst-col-no">SUB-BLOCK 02</text><text x="794" y="54" class="inst-col-title">SwiGLU FeedForward <tspan class="inst-col-sub">(逐 Token 独立消化 · 占 76.0% 参数)</tspan></text>

      <rect x="34" y="${hwY - 22}" width="78" height="44" rx="3" class="inst-die-outer" />
      <text x="73" y="${hwY - 2}" text-anchor="middle" class="inst-col-title" font-size="11.5">输入 x</text>
      <text x="73" y="${hwY + 12}" text-anchor="middle" class="inst-micro-muted" font-size="8">[B,L,768]</text>

      <rect x="1128" y="${hwY - 22}" width="44" height="44" rx="3" class="inst-die-outer" />
      <text x="1150" y="${hwY - 2}" text-anchor="middle" class="inst-micro-ok-bold" font-size="10">输出</text>
      <text x="1150" y="${hwY + 12}" text-anchor="middle" class="inst-micro-muted" font-size="7.5">768d</text>

      <g class="inst-clickable" data-bstep="6">
        <path d="M 112 ${hwY} L 1128 ${hwY}" fill="none" stroke="${isPre ? 'var(--accent-ok)' : 'var(--accent-warm)'}" stroke-width="${isResid ? 4 : 2.6}" ${isPre ? '' : 'stroke-dasharray="6 3"'} data-pulse="${isPre ? 'ok' : 'warm'}" data-p-count="3" data-p-speed="0.24" data-p-r="3.2" />
        <rect x="272" y="${hwY - 27}" width="212" height="19" rx="9.5" class="inst-pill-bg" />
        <text x="378" y="${hwY - 14.5}" text-anchor="middle" class="${isPre ? 'inst-micro-ok-bold' : 'inst-micro-warm'}">${isPre ? '残差高速路 · 梯度 I + ∂f/∂x 无阻挡' : '⚠ Post-Norm 阻断主干 · 深层易不稳定'}</text>
      </g>

      <path d="M 134 ${hwY} C 134 ${branchY}, 136 ${branchY}, ${isPre ? 154 : 244} ${branchY}" fill="none" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.45" data-p-r="2.6" />
      ${isPre ? `${box(0, 156, branchY - 26, 86, 52, 'RMSNorm', 'input_ln', 'muted')}<path d="M 242 ${branchY} L 260 ${branchY}" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#${uid}-arr-accent)" />` : ''}
      ${box(1, isPre ? 262 : 246, branchY - 30, 118, 60, 'QKV + RoPE', 'QK-Norm · 8Q:4KV', 'accent')}
      <path d="M ${isPre ? 380 : 364} ${branchY} L ${isPre ? 402 : 390} ${branchY}" stroke="var(--accent)" stroke-width="1.8" marker-end="url(#${uid}-arr-accent)" />
      ${box(2, isPre ? 404 : 392, branchY - 32, 102, 64, 'GQA 注意力', '跨词 Softmax·V', 'ok')}
      <path d="M ${isPre ? 506 : 494} ${branchY} L ${isPre ? 524 : 514} ${branchY}" stroke="var(--accent-ok)" stroke-width="1.8" marker-end="url(#${uid}-arr-ok)" />
      ${box(3, isPre ? 526 : 516, branchY - 26, 86, 52, 'o_proj', 'Concat · W_o', 'accent')}
      <path d="M ${isPre ? 612 : 602} ${branchY} C 640 ${branchY}, 590 ${hwY + 46}, 590 ${hwY + 15}" fill="none" stroke="var(--accent-ok)" stroke-width="1.8" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.50" data-p-r="2.5" />

      <circle cx="590" cy="${hwY}" r="14" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.8" />
      <text x="590" y="${hwY + 4.5}" text-anchor="middle" class="inst-micro-ok-bold" font-size="13">+</text>
      ${postWarn1}
      <text x="455" y="${branchY + 48}" text-anchor="middle" class="inst-micro-ok">↔ 唯一跨位置读写通道（其余全逐 Token 并行）</text>

      <path d="M 702 ${hwY} C 702 224, 704 224, ${isPre ? 714 : 784} 224" fill="none" stroke="var(--accent-warm)" stroke-width="1.8" marker-end="url(#${uid}-arr-warm)" data-pulse="warm" data-p-speed="0.45" data-p-r="2.6" />
      ${isPre ? `${box(4, 716, 198, 78, 52, 'RMSNorm', 'post_ln', 'muted')}` : ''}
      <path d="M ${isPre ? 794 : 784} 224 C 812 224, 812 182, 830 182" fill="none" stroke="var(--accent-warm)" stroke-width="1.6" data-pulse="warm" data-p-speed="0.6" data-p-r="2.3" />
      <path d="M ${isPre ? 794 : 784} 224 C 812 224, 812 262, 830 262" fill="none" stroke="var(--accent)" stroke-width="1.6" data-pulse="accent" data-p-speed="0.6" data-p-r="2.3" />
      <g class="inst-clickable" data-bstep="5" role="button" tabindex="0">
        <rect x="830" y="160" width="102" height="44" rx="2.5" class="lp-die-warm ${step === 5 ? 'lp-is-active' : ''}" />
        <text x="881" y="179" text-anchor="middle" class="inst-col-title" font-size="10.5">gate_proj</text>
        <text x="881" y="194" text-anchor="middle" class="inst-micro-warm" font-size="8">→ SiLU (2432d)</text>
        <rect x="830" y="240" width="102" height="44" rx="2.5" class="lp-die-accent ${step === 5 ? 'lp-is-active' : ''}" />
        <text x="881" y="259" text-anchor="middle" class="inst-col-title" font-size="10.5">up_proj</text>
        <text x="881" y="274" text-anchor="middle" class="inst-micro-accent" font-size="8">线性支路 (2432d)</text>
        <path d="M 932 182 C 948 182, 952 210, 956 214" fill="none" stroke="var(--accent-warm)" stroke-width="1.5" />
        <path d="M 932 262 C 948 262, 952 234, 956 230" fill="none" stroke="var(--accent)" stroke-width="1.5" />
        <circle cx="964" cy="222" r="11" fill="var(--surface)" stroke="var(--accent-warm)" stroke-width="1.5" />
        <text x="964" y="226" text-anchor="middle" class="inst-micro-warm-bold" font-size="12">×</text>
        <line x1="975" y1="222" x2="992" y2="222" stroke="var(--accent-warm)" stroke-width="1.6" />
        <rect x="992" y="196" width="84" height="52" rx="2.5" class="lp-die-warm ${step === 5 ? 'lp-is-active' : ''}" />
        <text x="1034" y="218" text-anchor="middle" class="inst-col-title" font-size="10.5">down_proj</text>
        <text x="1034" y="233" text-anchor="middle" class="inst-micro-muted" font-size="8">2432 → 768</text>
      </g>
      <path d="M 1034 196 L 1034 ${hwY + 15}" fill="none" stroke="var(--accent-ok)" stroke-width="1.8" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.58" data-p-r="2.5" />
      <circle cx="1034" cy="${hwY}" r="14" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.8" />
      <text x="1034" y="${hwY + 4.5}" text-anchor="middle" class="inst-micro-ok-bold" font-size="13">+</text>
      ${postWarn2}
      <text x="942" y="308" text-anchor="middle" class="inst-micro-muted">gate × up 门控筛选 · 常被类比为「事实知识存储器」</text>

      <line x1="34" y1="338" x2="1166" y2="338" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="102" y="372" text-anchor="end" class="inst-micro-muted">单层参数占比</text>
      <rect x="${pBarX}" y="356" width="${attnW}" height="24" rx="2" fill="var(--accent)" />
      <rect x="${pBarX + attnW}" y="356" width="${mlpW}" height="24" rx="2" fill="var(--accent-warm)" opacity="0.88" />
      <text x="${pBarX + attnW / 2}" y="372" text-anchor="middle" class="lp-badge-ink">Attn 1.77M (24%)</text>
      <text x="${pBarX + attnW + mlpW / 2}" y="372" text-anchor="middle" class="lp-badge-ink">SwiGLU FeedForward · 5.60M (76.0%)</text>
      <text x="110" y="399" class="inst-micro-muted">公式：h = x + Attn(RMSNorm(x))   →   out = h + SwiGLU(RMSNorm(h))   ·   × 8 层堆叠，张量形状恒为 [B, L, 768]</text>`;

    const info = BLOCK_STEPS[step];
    detailEl.innerHTML = `<div class="lp-detail-copy">
        <span class="lp-detail-tag">BLOCK ${info.no} · ${esc(info.shape)} · 参数 ${esc(info.params)} · ${info.cross ? '跨 TOKEN 交互' : '逐 TOKEN 独立'}</span>
        <h3>${esc(info.name)}</h3>
        <p>${esc(info.text)}</p>
      </div>
      <div class="lp-detail-code">
        <div class="lp-code-head">
          <span>MINIMIND 源码对照</span>
          <a href="#/source/model/model_minimind.py?line=${info.line}">model_minimind.py:${info.line} →</a>
        </div>
        <pre><code>${esc(info.code)}</code></pre>
      </div>`;
  }

  function renderFamiliesSvg() {
    const W = 1200, H = 430;
    const miniMat = (mx, my, kind) => {
      const s = 14, g = 2;
      let out = '';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const masked = kind === 'causal' && c > r;
          const x = mx + c * (s + g), y = my + r * (s + g);
          out += `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="1.5" fill="${masked ? `url(#${uid}-hatch)` : kind === 'enc' ? 'var(--accent)' : 'var(--accent-ok)'}" opacity="${masked ? 0.75 : (kind === 'enc' ? 0.55 : 0.78)}" stroke="var(--rule)" stroke-width="0.6" />`;
        }
      }
      return out;
    };

    const evo = [
      ['归一化位置', 'Post-Norm', 'Pre-Norm', '梯度直通主干'],
      ['归一化算子', 'LayerNorm', 'RMSNorm', '去均值更快'],
      ['位置编码', '绝对正弦 PE', 'RoPE + YaRN', '相对距离外推'],
      ['注意力分组', 'MHA (1:1)', 'GQA (8:4)', 'KV Cache 减半'],
      ['打分稳压', '无', 'QK-Norm', '防熵坍缩/NaN'],
      ['前馈网络', 'ReLU FFN', 'SwiGLU', '门控更强'],
    ];
    const evoMarkup = evo.map((row, i) => {
      const x = 42 + i * 188;
      return `<rect x="${x}" y="294" width="176" height="86" rx="3" class="inst-tok-box" />
        <text x="${x + 88}" y="313" text-anchor="middle" class="inst-micro-muted" font-size="8.5">${row[0]}</text>
        <text x="${x + 88}" y="331" text-anchor="middle" class="inst-micro-warm" font-size="9.5">${row[1]}</text>
        <text x="${x + 88}" y="344" text-anchor="middle" class="inst-micro-muted" font-size="8.5">↓</text>
        <text x="${x + 88}" y="359" text-anchor="middle" class="inst-micro-ok-bold" font-size="10.5">${row[2]}</text>
        <text x="${x + 88}" y="373" text-anchor="middle" class="inst-micro-muted" font-size="8">${row[3]}</text>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L02B', 'TRANSFORMER THREE FAMILIES & 2017 → 2026 ARCHITECTURAL EVOLUTION', { dividers: [{ x: 404, y1: 62, y2: 248 }, { x: 796, y1: 62, y2: 248 }] })}
      <text x="42" y="56" class="inst-col-no">01</text><text x="64" y="56" class="inst-col-title">Encoder-Decoder <tspan class="inst-col-sub">(2017 原论文 / T5)</tspan></text>
      <rect x="44" y="84" width="124" height="112" rx="3" class="lp-die-accent" />
      <text x="106" y="106" text-anchor="middle" class="inst-col-title" font-size="11.5">Encoder</text>
      <text x="106" y="120" text-anchor="middle" class="inst-micro-muted" font-size="8">双向自注意力</text>
      ${miniMat(74, 128, 'enc')}
      <rect x="242" y="84" width="132" height="112" rx="3" class="lp-die-ok" />
      <text x="308" y="106" text-anchor="middle" class="inst-col-title" font-size="11.5">Decoder</text>
      <text x="308" y="120" text-anchor="middle" class="inst-micro-muted" font-size="8">因果 + Cross-Attn</text>
      ${miniMat(276, 128, 'causal')}
      <path d="M 168 140 L 242 140" fill="none" stroke="var(--accent-warm)" stroke-width="1.9" marker-end="url(#${uid}-arr-warm)" data-pulse="warm" data-p-speed="0.55" data-p-r="2.6" />
      <text x="205" y="131" text-anchor="middle" class="inst-micro-warm" font-size="8">K / V</text>
      <text x="205" y="154" text-anchor="middle" class="inst-micro-muted" font-size="7.5">Cross-Attn</text>
      <text x="209" y="220" text-anchor="middle" class="inst-micro-muted">代表场景：机器翻译 / Whisper 语音转写</text>

      <text x="426" y="56" class="inst-col-no">02</text><text x="448" y="56" class="inst-col-title">Encoder-Only <tspan class="inst-col-sub">(BERT / BGE 向量)</tspan></text>
      <rect x="488" y="84" width="224" height="112" rx="3" class="lp-die-accent" />
      <text x="600" y="106" text-anchor="middle" class="inst-col-title" font-size="12">全可见双向编码器</text>
      <text x="600" y="120" text-anchor="middle" class="inst-micro-muted" font-size="8.5">每个词同时看见左侧与右侧全部上下文</text>
      ${miniMat(568, 128, 'enc')}
      <text x="600" y="220" text-anchor="middle" class="inst-micro-muted">代表场景：分类 / 命名实体 / RAG Embedding</text>

      <text x="818" y="56" class="inst-col-no">03</text><text x="840" y="56" class="inst-col-title">Decoder-Only <tspan class="inst-col-sub">(GPT / Qwen / MiniMind)</tspan></text>
      <rect x="868" y="78" width="276" height="122" rx="3.5" class="lp-die-ok lp-is-active-ok" />
      <rect x="1062" y="86" width="72" height="16" rx="2" fill="var(--accent-ok)" />
      <text x="1098" y="97" text-anchor="middle" class="lp-badge-ink" font-size="7.8">主流 LLM</text>
      <text x="1006" y="106" text-anchor="middle" class="inst-col-title" font-size="12">单向逐词续写（自回归）</text>
      <text x="1006" y="120" text-anchor="middle" class="inst-micro-muted" font-size="8.5">下三角掩码 · 统一为「预测下一个词」</text>
      ${miniMat(974, 128, 'causal')}
      <path d="M 1070 158 C 1110 158, 1110 120, 1086 120" fill="none" stroke="var(--accent-ok)" stroke-width="1.6" stroke-dasharray="3 2" data-pulse="ok" data-p-speed="0.5" data-p-r="2.4" />
      <text x="1006" y="220" text-anchor="middle" class="inst-micro-ok-bold">统一所有任务 · 最易 Scaling · 原生 KV Cache</text>

      <line x1="34" y1="258" x2="1166" y2="258" stroke="var(--rule-strong)" stroke-dasharray="2 3" />
      <text x="42" y="280" class="inst-col-no">2017 → MINIMIND-3</text><text x="180" y="280" class="inst-col-title">现代 Decoder-Only 的六处关键零件换代</text>
      ${evoMarkup}
      <text x="42" y="402" class="inst-micro-muted">注：虽然 6 个零件全面换代，但核心骨架「注意力搬运信息 + FFN 消化知识 + 残差相加」与 2017 年一脉相承</text>`;

    detailEl.innerHTML = `<div class="lp-detail-copy">
        <span class="lp-detail-tag">WHY DECODER-ONLY</span>
        <h3>为什么 GPT / Qwen / DeepSeek / MiniMind 都丢掉了 Encoder？</h3>
        <p>所有自然语言任务都可以改写成「前缀 Prompt → 续写 Answer」。去掉 Encoder 与 Cross-Attention 后，全部参数集中到同构的 Decoder 堆叠中，预训练吞吐更高、扩展律（Scaling Law）最稳定，且推理期天然支持 Prefix KV Cache 复用。</p>
      </div>
      <div class="lp-detail-copy">
        <span class="lp-detail-tag">CROSS-REFERENCE</span>
        <h3>对应精读章节</h3>
        <p>完整演进背景与三大家族对比见 <a href="#/read/c-02-0" style="color:var(--accent);font-weight:600">§2.2 Transformer 核心原理</a>；MiniMind 逐行 PyTorch 实现见 <a href="#/read/c-02-2" style="color:var(--accent);font-weight:600">§2.3 解剖 Transformer Block</a>。</p>
      </div>`;
  }

  function renderRopeSvg() {
    const W = 1200, H = 430;
    const fObj = ROPE_FREQS.find(f => f.key === freqKey) || ROPE_FREQS[1];
    const th = fObj.theta;
    const q0 = [1.0, 0.4], k0 = [0.8, 0.6];
    const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
    const qm = rot(q0, posM * th);
    const kn = rot(k0, posN * th);
    const dot = qm[0] * kn[0] + qm[1] * kn[1];
    const diff = posM - posN;
    const lenQ = Math.hypot(...q0), lenK = Math.hypot(...k0);
    const cosRel = clamp(dot / (lenQ * lenK), -1, 1);
    const relDeg = (Math.acos(cosRel) * 180 / Math.PI).toFixed(1);

    const drawDial = (cx, cy, r, vecs, title, sub, baseVec = null) => {
      const scale = r * 0.78;
      const base = baseVec
        ? `<line x1="${cx}" y1="${cy}" x2="${(cx + baseVec[0] * scale).toFixed(1)}" y2="${(cy - baseVec[1] * scale).toFixed(1)}" stroke="var(--muted-soft)" stroke-width="1.1" stroke-dasharray="3 3" />
           <text x="${(cx + baseVec[0] * scale * 1.12).toFixed(1)}" y="${(cy - baseVec[1] * scale * 1.12).toFixed(1)}" text-anchor="middle" class="inst-micro-muted" font-size="8">pos 0</text>`
        : '';
      const lines = vecs.map(v => {
        const vx = cx + v.vec[0] * scale, vy = cy - v.vec[1] * scale;
        return `<line x1="${cx}" y1="${cy}" x2="${vx.toFixed(1)}" y2="${vy.toFixed(1)}" stroke="var(--${v.tone})" stroke-width="2.6" stroke-linecap="round" />
          <circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="4.8" fill="var(--${v.tone})" stroke="var(--bg)" stroke-width="1.3" />
          <text x="${(cx + v.vec[0] * scale * 1.22).toFixed(1)}" y="${(cy - v.vec[1] * scale * 1.22 + 3).toFixed(1)}" text-anchor="middle" class="${v.lblCls}" font-size="9.5">${esc(v.lbl)}</text>`;
      }).join('');
      return `<text x="${cx}" y="76" text-anchor="middle" class="inst-col-title">${esc(title)}</text>
        <text x="${cx}" y="92" text-anchor="middle" class="inst-micro-muted">${esc(sub)}</text>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--surface)" stroke="var(--rule-strong)" stroke-width="1.1" />
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.5).toFixed(1)}" fill="none" stroke="var(--rule)" stroke-dasharray="2 3" />
        <line x1="${cx - r - 10}" y1="${cy}" x2="${cx + r + 10}" y2="${cy}" stroke="var(--rule)" />
        <line x1="${cx}" y1="${cy - r - 10}" x2="${cx}" y2="${cy + r + 10}" stroke="var(--rule)" />
        ${crosshair(cx, cy, 4)}${base}${lines}`;
    };

    const qRel = rot(q0, diff * th);
    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L02C', 'ROTARY POSITION EMBEDDING (ROPE) · RELATIVE ANGLE INVARIANCE', { dividers: [390, 780], divTop: 64, divBot: 368, rightTag: `m−n = ${diff >= 0 ? '+' : ''}${diff} · dot = ${dot.toFixed(4)}` })}
      ${drawDial(206, 218, 92, [{ vec: qm, tone: 'accent', lbl: `R(${posM})q`, lblCls: 'inst-micro-accent' }], `01 · Query 旋转 m·θ`, `m=${posM} · ${(posM * th * 180 / Math.PI).toFixed(0)}°`, q0)}
      <text x="206" y="344" text-anchor="middle" class="inst-micro-accent">R(${posM})q = (${qm[0].toFixed(3)}, ${qm[1].toFixed(3)})</text>

      ${drawDial(585, 218, 92, [{ vec: kn, tone: 'accent-warm', lbl: `R(${posN})k`, lblCls: 'inst-micro-warm-bold' }], `02 · Key 旋转 n·θ`, `n=${posN} · ${(posN * th * 180 / Math.PI).toFixed(0)}°`, k0)}
      <text x="585" y="344" text-anchor="middle" class="inst-micro-warm">R(${posN})k = (${kn[0].toFixed(3)}, ${kn[1].toFixed(3)})</text>

      ${drawDial(984, 218, 92, [
        { vec: k0, tone: 'accent-warm', lbl: 'k₀', lblCls: 'inst-micro-warm-bold' },
        { vec: qRel, tone: 'accent-ok', lbl: `R(${diff})q`, lblCls: 'inst-micro-ok-bold' },
      ], `03 · 相对坐标叠加 (m − n = ${diff})`, `夹角 ${relDeg}° · 仅依赖相对距离！`)}
      <rect x="850" y="326" width="268" height="38" rx="3" class="lp-die-ok" />
      <text x="984" y="349" text-anchor="middle" class="inst-micro-ok-bold" font-size="11.5">内积 R(${posM})q · R(${posN})k = ${dot.toFixed(6)}</text>
      <path d="M 310 218 L 478 218" fill="none" stroke="var(--rule-strong)" stroke-dasharray="3 3" />
      <path d="M 692 218 L 874 218" fill="none" stroke="var(--accent-ok)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.4" data-p-r="2.6" />
      <text x="36" y="396" class="inst-micro-muted">试试点击下方「同时平移 m+3, n+3」：左中两盘的指针同时旋转，但右盘相对夹角与精确内积 ${dot.toFixed(6)} 纹丝不动！</text>
      <text x="1164" y="396" text-anchor="end" class="inst-micro-muted">MiniMind: head_dim=96 → 48 对二维旋转 · rope_theta=1e6</text>`;

    detailEl.innerHTML = `<div class="lp-detail-copy">
        <span class="lp-detail-tag">MATHEMATICAL PROOF · 正交旋转矩阵</span>
        <h3>⟨R(m)q, R(n)k⟩ = qᵀ R(n − m) k</h3>
        <p>把 96 维拆成 48 对二维坐标，高频对（小 <code>i</code>）转得快、区分相邻 1–2 个词的语序；低频对（大 <code>i</code>）转得慢、感知上万 Token 的远距关系。当前 <code>${esc(fObj.label)}</code>，步进角 <code>θ = ${th} rad</code>。</p>
      </div>
      <div class="lp-detail-code">
        <div class="lp-code-head">
          <span>APPLY_ROTARY_POS_EMB</span>
          <a href="#/source/model/model_minimind.py?line=78">model_minimind.py:78 →</a>
        </div>
        <pre><code>q_embed = (q * cos + rotate_half(q) * sin).to(q.dtype)\nk_embed = (k * cos + rotate_half(k) * sin).to(k.dtype)</code></pre>
      </div>`;
  }

  function draw() {
    container.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    buildContextSlot();
    buildConsole();
    if (tab === 'block') renderBlockSvg();
    else if (tab === 'families') renderFamiliesSvg();
    else renderRopeSvg();
    runner.sync();
  }

  function onClick(e) {
    const tb = e.target.closest('[data-tab]');
    if (tb) { stopPlay(); tab = tb.dataset.tab; draw(); return; }
    const nb = e.target.closest('[data-norm]');
    if (nb) { normStyle = nb.dataset.norm; draw(); return; }
    const fb = e.target.closest('[data-freq]');
    if (fb) { freqKey = fb.dataset.freq; draw(); return; }
    const bs = e.target.closest('[data-bstep]');
    if (bs) { stopPlay(); step = Number(bs.dataset.bstep); draw(); return; }
    const sh = e.target.closest('[data-shift]');
    if (sh) {
      if (sh.dataset.shift === 'reset') { posM = 5; posN = 2; }
      else {
        const d = posM - posN;
        if (posM + 3 <= 12 && posN + 3 <= 12) { posM += 3; posN += 3; }
        else { posN = Math.max(0, -d); posM = posN + d; }
      }
      draw();
      return;
    }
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
        if (step >= 6) step = 0;
        playing = true;
        timer = setInterval(() => { if (step >= 6) stopPlay(); else step += 1; draw(); }, reduceMotion() ? 2200 : 1600);
      }
    } else if (act === 'prev') { stopPlay(); step = Math.max(0, step - 1); }
    else if (act === 'next') { stopPlay(); step = Math.min(6, step + 1); }
    draw();
  }

  function onInput(e) {
    const p = e.target.dataset.pos;
    if (!p) return;
    if (p === 'm') posM = Number(e.target.value);
    if (p === 'n') posN = Number(e.target.value);
    const om = consoleEl.querySelector('[data-out-m]');
    const on = consoleEl.querySelector('[data-out-n]');
    if (om) om.textContent = String(posM);
    if (on) on.textContent = String(posN);
    renderRopeSvg();
    runner.sync();
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 03 · FIG. L03 — Q / K / V 矩阵投影与缩放点积 4 维精确手算
// =========================================================================
const QKV_TOKENS = ['我', '喜欢', '吃', '苹果'];
const QKV_DIMS = ['主体', '情感', '动作', '实体'];
const QKV_X = [
  [1.2, 0.1, 0.0, 0.2],
  [0.5, 1.3, 0.3, 0.1],
  [0.1, 0.3, 1.5, 0.6],
  [0.0, 0.2, 0.4, 1.6],
];
const QKV_Q = [
  [1.0, 0.2, 0.0, 0.4],
  [0.8, 1.0, 0.4, 0.2],
  [0.4, 0.6, 1.2, 0.6],
  [0.2, 0.6, 1.4, 1.0],
];
const QKV_K = [
  [1.2, 0.2, 0.0, 0.2],
  [0.6, 1.0, 0.4, 0.2],
  [0.2, 0.4, 1.6, 0.8],
  [0.0, 0.4, 1.0, 1.4],
];
const QKV_V = [
  [1.0, 0.0, 0.0, 0.2],
  [0.2, 1.0, 0.2, 0.0],
  [0.0, 0.2, 1.0, 0.4],
  [0.0, 0.0, 0.4, 1.0],
];
const DK_STEPS = [4, 16, 64, 96, 256];

export function mountQkvLab(container) {
  const uid = nextPlateUid('qkv');
  let qIdx = 3; // 默认「苹果」：吃(3.32) > 苹果(3.04)，打破自恋对称！
  let useScale = true;
  let useProj = true; // false = 直接 x·xᵀ 对照
  let simDkIdx = 0; // index into DK_STEPS (0 -> d_k=4)
  let stage = 4; // 0..4 全链路点亮
  let playing = false;
  let timer = 0;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="qkv">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="选择 Query Token">
        ${QKV_TOKENS.map((t, i) => `<button type="button" role="tab" data-qi="${i}" aria-selected="${i === qIdx}">Query = 「${t}」</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" role="group" aria-label="投影模式">
          <button type="button" data-proj="1" aria-pressed="true">独立 W_q / W_k / W_v</button>
          <button type="button" data-proj="0" aria-pressed="false">对照：直接 x·xᵀ</button>
        </div>
        <div class="inst-seg" role="group" aria-label="缩放开关">
          <button type="button" data-scl="1" aria-pressed="true">÷ √d_k</button>
          <button type="button" data-scl="0" aria-pressed="false">不缩放</button>
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 435" data-plate-svg role="img" aria-label="QKV 投影与缩放点积注意力 4 维精确手算全景图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group">
        <button type="button" class="lp-btn is-primary" data-act="play">▷ 逐步演算</button>
        <button type="button" class="lp-btn" data-act="prev" aria-label="上一步">←</button>
        <button type="button" class="lp-btn" data-act="next" aria-label="下一步">→</button>
        <code class="lp-step-code" data-step-code>05 / 05</code>
      </div>
      <label class="inst-temp-ctrl">
        <span>模拟维度 <code>d_k</code>（关闭 ÷√d_k 看饱和）</span>
        <input type="range" data-dk min="0" max="4" step="1" value="${simDkIdx}" aria-label="模拟注意力维度 d_k" />
        <strong data-dk-val>d_k=4</strong>
      </label>
    </div>
    <p class="lp-inline-note" data-caption aria-live="polite"></p>
    <div class="inst-foot">
      <span class="inst-honesty">教学 4 维精确小数（与 <code>§2.2</code> 手算表完全一致，可直接用计算器复算）。真实 MiniMind 每头 <code>d_k = 96</code>，<code>√96 ≈ 9.798</code>。</span>
      <span class="inst-foot-links"><a href="#/read/c-02-0">§2.2 完整手算推导 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const captionEl = container.querySelector('[data-caption]');
  const stepCodeEl = container.querySelector('[data-step-code]');
  const playBtn = container.querySelector('[data-act="play"]');
  const prevBtn = container.querySelector('[data-act="prev"]');
  const nextBtn = container.querySelector('[data-act="next"]');
  const dkVal = container.querySelector('[data-dk-val]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  const stopPlay = () => { playing = false; clearInterval(timer); timer = 0; };

  function drawMiniVec(x, y, vec, color, label, tag = '') {
    const bw = 38, bh = 18, gap = 4;
    const cells = vec.map((v, d) => {
      const op = clamp(0.14 + (v / 1.7) * 0.78, 0.14, 0.92).toFixed(2);
      const heavy = v >= 1.1;
      return `<rect x="${x + d * (bw + gap)}" y="${y}" width="${bw}" height="${bh}" rx="2" fill="var(--${color})" opacity="${op}" stroke="var(--${color})" stroke-width="0.6" />
        <text x="${x + d * (bw + gap) + bw / 2}" y="${y + 12.5}" text-anchor="middle" font-family="var(--mono)" font-size="8.5" font-weight="700" fill="${heavy ? 'var(--accent-ink)' : 'var(--ink)'}">${v.toFixed(1)}</text>`;
    }).join('');
    return `<text x="${x}" y="${y - 4}" class="inst-micro-muted" font-size="8.5"><tspan font-weight="700" fill="var(--${color})">${esc(label)}</tspan> ${esc(tag)}</text>${cells}`;
  }

  function draw() {
    const W = 1200, H = 435;
    const dk = DK_STEPS[simDkIdx];
    const qVec = useProj ? QKV_Q[qIdx] : QKV_X[qIdx];
    const kMat = useProj ? QKV_K : QKV_X;
    const vMat = useProj ? QKV_V : QKV_X;
    const varianceAmp = Math.sqrt(dk / 4); // d_k=4 -> 1.0, d_k=96 -> 4.90

    const rawDots = QKV_TOKENS.map((_, j) => qVec.reduce((acc, qv, d) => acc + qv * kMat[j][d], 0));
    const logits = rawDots.map((r, j) => {
      if (j > qIdx) return -Infinity;
      const baseScaled = r / 2; // exact r / sqrt(4)
      return useScale ? baseScaled : (baseScaled * (dk === 4 ? 2 : varianceAmp));
    });
    const visLogits = logits.filter(Number.isFinite);
    const maxL = Math.max(...visLogits);
    const exps = logits.map(v => (Number.isFinite(v) ? Math.exp(v - maxL) : 0));
    const sumE = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map(e => e / sumE);
    const outVec = [0, 1, 2, 3].map(d => probs.reduce((acc, p, j) => acc + p * vMat[j][d], 0));
    let entropy = 0;
    for (const p of probs) if (p > 1e-9) entropy -= p * Math.log2(p);
    const topP = Math.max(...probs);
    const topJ = probs.indexOf(topP);
    const saturated = !useScale && qIdx >= 2 && (topP >= 0.62 || dk >= 64);

    const opOf = c => (c <= stage ? 1 : 0.36);
    const rowY = j => 124 + j * 64; // 124, 188, 252, 316

    // Headers
    const hdrs = [
      { no: '01', t: '输入 & 三投影', s: useProj ? 'Wq/Wk/Wv' : '无投影', x: 34 },
      { no: '02', t: '逐项点积 q·k', s: '4 维相加', x: 266 },
      { no: '03', t: '缩放 & 掩码', s: useScale ? '÷√d_k' : '未缩放!', x: 520 },
      { no: '04', t: 'Softmax 权重', s: `H=${entropy.toFixed(2)}`, x: 706 },
      { no: '05', t: '加权聚合 ×V', s: '输出 z_q', x: 912 },
    ].map((h, i) => `<g class="lp-stage-hdr" data-jump="${i}" role="button" tabindex="0">
      <text x="${h.x}" y="54" class="inst-col-no">${h.no}</text>
      <text x="${h.x + 20}" y="54" class="inst-col-title">${h.t} <tspan class="inst-col-sub">${h.s}</tspan></text>
      ${stage === i ? `<line x1="${h.x}" y1="60" x2="${h.x + 138}" y2="60" stroke="var(--accent)" stroke-width="2" />` : ''}
    </g>`).join('');

    // Col 01: x_q -> Q, K, V stacked dies
    const dimHdr = QKV_DIMS.map((dn, d) => `<text x="${46 + d * 42 + 19}" y="96" text-anchor="middle" class="inst-micro-muted" font-size="8">${dn}</text>`).join('');
    const col1 = `<g opacity="${opOf(0)}">
      <text x="46" y="82" class="inst-micro-accent">当前词：「${QKV_TOKENS[qIdx]}」(pos ${qIdx})</text>
      ${dimHdr}
      ${drawMiniVec(46, 114, QKV_X[qIdx], 'muted-soft', `x${qIdx}`, 'Embedding 输入')}
      <path d="M 130 132 L 130 162 M 130 148 L 68 148 L 68 162 M 130 148 L 192 148 L 192 162" fill="none" stroke="var(--rule-strong)" stroke-width="1" />
      ${drawMiniVec(46, 178, qVec, 'accent', `q${qIdx}`, useProj ? '= x·W_q (找什么)' : '= x (共用)')}
      ${drawMiniVec(46, 234, kMat[qIdx], 'accent-warm', `k${qIdx}`, useProj ? '= x·W_k (标签牌)' : '= x (对称!)')}
      ${drawMiniVec(46, 290, vMat[qIdx], 'accent-ok', `v${qIdx}`, useProj ? '= x·W_v (给内容)' : '= x (耦合!)')}
      <text x="46" y="336" class="inst-micro-muted" font-size="8.5">${useProj ? '✓ 三套独立权重：提问≠标签≠内容' : '⚠ 无独立矩阵：每个词最爱看自己！'}</text>
    </g>`;

    // Col 02: Expanded 4-term dot products
    const col2 = QKV_TOKENS.map((tok, j) => {
      const y = rowY(j);
      const masked = j > qIdx;
      const prods = [0, 1, 2, 3].map(d => (qVec[d] * kMat[j][d]).toFixed(2));
      const r = rawDots[j];
      const best = !masked && j === topJ;
      const inD = `M 218 187 C 242 187, 246 ${y}, 268 ${y}`;
      const pulse = !masked && stage >= 1 ? `data-pulse="${best ? 'ok' : 'accent'}" data-p-speed="0.45" data-p-r="2.3" data-p-phase="${(j * 0.2).toFixed(2)}"` : '';
      return `<g opacity="${masked ? 0.36 : opOf(1)}">
        <path d="${inD}" fill="none" stroke="${masked ? 'var(--rule)' : best ? 'var(--accent-ok)' : 'var(--accent)'}" stroke-width="${best ? 1.8 : 1.0}" ${masked ? 'stroke-dasharray="2 3"' : ''} ${pulse} />
        <rect x="268" y="${y - 22}" width="220" height="44" rx="2.5" fill="${masked ? `url(#${uid}-hatch)` : best ? 'var(--accent-ok-soft)' : 'var(--surface)'}" stroke="${best ? 'var(--accent-ok)' : 'var(--rule-strong)'}" stroke-width="${best ? 1.5 : 0.9}" />
        <text x="278" y="${y - 6}" class="${best ? 'inst-micro-ok-bold' : 'inst-col-title'}" font-size="10.5">k${j} · 「${tok}」</text>
        <text x="478" y="${y - 6}" text-anchor="end" class="${masked ? 'inst-micro-muted' : best ? 'inst-micro-ok-bold' : 'inst-micro-accent'}" font-size="10.5">${masked ? '未来' : `= ${r.toFixed(2)}`}</text>
        <text x="278" y="${y + 11}" class="inst-micro-muted" font-size="8">${masked ? '因果掩码将遮蔽此位置' : prods.join(' + ')}</text>
      </g>`;
    }).join('');

    // Col 03: Scale ÷√d_k & Mask
    const col3 = QKV_TOKENS.map((tok, j) => {
      const y = rowY(j);
      const masked = j > qIdx;
      const sc = logits[j];
      const divLbl = useScale ? `÷ √4 (=2)` : (dk === 4 ? '×1 (未除)' : `×√(${dk}/4)`);
      return `<g opacity="${masked ? 0.42 : opOf(2)}">
        <line x1="488" y1="${y}" x2="522" y2="${y}" stroke="${masked ? 'var(--rule)' : 'var(--accent)'}" stroke-width="${masked ? 0.8 : 1.3}" />
        <rect x="522" y="${y - 19}" width="150" height="38" rx="2.5" fill="${masked ? `url(#${uid}-hatch-warm)` : !useScale ? 'var(--accent-warm-soft)' : 'var(--accent-soft)'}" stroke="${masked ? 'var(--accent-warm-border)' : !useScale ? 'var(--accent-warm)' : 'var(--accent-border)'}" stroke-width="0.95" />
        <text x="534" y="${y - 2}" class="${masked ? 'inst-micro-warm' : 'inst-micro-muted'}" font-size="8.5">${masked ? 'MASK' : divLbl}</text>
        <text x="662" y="${y + 4}" text-anchor="end" class="${masked ? 'inst-micro-warm-bold' : !useScale ? 'inst-micro-warm-bold' : 'inst-micro-accent'}" font-size="12">${masked ? '−∞' : sc.toFixed(2)}</text>
        ${!masked ? `<text x="534" y="${y + 12}" class="inst-micro-muted" font-size="7.8">raw ${rawDots[j].toFixed(2)}</text>` : ''}
      </g>`;
    }).join('');

    // Col 04: Softmax Probabilities
    const col4 = QKV_TOKENS.map((tok, j) => {
      const y = rowY(j);
      const masked = j > qIdx;
      const p = probs[j];
      const isTop = !masked && j === topJ;
      const bw = masked ? 0 : Math.max(4, p * 116);
      return `<g opacity="${masked ? 0.36 : opOf(3)}">
        <line x1="672" y1="${y}" x2="706" y2="${y}" stroke="${masked ? 'var(--rule)' : isTop ? 'var(--accent-ok)' : 'var(--accent)'}" stroke-width="${isTop ? 1.6 : 1}" />
        <text x="710" y="${y - 7}" class="${isTop ? 'inst-micro-ok-bold' : 'inst-col-title'}" font-size="10">α${j} (${tok})</text>
        <text x="878" y="${y - 7}" text-anchor="end" class="${masked ? 'inst-micro-muted' : isTop ? 'inst-micro-ok-bold' : 'inst-cand-pct'}" font-size="10">${masked ? '0.0%' : `${(p * 100).toFixed(1)}%`}</text>
        <rect x="710" y="${y}" width="168" height="14" rx="2" fill="${masked ? `url(#${uid}-hatch)` : 'var(--surface-subtle)'}" />
        ${!masked ? `<rect x="710" y="${y}" width="${(bw / 116 * 168).toFixed(1)}" height="14" rx="2" fill="${isTop ? (saturated ? 'var(--accent-warm)' : 'var(--accent-ok)') : 'var(--accent)'}" />` : ''}
      </g>`;
    }).join('');

    // Col 05: Weighted sum of V -> output z_q
    const zCy = 220;
    const vStreams = QKV_TOKENS.map((tok, j) => {
      const y = rowY(j);
      const masked = j > qIdx;
      const p = probs[j];
      const d = `M 878 ${y + 7} C 918 ${y + 7}, 928 ${zCy}, 968 ${zCy}`;
      const pulse = !masked && p >= 0.08 && stage >= 4 ? `data-pulse="${j === topJ ? 'ok' : 'accent'}" data-p-speed="${(0.28 + p * 0.6).toFixed(2)}" data-p-r="${(1.9 + p * 2.5).toFixed(1)}" data-p-phase="${(j * 0.22).toFixed(2)}"` : '';
      return `<path d="${d}" fill="none" stroke="${masked ? 'var(--rule)' : j === topJ ? 'var(--accent-ok)' : 'var(--accent)'}" stroke-width="${masked ? 0.6 : (0.9 + p * 5.2).toFixed(1)}" opacity="${masked ? 0.2 : clamp(0.26 + p * 0.9, 0.26, 0.94).toFixed(2)}" ${pulse} />
        ${!masked ? `<text x="900" y="${y + 2}" class="inst-micro-muted" font-size="7.5">×v${j}</text>` : ''}`;
    }).join('');

    const outBars = outVec.map((val, d) => {
      const baseV = vMat[qIdx][d];
      const delta = val - baseV;
      const by = 166 + d * 28;
      const bw = clamp(val / 1.4 * 96, 4, 96);
      return `<text x="980" y="${by + 11}" class="inst-micro-muted" font-size="8.5">${QKV_DIMS[d]}</text>
        <rect x="1010" y="${by + 2}" width="96" height="12" rx="1.5" fill="var(--surface-subtle)" />
        <rect x="1010" y="${by + 2}" width="${bw.toFixed(1)}" height="12" rx="1.5" fill="var(--accent-ok)" opacity="${clamp(0.45 + val * 0.5, 0.45, 0.96).toFixed(2)}" />
        <text x="1152" y="${by + 11}" text-anchor="end" class="inst-micro-ok-bold" font-size="8.8">${val.toFixed(2)}<tspan fill="${Math.abs(delta) > 0.12 ? (delta > 0 ? 'var(--accent-ok)' : 'var(--muted)') : 'var(--muted)'}" font-size="7.3"> ${delta >= 0.01 ? '↑' : delta <= -0.01 ? '↓' : '·'}</tspan></text>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L03', 'SCALED DOT-PRODUCT ATTENTION · SOFTMAX((Q·Kᵀ)/√d_k + MASK)·V', { dividers: [250, 504, 688, 894], divTop: 66, divBot: 382, rightTag: `Q=「${QKV_TOKENS[qIdx]}」 · d_k=${dk}${useScale ? ' (已缩放)' : ' (未缩放)'}` })}
      ${hdrs}${col1}${col2}${col3}${col4}
      <rect x="708" y="348" width="170" height="24" rx="2.5" fill="${saturated ? 'var(--accent-warm-soft)' : 'var(--accent-ok-soft)'}" stroke="${saturated ? 'var(--accent-warm)' : 'var(--accent-ok-border)'}" />
      <text x="793" y="363.5" text-anchor="middle" class="${saturated ? 'inst-micro-warm-bold' : 'inst-micro-ok-bold'}" font-size="8.5">${saturated ? `⚠ 饱和 (Top1=${(topP * 100).toFixed(0)}%) 梯度萎缩` : `✓ Σ α = 1.000 · 梯度健康`}</text>
      <g opacity="${opOf(4)}">
        ${vStreams}
        <rect x="968" y="124" width="196" height="178" rx="3.5" class="inst-die-outer lp-is-active-ok" />
        <rect x="972" y="128" width="188" height="170" rx="2" class="inst-die-inner" />
        <text x="1066" y="146" text-anchor="middle" class="inst-micro-ok-bold">输出 z${qIdx} = Σ α[j] · v[j]</text>
        <text x="1066" y="159" text-anchor="middle" class="inst-micro-muted" font-size="8">融合上下文后的「${QKV_TOKENS[qIdx]}」</text>
        ${outBars}
        <text x="1066" y="290" text-anchor="middle" class="inst-micro-muted" font-size="7.8">↑↓ 为相对原始 v${qIdx} 的变化</text>
        <text x="1066" y="324" text-anchor="middle" class="inst-micro-muted" font-size="8.5">最高权重来源：「${QKV_TOKENS[topJ]}」(${(topP * 100).toFixed(1)}%)</text>
      </g>
      <text x="34" y="408" class="inst-micro-muted">点积方差定理：Var(q·k) = d_k → 除以 √d_k 将方差拉回 1，避免高维下 exp(score) 溢出与 Softmax 梯度消失</text>
      <text x="1166" y="408" text-anchor="end" class="inst-micro-muted">点击顶部 01–05 阶段逐列聚焦</text>`;

    dkVal.textContent = `d_k=${dk}`;
    stepCodeEl.textContent = `${String(stage + 1).padStart(2, '0')} / 05`;
    playBtn.textContent = playing ? 'Ⅱ 暂停' : '▷ 逐步演算';
    prevBtn.disabled = stage === 0;
    nextBtn.disabled = stage === 4;
    container.querySelectorAll('[data-qi]').forEach(b => b.setAttribute('aria-selected', String(Number(b.dataset.qi) === qIdx)));
    container.querySelectorAll('[data-proj]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.proj === '1') === useProj)));
    container.querySelectorAll('[data-scl]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.scl === '1') === useScale)));

    captionEl.className = `lp-inline-note ${saturated || !useProj ? 'is-warn' : ''}`;
    captionEl.innerHTML = !useProj
      ? `<strong>对照模式（直接 x·xᵀ，去掉 W_q/W_k）：</strong>「${QKV_TOKENS[qIdx]}」与自身点积最大（<strong>${(probs[qIdx] * 100).toFixed(1)}%</strong> 锁死在自己身上），难以主动去检索「吃」等异类词！`
      : saturated
        ? `<strong>Softmax 饱和警告（未除 √${dk}）：</strong>维度升高后点积标准差放大 <code>√(${dk}/4) ≈ ${varianceAmp.toFixed(1)}×</code>，Top-1 权重被压向 <strong>${(topP * 100).toFixed(1)}%</strong>（熵仅 ${entropy.toFixed(2)} bit），反向传播梯度趋近于零！`
        : qIdx === 3
          ? `<strong>独立 W_q/W_k 破除对称性：</strong>「苹果」的 Query 对 <strong>「吃」</strong> 的原始点积 <code>3.32</code> 高于自身 <code>3.04</code>！加权求和后，<code>z₃</code> 的「动作维」从 <code>0.40 → ${outVec[2].toFixed(2)}</code>，「情感维」从 <code>0.00 → ${outVec[1].toFixed(2)}</code>，完成上下文消歧。`
          : `当前 Query 为「${QKV_TOKENS[qIdx]}」（位置 ${qIdx}），受因果掩码约束只能读取前 ${qIdx + 1} 个 Key/Value，输出 <code>z${qIdx} = [${outVec.map(v => v.toFixed(2)).join(', ')}]</code>。`;

    runner.sync();
  }

  function onClick(e) {
    const qb = e.target.closest('[data-qi]');
    if (qb) { qIdx = Number(qb.dataset.qi); draw(); return; }
    const pb = e.target.closest('[data-proj]');
    if (pb) { useProj = pb.dataset.proj === '1'; draw(); return; }
    const sb = e.target.closest('[data-scl]');
    if (sb) { useScale = sb.dataset.scl === '1'; draw(); return; }
    const jp = e.target.closest('[data-jump]');
    if (jp) { stopPlay(); stage = Number(jp.dataset.jump); draw(); return; }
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
        if (stage >= 4) stage = 0;
        playing = true;
        timer = setInterval(() => { if (stage >= 4) stopPlay(); else stage += 1; draw(); }, reduceMotion() ? 2200 : 1450);
      }
    } else if (act === 'prev') { stopPlay(); stage = Math.max(0, stage - 1); }
    else if (act === 'next') { stopPlay(); stage = Math.min(4, stage + 1); }
    draw();
  }
  function onInput(e) {
    if (e.target.matches('[data-dk]')) { simDkIdx = Number(e.target.value); draw(); }
  }
  function onVis() { if (document.hidden && playing) { stopPlay(); draw(); } }

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  document.addEventListener('visibilitychange', onVis);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
    document.removeEventListener('visibilitychange', onVis);
  };
}

// =========================================================================
// LAB 04 · FIG. L04 — 多头注意力：MHA · GQA · MQA 与 Concat + W_o 融合
// =========================================================================
const MHA_TOKENS = ['小明', '买', '了', '苹果', '，', '它', '很甜']; // Query = 「它」 (idx 5)
const HEAD_DEFS = [
  { no: 1, role: '实体指代', tone: 'accent-ok',   weights: [0.09, 0.04, 0.02, 0.66, 0.04, 0.15] },
  { no: 2, role: '实体属性', tone: 'accent-ok',   weights: [0.12, 0.06, 0.03, 0.56, 0.05, 0.18] },
  { no: 3, role: '句法主谓', tone: 'accent-plum', weights: [0.42, 0.34, 0.04, 0.10, 0.02, 0.08] },
  { no: 4, role: '动作回溯', tone: 'accent-plum', weights: [0.22, 0.48, 0.08, 0.12, 0.02, 0.08] },
  { no: 5, role: '局部邻近', tone: 'accent-warm', weights: [0.03, 0.04, 0.05, 0.26, 0.44, 0.18] },
  { no: 6, role: '标点边界', tone: 'accent-warm', weights: [0.04, 0.03, 0.04, 0.18, 0.52, 0.19] },
  { no: 7, role: '首词锚点', tone: 'accent',      weights: [0.54, 0.08, 0.05, 0.12, 0.05, 0.16] },
  { no: 8, role: '自身保持', tone: 'accent',      weights: [0.14, 0.06, 0.04, 0.16, 0.06, 0.54] },
];
const GROUP_MODES = {
  mha: { label: 'MHA · 8Q : 8KV', kv: 8, rep: 1, kvParam: '9.44M', kvMb: 768, save: '基线 1.0×', ex: 'GPT-2 / 2017 原论文' },
  gqa: { label: 'GQA · 8Q : 4KV (MiniMind)', kv: 4, rep: 2, kvParam: '4.72M', kvMb: 384, save: '省 50%', ex: 'MiniMind-3 / Llama 3 / Qwen' },
  mqa: { label: 'MQA · 8Q : 1KV', kv: 1, rep: 8, kvParam: '1.18M', kvMb: 96, save: '省 87.5%', ex: 'PaLM / Falcon' },
};

export function mountMhaGqaLab(container) {
  const uid = nextPlateUid('mha');
  let mode = 'gqa';
  let selHead = -1; // -1 = 全部 8 头叠加, 0..7 = 单头
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="mha-gqa">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="注意力头分组模式">
        ${Object.entries(GROUP_MODES).map(([k, v]) => `<button type="button" role="tab" data-gm="${k}" aria-selected="${k === mode}">${esc(v.label)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">768d = 8 × 96d · repeat_kv</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 440" data-plate-svg role="img" aria-label="多头注意力 MHA GQA MQA 分组共享与 o_proj 跨头融合图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="inst-seg" role="group" aria-label="选择观察的注意力头">
        <button type="button" data-hd="-1" aria-pressed="true">全部 8 头叠加</button>
        ${HEAD_DEFS.map((h, i) => `<button type="button" data-hd="${i}" aria-pressed="false">H${h.no}</button>`).join('')}
      </div>
      <span class="inst-micro-note" data-head-note></span>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty"><code>k/v_proj</code> 参数与 <code>32K</code> FP16 KV Cache 严格按 MiniMind-3（<code>L=8, d=768, H_q=8, d_h=96</code>）实算；8 个头的语义分工标签为教学直觉示意，非对真实 checkpoint 单头的归因。</span>
      <span class="inst-foot-links"><a href="#/source/model/model_minimind.py?line=100">Attention 源码 ↗</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const headNote = container.querySelector('[data-head-note]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function draw() {
    const W = 1200, H = 440;
    const gm = GROUP_MODES[mode];
    const qY = i => 96 + i * 33; // 8 heads: 96..327
    const kvCount = gm.kv;
    const kvTop = 86, kvBot = 338;
    const kvGap = kvCount === 8 ? 6 : kvCount === 4 ? 14 : 0;
    const kvH = kvCount === 1 ? 140 : Math.floor((kvBot - kvTop - (kvCount - 1) * kvGap) / kvCount);
    const kvStart = kvTop + (kvBot - kvTop - (kvCount * kvH + Math.max(0, kvCount - 1) * kvGap)) / 2;
    const kvCy = g => kvStart + g * (kvH + kvGap) + kvH / 2;

    // Col 01: 768d sliced bar -> 8 Query heads Q1..Q8
    const sliceBar = HEAD_DEFS.map((h, i) => {
      const sy = 90 + i * 30;
      const on = selHead === -1 || selHead === i;
      const d = `M 78 ${sy + 13} C 102 ${sy + 13}, 106 ${qY(i)}, 126 ${qY(i)}`;
      return `<rect x="44" y="${sy}" width="34" height="27" rx="1.5" fill="var(--${h.tone})" opacity="${on ? 0.85 : 0.2}" stroke="var(--bg)" stroke-width="0.9" class="inst-clickable" data-hd="${i}" />
        <text x="61" y="${sy + 16.5}" text-anchor="middle" font-family="var(--mono)" font-size="7.5" font-weight="700" fill="var(--accent-ink)">96</text>
        <path d="${d}" fill="none" stroke="var(--${h.tone})" stroke-width="${on ? 1.2 : 0.6}" opacity="${on ? 0.72 : 0.15}" />`;
    }).join('');

    const qBoxes = HEAD_DEFS.map((h, i) => {
      const y = qY(i);
      const on = selHead === -1 || selHead === i;
      return `<g class="inst-clickable" data-hd="${i}" opacity="${on ? 1 : 0.28}">
        <rect x="126" y="${y - 12}" width="118" height="24" rx="2.5" fill="var(--surface)" stroke="var(--${h.tone})" stroke-width="${selHead === i ? 1.9 : 1}" />
        <rect x="131" y="${y - 8}" width="24" height="16" rx="1.5" fill="var(--${h.tone})" />
        <text x="143" y="${y + 3}" text-anchor="middle" font-family="var(--mono)" font-size="8" font-weight="700" fill="var(--accent-ink)">Q${h.no}</text>
        <text x="162" y="${y + 3.5}" class="inst-col-title" font-size="9.5">${h.role}</text>
      </g>`;
    }).join('');

    // Col 02: KV groups & repeat_kv fan-out into Q1..Q8
    const kvBoxes = Array.from({ length: kvCount }, (_, g) => {
      const y = kvStart + g * (kvH + kvGap);
      const active = selHead === -1 || Math.floor(selHead / gm.rep) === g;
      return `<g opacity="${active ? 1 : 0.26}">
        <rect x="394" y="${y.toFixed(1)}" width="86" height="${kvH}" rx="3" class="lp-die-ok ${active && selHead !== -1 ? 'lp-is-active-ok' : ''}" />
        <text x="437" y="${(y + kvH / 2 + (kvH >= 40 ? -4 : 3)).toFixed(1)}" text-anchor="middle" class="inst-micro-ok-bold" font-size="${kvCount === 8 ? 9 : 10.5}">KV ${g + 1}</text>
        ${kvH >= 40 ? `<text x="437" y="${(y + kvH / 2 + 10).toFixed(1)}" text-anchor="middle" class="inst-micro-muted" font-size="7.8">96d · ×${gm.rep}</text>` : ''}
      </g>`;
    }).join('');

    const shareWires = HEAD_DEFS.map((h, i) => {
      const g = Math.floor(i / gm.rep);
      const y1 = kvCy(g), y2 = qY(i);
      const active = selHead === -1 || selHead === i;
      const d = `M 394 ${y1.toFixed(1)} C 344 ${y1.toFixed(1)}, 316 ${y2}, 244 ${y2}`;
      const pulseTone = h.tone === 'accent-ok' ? 'ok' : h.tone === 'accent-warm' ? 'warm' : h.tone === 'accent-plum' ? 'plum' : 'accent';
      const showPulse = active && (selHead !== -1 || i % 2 === 0);
      return `<path d="${d}" fill="none" stroke="var(--${h.tone})" stroke-width="${selHead === i ? 2.2 : active ? 1.35 : 0.6}" opacity="${active ? 0.8 : 0.14}" ${showPulse ? `data-pulse="${pulseTone}" data-p-speed="0.45" data-p-r="2.4" data-p-phase="${(i * 0.13).toFixed(2)}"` : ''} />`;
    }).join('');

    // Col 03: Token Attention Arc Field for Query = 「它」 (idx=5)
    const railX = 604;
    const tY = i => 96 + i * 38; // 7 tokens: 96..324
    const yQ = tY(5); // 「它」
    const activeHeads = selHead === -1 ? [HEAD_DEFS[0], HEAD_DEFS[2], HEAD_DEFS[4], HEAD_DEFS[6]] : [HEAD_DEFS[selHead]];
    const arcs = activeHeads.map((h, hi) => {
      const pulseTone = h.tone === 'accent-ok' ? 'ok' : h.tone === 'accent-warm' ? 'warm' : h.tone === 'accent-plum' ? 'plum' : 'accent';
      return h.weights.map((w, j) => {
        if (selHead === -1 && w < 0.24) return '';
        const yj = tY(j);
        const dist = 5 - j;
        const offset = selHead === -1 ? (hi - 1.5) * 14 : 0;
        const bow = j === 5 ? 52 : (64 + dist * 34 + offset);
        const d = j === 5
          ? `M ${railX} ${yj - 6} C ${railX + bow} ${yj - 22}, ${railX + bow} ${yj + 22}, ${railX} ${yj + 6}`
          : `M ${railX} ${yj} C ${railX + bow} ${yj}, ${railX + bow} ${yQ}, ${railX} ${yQ}`;
        const lx = railX + bow * 0.77;
        const ly = j === 5 ? yj - 12 : (yj + yQ) / 2 + (selHead === -1 ? (hi - 1.5) * 7 : 0);
        const pulse = w >= 0.22 ? `data-pulse="${pulseTone}" data-p-speed="${(0.28 + w * 0.45).toFixed(2)}" data-p-r="${(1.9 + w * 2.1).toFixed(1)}" data-p-phase="${((j + hi) * 0.19 % 1).toFixed(2)}"` : '';
        return `<path d="${d}" fill="none" stroke="var(--${h.tone})" stroke-width="${(1.0 + w * 5.2).toFixed(1)}" opacity="${clamp(0.32 + w * 0.85, 0.32, 0.92).toFixed(2)}" stroke-linecap="round" ${pulse} />
          ${(selHead !== -1 && w >= 0.08) || (selHead === -1 && w >= 0.42) ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" class="inst-attn-lbl">${selHead === -1 ? `H${h.no}:${Math.round(w * 100)}%` : `${Math.round(w * 100)}%`}</text>` : ''}`;
      }).join('');
    }).join('');

    const tokNodes = MHA_TOKENS.map((tok, i) => {
      const y = tY(i);
      const isQ = i === 5, isMask = i === 6;
      return `<rect x="526" y="${y - 13}" width="66" height="26" rx="2.5" class="${isQ ? 'lp-die-warm lp-is-active' : isMask ? 'lp-die-muted' : 'inst-tok-box'}" />
        <text x="559" y="${y + 4}" text-anchor="middle" class="inst-tok-glyph" font-size="12" opacity="${isMask ? 0.4 : 1}">${tok}</text>
        <line x1="592" y1="${y}" x2="${railX}" y2="${y}" stroke="${isQ ? 'var(--accent-warm)' : 'var(--rule-strong)'}" stroke-width="${isQ ? 1.5 : 0.9}" />
        <circle cx="${railX}" cy="${y}" r="${isQ ? 5 : 3.2}" class="${isQ ? 'inst-dot-q' : isMask ? 'inst-dot-mask' : 'inst-dot-k'}" />
        ${isMask ? `<text x="${railX + 12}" y="${y + 3}" class="inst-micro-muted" font-size="8">× 未来遮罩</text>` : ''}`;
    }).join('');

    // Col 04: Concat (8x96 -> 768) + W_o Cross-Head Mixing Matrix + 32K KV bars
    const catBoxes = HEAD_DEFS.map((h, i) => {
      const y = 94 + i * 24;
      const on = selHead === -1 || selHead === i;
      return `<rect x="912" y="${y}" width="32" height="21" rx="1.2" fill="var(--${h.tone})" opacity="${on ? 0.88 : 0.22}" stroke="var(--bg)" stroke-width="0.8" />
        <text x="928" y="${y + 13.5}" text-anchor="middle" font-family="var(--mono)" font-size="7.2" font-weight="700" fill="var(--accent-ink)">H${h.no}</text>`;
    }).join('');

    // Cross-head mixing strands inside W_o [768 x 768]
    const mixLines = [];
    for (let a = 0; a < 8; a++) {
      const y1 = 104 + a * 24;
      for (const b of [a, (a + 2) % 8, (a + 5) % 8]) {
        const y2 = 104 + b * 24;
        const on = selHead === -1 || selHead === a;
        mixLines.push(`<line x1="944" y1="${y1}" x2="1084" y2="${y2}" stroke="var(--${HEAD_DEFS[a].tone})" stroke-width="${on ? (a === b ? 1.2 : 0.75) : 0.35}" opacity="${on ? 0.58 : 0.08}" />`);
      }
    }

    // Bottom comparison bars inside Col 04 (32K KV Cache)
    const cmpRows = [
      { k: 'mha', name: 'MHA (8KV)', mb: 768, w: 170, col: 'var(--accent-warm)' },
      { k: 'gqa', name: 'GQA (4KV)', mb: 384, w: 85,  col: 'var(--accent-ok)' },
      { k: 'mqa', name: 'MQA (1KV)', mb: 96,  w: 22,  col: 'var(--accent)' },
    ].map((r, i) => {
      const y = 326 + i * 22;
      const on = r.k === mode;
      return `<text x="908" y="${y + 9}" class="${on ? 'inst-micro-ok-bold' : 'inst-micro-muted'}" font-size="8.2">${r.name}</text>
        <rect x="962" y="${y}" width="170" height="11" rx="1.5" fill="var(--surface-subtle)" />
        <rect x="962" y="${y}" width="${r.w}" height="11" rx="1.5" fill="${r.col}" opacity="${on ? 0.95 : 0.32}" />
        <text x="1166" y="${y + 9}" text-anchor="end" class="${on ? 'inst-micro-ok-bold' : 'inst-micro-muted'}" font-size="8">${r.mb}M</text>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L04', `MULTI-HEAD ATTENTION · ${mode.toUpperCase()} (8Q:${kvCount}KV) · CONCAT & O_PROJ (W_o)`, { dividers: [262, 502, 888], divTop: 64, divBot: 398, rightTag: `KV 权重 ${gm.kvParam} · 32K=${gm.kvMb} MiB (${gm.save})` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">768d 切片 <tspan class="inst-col-sub">→ 8×96d</tspan></text>
      <text x="280" y="54" class="inst-col-no">02</text><text x="300" y="54" class="inst-col-title">repeat_kv (×${gm.rep}) <tspan class="inst-col-sub">共享映射</tspan></text>
      <text x="520" y="54" class="inst-col-no">03</text><text x="540" y="54" class="inst-col-title">Query=「它」多头弧线视场 <tspan class="inst-col-sub">${selHead === -1 ? '(4 组代表头叠加)' : `(H${selHead + 1} · ${HEAD_DEFS[selHead].role})`}</tspan></text>
      <text x="906" y="54" class="inst-col-no">04</text><text x="926" y="54" class="inst-col-title">Concat + W_o 跨头融合</text>
      <text x="61" y="82" text-anchor="middle" class="inst-micro-muted" font-size="8">768d</text>
      ${sliceBar}${qBoxes}
      <text x="140" y="362" text-anchor="middle" class="inst-micro-muted" font-size="8.2">点击任意 Q1–Q8 单独聚焦该头</text>
      ${shareWires}${kvBoxes}
      <text x="380" y="362" text-anchor="middle" class="inst-micro-ok" font-size="8.5">${mode === 'mha' ? '1:1 独占 KV · 显存开销最大' : mode === 'gqa' ? '每 2 个 Q 共享 1 组 KV · 兼顾效果与显存' : '8 个 Q 共用 1 组 KV · 极限省显存'}</text>
      <text x="380" y="378" text-anchor="middle" class="inst-micro-muted" font-size="8">代表：${esc(gm.ex)}</text>
      <line x1="${railX}" y1="88" x2="${railX}" y2="332" class="inst-attn-rail" />
      ${arcs}${tokNodes}
      <text x="526" y="362" class="inst-micro-ok" font-size="8">● 实体指代(H1–2)</text>
      <text x="622" y="362" class="inst-micro-plum" font-size="8">● 句法主谓(H3–4)</text>
      <text x="718" y="362" class="inst-micro-warm" font-size="8">● 局部邻近(H5–6)</text>
      <text x="814" y="362" class="inst-micro-accent" font-size="8">● 锚点(H7–8)</text>
      <text x="695" y="379" text-anchor="middle" class="inst-micro-muted" font-size="8">单头会被平均稀释；多头并行各看各的，互不打架</text>

      <text x="928" y="85" text-anchor="middle" class="inst-micro-muted" font-size="7.8">Concat</text>
      <text x="1014" y="85" text-anchor="middle" class="inst-micro-accent" font-size="8">W_o [768×768]</text>
      <text x="1126" y="85" text-anchor="middle" class="inst-micro-ok" font-size="7.8">输出</text>
      <rect x="944" y="94" width="140" height="190" rx="2.5" fill="var(--surface)" stroke="var(--rule-strong)" stroke-dasharray="3 2" />
      ${catBoxes}${mixLines.join('')}
      <rect x="1084" y="94" width="76" height="190" rx="3" class="inst-die-outer" />
      <text x="1122" y="182" text-anchor="middle" class="inst-col-title" font-size="10.5">融合向量</text>
      <text x="1122" y="198" text-anchor="middle" class="inst-micro-ok-bold" font-size="9">768d</text>
      <text x="1122" y="213" text-anchor="middle" class="inst-micro-muted" font-size="7.5">写回残差流</text>
      <line x1="906" y1="302" x2="1166" y2="302" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="906" y="317" class="inst-micro-muted" font-size="8.2">32K 上下文 KV Cache（8 层 FP16）</text>
      ${cmpRows}
      <text x="34" y="414" class="inst-micro-muted">为什么必须乘 W_o (o_proj)？仅 Concat 只是把 8 个 96d 拼排在一起；W_o 的交叉连线让 H1(苹果) 与 H3(小明买) 真正跨头混合</text>`;

    container.querySelectorAll('[data-gm]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.gm === mode)));
    container.querySelectorAll('[data-hd]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.hd) === selHead)));
    headNote.textContent = selHead === -1
      ? `当前叠加展示 4 组代表头（H1/H3/H5/H7）；8 层 k/v_proj = ${gm.kvParam}，32K KV = ${gm.kvMb} MiB（${gm.save}）`
      : `H${HEAD_DEFS[selHead].no} · ${HEAD_DEFS[selHead].role}（共享 KV #${Math.floor(selHead / gm.rep) + 1}）· 最高关注「${MHA_TOKENS[HEAD_DEFS[selHead].weights.indexOf(Math.max(...HEAD_DEFS[selHead].weights))]}」`;
    runner.sync();
  }

  function onClick(e) {
    const gm = e.target.closest('[data-gm]');
    if (gm) { mode = gm.dataset.gm; draw(); return; }
    const hd = e.target.closest('[data-hd]');
    if (hd) {
      const next = Number(hd.dataset.hd);
      selHead = (hd.tagName.toLowerCase() !== 'button' && selHead === next) ? -1 : next;
      draw();
      return;
    }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  }

  container.addEventListener('click', onClick);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
  };
}
