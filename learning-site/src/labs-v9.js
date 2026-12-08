// V9.0 新增四台瑞士科学铜版全景 SVG 交互仪器：
//   Lab 16 · FIG. L16 — Chat Template & Tool Call 控制符拼装器（真实 #1/#2/#21–#26 原子 ID）
//   Lab 17 · FIG. L17 — LoRA 低秩旁路与参数压缩仪（精确 GQA 768/384 维度 + 推理期合并动画）
//   Lab 18 · FIG. L18 — vLLM PagedAttention 显存分页与 Prefix Caching 前缀共享（64 tok/block）
//   Lab 19 · FIG. L19 — 训练与推理显存账本堆积仪（多模型 / 多 GPU / OOM 红线）
// 零内联事件（严格 CSP 兼容），零生僻 Unicode 下标字符，共享 src/svg-plate.js。

import {
  nextPlateUid, esc, clamp, reduceMotion,
  plateDefs, plateChrome, plateWrap, createPulseRunner,
} from './svg-plate.js';

// =========================================================================
// LAB 16 · FIG. L16 — Chat Template & Tool Call 控制符拼装器
// =========================================================================
export function mountChatTemplateLab(container) {
  const uid = nextPlateUid('cht');
  let withThink = true;
  let withTool = true;
  let multiTurn = false;
  let showMask = true;
  let hoverIdx = null;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="chat-template">
    <div class="inst-toolbar">
      <div class="inst-seg" role="group" aria-label="协议组件开关">
        <button type="button" data-ct-opt="think" aria-pressed="true">&lt;think&gt; 思考链</button>
        <button type="button" data-ct-opt="tool" aria-pressed="true">&lt;tool_call&gt; 工具</button>
        <button type="button" data-ct-opt="multi" aria-pressed="false">多轮追问</button>
        <button type="button" data-ct-opt="mask" aria-pressed="true">labels −100 掩码</button>
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">tokenizer.json 真实控制符 ID</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 425" data-plate-svg role="img" aria-label="ChatML 模板与 Tool Call 控制符序列化全景图"></svg>`)}
    <div class="inst-console lp-console-row">
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
      <span class="inst-micro-note">悬停左侧任意 JSON 消息块，联动高亮右侧控制符与监督区间</span>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">特殊控制符原子 ID 100% 实测自 <code>model/tokenizer.json</code>：<code>&lt;|im_start|&gt;=#1</code>、<code>&lt;|im_end|&gt;=#2</code>、<code>&lt;tool_call&gt;=#21/#22</code>、<code>&lt;tool_response&gt;=#23/#24</code>、<code>&lt;think&gt;=#25/#26</code>。</span>
      <span class="inst-foot-links"><a href="#/source/dataset/lm_dataset.py?line=90">lm_dataset.py:90 ↗</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const captionEl = container.querySelector('[data-caption]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function buildMessages() {
    const msgs = [
      {
        role: 'system', badge: 'SYS', tone: 'muted', scored: false,
        summary: '你是严谨的中文 AI 助手，可调用计算器。',
        chips: [
          { t: '<|im_start|>', id: '#1', ctrl: true },
          { t: 'system\\n', ctrl: false },
          { t: '你是严谨的助手…', ctrl: false },
          { t: '<|im_end|>', id: '#2', ctrl: true },
        ],
      },
      {
        role: 'user', badge: 'USER', tone: 'accent', scored: false,
        summary: '算一下 6511 − 6758 等于多少？',
        chips: [
          { t: '<|im_start|>', id: '#1', ctrl: true },
          { t: 'user\\n', ctrl: false },
          { t: '6511 − 6758 = ?', ctrl: false },
          { t: '<|im_end|>', id: '#2', ctrl: true },
        ],
      },
    ];
    if (withTool) {
      const aChips = [{ t: '<|im_start|>', id: '#1', ctrl: true }, { t: 'assistant\\n', ctrl: false }];
      if (withThink) {
        aChips.push({ t: '<think>', id: '#25', ctrl: true, special: 'plum', scored: true });
        aChips.push({ t: '四位数减法调工具更稳', ctrl: false, scored: true });
        aChips.push({ t: '</think>', id: '#26', ctrl: true, special: 'plum', scored: true });
      }
      aChips.push({ t: '<tool_call>', id: '#21', ctrl: true, special: 'warm', scored: true });
      aChips.push({ t: '{"expr":"6511-6758"}', ctrl: false, scored: true });
      aChips.push({ t: '</tool_call>', id: '#22', ctrl: true, special: 'warm', scored: true });
      aChips.push({ t: '<|im_end|>', id: '#2', ctrl: true, scored: true });
      msgs.push({
        role: 'assistant (tool)', badge: 'ASST', tone: 'warm', scored: true,
        summary: withThink ? '思考 → 发起 calculate_math 调用' : '直接发起 calculate_math 调用',
        chips: aChips,
      });
      msgs.push({
        role: 'tool_response', badge: 'OBS', tone: 'muted', scored: false,
        summary: '沙箱返回：{"result": -247}（−100 屏蔽）',
        chips: [
          { t: '<|im_start|>', id: '#1', ctrl: true },
          { t: 'user\\n', ctrl: false },
          { t: '<tool_response>', id: '#23', ctrl: true },
          { t: '-247', ctrl: false },
          { t: '</tool_response>', id: '#24', ctrl: true },
          { t: '<|im_end|>', id: '#2', ctrl: true },
        ],
      });
    }
    const finalChips = [{ t: '<|im_start|>', id: '#1', ctrl: true }, { t: 'assistant\\n', ctrl: false }];
    if (withThink && !withTool) {
      finalChips.push({ t: '<think>', id: '#25', ctrl: true, special: 'plum', scored: true });
      finalChips.push({ t: '6758−6511=247→加负号', ctrl: false, scored: true });
      finalChips.push({ t: '</think>', id: '#26', ctrl: true, special: 'plum', scored: true });
    }
    finalChips.push({ t: '结果是 -247。', ctrl: false, scored: true });
    finalChips.push({ t: '<|im_end|>', id: '#2', ctrl: true, scored: true });
    msgs.push({
      role: 'assistant', badge: 'ASST', tone: 'ok', scored: true,
      summary: '结果是 -247。（计入 Loss + 学会停在 #2）',
      chips: finalChips,
    });

    if (multiTurn) {
      msgs.push({
        role: 'user (轮2)', badge: 'USER', tone: 'accent', scored: false,
        summary: '它的绝对值是多少？',
        chips: [
          { t: '<|im_start|>', id: '#1', ctrl: true },
          { t: 'user\\n', ctrl: false },
          { t: '它的绝对值是？', ctrl: false },
          { t: '<|im_end|>', id: '#2', ctrl: true },
        ],
      });
      msgs.push({
        role: 'assistant (轮2)', badge: 'ASST', tone: 'ok', scored: true,
        summary: '绝对值是 247。',
        chips: [
          { t: '<|im_start|>', id: '#1', ctrl: true },
          { t: 'assistant\\n', ctrl: false },
          { t: '绝对值是 247。', ctrl: false, scored: true },
          { t: '<|im_end|>', id: '#2', ctrl: true, scored: true },
        ],
      });
    }
    return msgs;
  }

  function draw() {
    const W = 1200, H = 425;
    const msgs = buildMessages();
    const n = msgs.length;
    const topY = 74, botY = 352;
    const gap = n >= 6 ? 5 : 8;
    const maxSpan = 682;
    const chipGap = 6;
    const estW = ch => {
      const lbl = ch.id ? `${ch.t} ${ch.id}` : ch.t;
      let u = 0;
      for (const c of lbl) u += c.charCodeAt(0) > 127 ? 10.4 : 5.75;
      return Math.max(38, u + 16);
    };
    const packLines = chips => {
      const ws = chips.map(estW);
      const total = ws.reduce((a, b) => a + b, 0) + (chips.length - 1) * chipGap;
      if (total <= maxSpan) return [chips.map((ch, idx) => ({ ch, w: ws[idx] }))];
      const splitTool = chips.findIndex(c => c.t === '<tool_call>');
      const splitEndThink = chips.findIndex(c => c.t === '</think>');
      let cut = splitTool > 0 ? splitTool : (splitEndThink > 0 && splitEndThink < chips.length - 1 ? splitEndThink + 1 : Math.ceil(chips.length / 2));
      const mk = slice => slice.map(item => item);
      const paired = chips.map((ch, idx) => ({ ch, w: ws[idx] }));
      return [mk(paired.slice(0, cut)), mk(paired.slice(cut))];
    };
    const packed = msgs.map(m => packLines(m.chips));
    const weights = packed.map(lines => (lines.length > 1 ? (n >= 6 ? 1.56 : 1.48) : 1));
    const availH = botY - topY - (n - 1) * gap;
    const sumW = weights.reduce((a, b) => a + b, 0);
    const rowHs = weights.map(w => (availH * w) / sumW);

    let ctrlCount = 0;
    let scoredCount = 0;
    let totalChips = 0;
    let curY = topY;

    const rowsMarkup = msgs.map((m, i) => {
      const rowH = rowHs[i];
      const y = curY;
      curY += rowH + gap;
      const cy = y + rowH / 2;
      const focus = hoverIdx === null || hoverIdx === i;
      const isHov = hoverIdx === i;
      const roleCol = m.tone === 'ok' ? 'var(--accent-ok)' : m.tone === 'warm' ? 'var(--accent-warm)' : m.tone === 'accent' ? 'var(--accent)' : 'var(--muted-soft)';
      const boxCls = m.tone === 'ok' ? 'lp-die-ok' : m.tone === 'warm' ? 'lp-die-warm' : m.tone === 'accent' ? 'lp-die-accent' : 'lp-die-muted';

      const lines = packed[i];
      const isMultiLine = lines.length > 1;
      const subGap = n >= 6 ? 3 : 4;
      const chipH = isMultiLine
        ? Math.min(23, Math.max(18, (rowH - 10 - subGap) / 2))
        : Math.min(26, Math.max(19, rowH - 10));
      const blockH = lines.length * chipH + (lines.length - 1) * subGap;
      const firstLineY = cy - blockH / 2;

      const chipsSvg = lines.map((line, li) => {
        const lineRaw = line.reduce((a, it) => a + it.w, 0) + (line.length - 1) * chipGap;
        const scale = lineRaw > maxSpan ? maxSpan / lineRaw : 1;
        const fz = isMultiLine ? (n >= 6 ? 7.8 : 8.1) : (scale < 0.94 ? 7.8 : 8.3);
        const chipY = firstLineY + li * (chipH + subGap);
        const textY = chipY + chipH / 2 + fz * 0.34;
        let cx = 472;
        return line.map(({ ch, w }) => {
          totalChips += 1;
          if (ch.ctrl) ctrlCount += 1;
          const isScored = Boolean(ch.scored);
          if (isScored) scoredCount += 1;
          const cw = w * scale;
          const x = cx;
          cx += cw + chipGap * scale;
          const maskedOverlay = showMask && !isScored;
          let fill = 'var(--surface)';
          let stroke = 'var(--rule-strong)';
          let txtCls = 'inst-micro-muted';
          if (maskedOverlay) {
            fill = `url(#${uid}-hatch)`;
            stroke = 'var(--rule-strong)';
            txtCls = 'inst-micro-muted';
          } else if (ch.special === 'plum') {
            fill = 'var(--accent-plum-soft)';
            stroke = 'var(--accent-plum)';
            txtCls = 'inst-micro-plum';
          } else if (ch.special === 'warm') {
            fill = 'var(--accent-warm-soft)';
            stroke = 'var(--accent-warm)';
            txtCls = 'inst-micro-warm-bold';
          } else if (isScored) {
            fill = 'var(--accent-ok-soft)';
            stroke = 'var(--accent-ok)';
            txtCls = 'inst-micro-ok-bold';
          } else if (ch.ctrl) {
            fill = 'var(--accent-soft)';
            stroke = 'var(--accent-border)';
            txtCls = 'inst-micro-accent';
          }
          const label = ch.id ? `${ch.t} ${ch.id}` : ch.t;
          return `<rect x="${x.toFixed(1)}" y="${chipY.toFixed(1)}" width="${cw.toFixed(1)}" height="${chipH.toFixed(1)}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${ch.ctrl ? 1.15 : 0.85}" />
            <text x="${(x + cw / 2).toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle" class="${txtCls}" style="font-size:${fz}px">${esc(label)}</text>`;
        }).join('');
      }).join('');

      const wireD = `M 366 ${cy.toFixed(1)} C 406 ${cy.toFixed(1)}, 426 ${cy.toFixed(1)}, 466 ${cy.toFixed(1)}`;
      const pulseTone = m.tone === 'ok' ? 'ok' : m.tone === 'warm' ? 'warm' : m.tone === 'accent' ? 'accent' : 'muted';
      const pulse = focus && (m.scored || i === 1) ? `data-pulse="${pulseTone}" data-p-speed="0.58" data-p-r="2.4" data-p-phase="${(i * 0.17).toFixed(2)}"` : '';

      return `<g class="inst-clickable" data-msg="${i}" opacity="${focus ? 1 : 0.28}">
        <rect x="34" y="${y.toFixed(1)}" width="332" height="${rowH.toFixed(1)}" rx="3" class="${boxCls} ${isHov ? 'lp-is-active' : ''}" />
        <rect x="42" y="${(cy - 9).toFixed(1)}" width="40" height="18" rx="2" fill="${roleCol}" />
        <text x="62" y="${(cy + 3).toFixed(1)}" text-anchor="middle" class="lp-badge-ink" style="font-size:7.8px">${m.badge}</text>
        <text x="90" y="${(cy + (rowH >= 37 ? -3 : 3)).toFixed(1)}" class="inst-col-title" style="font-size:${rowH >= 37 ? 10.5 : 9.4}px">${esc(m.role)}</text>
        ${rowH >= 37 ? `<text x="90" y="${(cy + 11).toFixed(1)}" class="inst-micro-muted" style="font-size:8.1px">${esc(m.summary)}</text>` : ''}
        <path d="${wireD}" fill="none" stroke="${roleCol}" stroke-width="${isHov ? 2.1 : 1.3}" marker-end="url(#${uid}-arr-${pulseTone})" ${pulse} />
        <rect x="464" y="${(y + 1.5).toFixed(1)}" width="698" height="${(rowH - 3).toFixed(1)}" rx="2.5" fill="none" stroke="${isHov ? roleCol : 'var(--rule)'}" stroke-dasharray="${isHov ? 'none' : '2 3'}" />
        ${chipsSvg}
      </g>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L16', 'CHATML TEMPLATE SERIALIZATION · CONTROL TOKENS & OBSERVATION MASK', { dividers: [414], divTop: 64, divBot: 356, rightTag: `${n} 条消息 · ${ctrlCount} 枚原子控制符` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">结构化 JSON 对话消息 <tspan class="inst-col-sub">(messages[])</tspan></text>
      <text x="434" y="54" class="inst-col-no">02</text><text x="454" y="54" class="inst-col-title">apply_chat_template() 扁平词元流 <tspan class="inst-col-sub">${showMask ? '· 斜纹 = −100 忽略（含 tool_response！）' : '· 按控制符类型着色'}</tspan></text>
      ${rowsMarkup}
      <line x1="34" y1="364" x2="1166" y2="364" stroke="var(--rule)" stroke-dasharray="2 3" />
      <rect x="34" y="376" width="12" height="12" rx="1.5" fill="url(#${uid}-hatch)" stroke="var(--rule-strong)" /><text x="52" y="386" class="inst-micro-muted">−100 忽略（System / User / 沙箱返回）</text>
      <rect x="278" y="376" width="12" height="12" rx="1.5" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" /><text x="296" y="386" class="inst-micro-ok">✓ 计入 Loss（Assistant 思考/调用/回答 + #2 停止符）</text>
      <rect x="598" y="376" width="12" height="12" rx="1.5" fill="var(--accent-plum-soft)" stroke="var(--accent-plum)" /><text x="616" y="386" class="inst-micro-plum">&lt;think&gt; #25/#26</text>
      <rect x="720" y="376" width="12" height="12" rx="1.5" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" /><text x="738" y="386" class="inst-micro-warm">&lt;tool_call&gt; #21/#22</text>
      <text x="1166" y="386" text-anchor="end" class="inst-micro-accent">计分片段 ${scoredCount}/${totalChips} · 差一个换行即分布漂移</text>
      <text x="34" y="405" class="inst-micro-muted">注：推理框架（如 vLLM）和 SFT 训练必须共用完全一致的 chat_template；tool_response 属于外部环境观测（Observation），绝不能让模型当作自己生成的词去算 Loss</text>`;

    captionEl.innerHTML = withTool
      ? `<strong>关键护栏（Observation Mask）：</strong>外部计算器返回的 <code>&lt;tool_response&gt;-247&lt;/tool_response&gt;</code>（#23/#24）在 <code>labels</code> 中必须置为 <code>−100</code>，只监督模型<strong>发起调用</strong>（#21/#22）与<strong>基于结果作答</strong>！`
      : `当前为纯对话模板（${multiTurn ? '2 轮' : '1 轮'}${withThink ? ' + &lt;think&gt; 思考链' : ''}）。注意末尾 <code>&lt;|im_end|&gt; (#2)</code> 必须计入 Loss，否则模型停不下来。`;

    container.querySelector('[data-ct-opt="think"]').setAttribute('aria-pressed', String(withThink));
    container.querySelector('[data-ct-opt="tool"]').setAttribute('aria-pressed', String(withTool));
    container.querySelector('[data-ct-opt="multi"]').setAttribute('aria-pressed', String(multiTurn));
    container.querySelector('[data-ct-opt="mask"]').setAttribute('aria-pressed', String(showMask));
    runner.sync();
  }

  const onClick = e => {
    const opt = e.target.closest('[data-ct-opt]')?.dataset.ctOpt;
    if (opt) {
      if (opt === 'think') withThink = !withThink;
      else if (opt === 'tool') withTool = !withTool;
      else if (opt === 'multi') multiTurn = !multiTurn;
      else if (opt === 'mask') showMask = !showMask;
      hoverIdx = null;
      draw();
      return;
    }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  const onOver = e => {
    const el = e.target.closest('[data-msg]');
    const next = el ? Number(el.dataset.msg) : null;
    if (next !== hoverIdx) { hoverIdx = next; draw(); }
  };
  const onLeave = () => { if (hoverIdx !== null) { hoverIdx = null; draw(); } };

  container.addEventListener('click', onClick);
  svg.addEventListener('pointerover', onOver);
  svg.addEventListener('pointerleave', onLeave);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
    svg.removeEventListener('pointerover', onOver);
    svg.removeEventListener('pointerleave', onLeave);
  };
}

// =========================================================================
// LAB 17 · FIG. L17 — LoRA 低秩旁路与参数压缩仪
// =========================================================================
const RANKS = [1, 2, 4, 8, 16, 32, 64];
const ALPHAS = [4, 8, 16, 32, 64];
const LORA_TARGETS = {
  qv:    { label: '仅 Q / V 投影', calc: r => 8 * (r * (768 + 768) + r * (768 + 384)), desc: '2 矩阵/层 · 最省显存' },
  attn4: { label: '全部 Attention (4)', calc: r => 8 * (2 * r * (768 + 768) + 2 * r * (768 + 384)), desc: 'q/k/v/o_proj · MiniMind 常用' },
  all7:  { label: 'Attn + SwiGLU (7)', calc: r => 8 * (2 * r * 1536 + 2 * r * 1152 + 3 * r * (768 + 2432)), desc: '全线性层 · 接近全参微调' },
};

export function mountLoraLab(container) {
  const uid = nextPlateUid('lor');
  const TOTAL_PARAMS = 63912192;
  let rIdx = 3; // r = 8
  let aIdx = 2; // alpha = 16
  let targetKey = 'attn4';
  let merged = false;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="lora">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="LoRA 注入目标层">
        ${Object.entries(LORA_TARGETS).map(([k, v]) => `<button type="button" role="tab" data-lt="${k}" aria-selected="${k === targetKey}">${esc(v.label)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <button type="button" class="inst-action-chip" data-merge aria-pressed="false">切换：推理期权重合并</button>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="LoRA 低秩适配器冻结主干与推理合并图"></svg>`)}
    <div class="inst-console lp-sliders-grid2">
      <label class="lp-slider-cell">
        <div><span>低秩维度 <code>r</code>（瓶颈宽度）</span><strong data-out-r>r = 8</strong></div>
        <input type="range" min="0" max="${RANKS.length - 1}" step="1" value="${rIdx}" data-sr aria-label="LoRA 秩 r" />
      </label>
      <label class="lp-slider-cell">
        <div><span>缩放系数 <code>alpha</code>（乘子 α / r）</span><strong data-out-a>α = 16 (×2.00)</strong></div>
        <input type="range" min="0" max="${ALPHAS.length - 1}" step="1" value="${aIdx}" data-sa aria-label="LoRA alpha" />
      </label>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">按 MiniMind-3 真实 GQA 维度（<code>L=8, d=768, k/v=384, d_ff=2432, 总参=63,912,192</code>）精确计算；优化器显存按混合精度 AdamW（FP32 主权重+一/二阶矩 ≈ <code>12 B/可训练参数</code>）估算。</span>
      <span class="inst-foot-links"><a href="#/source/model/model_lora.py?line=1">model_lora.py ↗</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const mergeBtn = container.querySelector('[data-merge]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function draw() {
    const W = 1200, H = 420;
    const r = RANKS[rIdx];
    const alpha = ALPHAS[aIdx];
    const scale = alpha / r;
    const tObj = LORA_TARGETS[targetKey];
    const loraParams = tObj.calc(r);
    const pct = (loraParams / TOTAL_PARAMS) * 100;
    const singleW = 768 * 768; // 589,824
    const singleAB = 2 * 768 * r;
    const singlePct = (singleAB / singleW) * 100;

    // AdamW states + grads (~14B per trainable param: 2B grad + 12B fp32 master/m/v)
    const fullOptMb = (TOTAL_PARAMS * 14) / 1024 / 1024;
    const loraOptMb = (loraParams * 14) / 1024 / 1024;
    const loraFileMb = (loraParams * 2) / 1024 / 1024; // BF16 checkpoint

    // Visual bottleneck height proportional to log2(r)
    const waistH = Math.round(14 + rIdx * 9.5); // 14 .. 71px
    const by = 286; // LoRA branch center Y
    const topY = 148; // W0 center Y

    const mergedOverlay = merged ? `
      <rect x="280" y="92" width="236" height="112" rx="4" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="2.2" />
      <text x="398" y="138" text-anchor="middle" class="inst-tok-glyph" font-size="16">W_merged = W₀ + ${scale.toFixed(2)}·BA</text>
      <text x="398" y="158" text-anchor="middle" class="inst-micro-ok-bold">[768 × 768] · 单次矩阵乘 · 推理零额外延迟！</text>
      <text x="398" y="176" text-anchor="middle" class="inst-micro-muted">部署前离线合并 · 无需挂载旁路 A / B</text>
      <path d="M 104 ${topY} L 280 ${topY}" fill="none" stroke="var(--accent-ok)" stroke-width="2.6" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.55" data-p-r="3" />
      <path d="M 516 ${topY} L 732 ${topY}" fill="none" stroke="var(--accent-ok)" stroke-width="2.6" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.55" data-p-r="3" />
      <rect x="242" y="256" width="316" height="60" rx="3" fill="none" stroke="var(--rule-strong)" stroke-dasharray="4 4" opacity="0.55" />
      <text x="400" y="290" text-anchor="middle" class="inst-micro-muted">旁路 A · B 已吸收进 W₀（可随时卸载或热切换 LoRA）</text>
    ` : `
      <rect x="288" y="94" width="220" height="108" rx="3.5" fill="url(#${uid}-hatch)" stroke="var(--rule-strong)" stroke-width="1.3" />
      <rect x="348" y="114" width="100" height="20" rx="2" fill="var(--surface)" stroke="var(--rule-strong)" />
      <text x="398" y="128" text-anchor="middle" class="inst-micro-muted-bold" font-size="8.8">🔒 FROZEN W₀</text>
      <text x="398" y="156" text-anchor="middle" class="inst-col-title" font-size="13">[768 × 768] = 589,824</text>
      <text x="398" y="175" text-anchor="middle" class="inst-micro-muted" font-size="8.5">requires_grad = False · 仅前向不更新</text>
      <path d="M 104 ${topY} L 288 ${topY}" fill="none" stroke="var(--accent)" stroke-width="2" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.46" data-p-r="2.7" />
      <path d="M 508 ${topY} L 672 ${topY}" fill="none" stroke="var(--accent)" stroke-width="2" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.46" data-p-r="2.7" />
      <path d="M 668 ${topY + 26} L 516 ${topY + 26}" fill="none" stroke="var(--accent-warm)" stroke-width="1.5" stroke-dasharray="4 3" data-pulse="warm" data-p-speed="0.55" data-p-r="2.4" data-p-key="lora-lock" />
      <g data-impact-key="lora-lock" opacity="0">
        <circle cx="512" cy="${topY + 26}" r="5" class="inst-impact-ring" />
      </g>
      <text x="594" y="${topY + 41}" text-anchor="middle" class="inst-micro-warm" font-size="7.8">← grad 挡在冻结门外</text>

      <path d="M 134 ${topY} C 134 ${by}, 148 ${by}, 220 ${by}" fill="none" stroke="var(--accent-ok)" stroke-width="1.9" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.45" data-p-r="2.6" />
      <polygon points="222,${by - 42} 348,${by - waistH / 2} 348,${by + waistH / 2} 222,${by + 42}" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.5" />
      <text x="278" y="${by - 2}" text-anchor="middle" class="inst-micro-ok-bold" font-size="11">A [768×${r}]</text>
      <text x="278" y="${by + 12}" text-anchor="middle" class="inst-micro-muted" font-size="7.5">N(0, σ²) 初始化</text>
      <rect x="352" y="${by - waistH / 2 - 4}" width="64" height="${waistH + 8}" rx="2" fill="var(--accent-ok)" opacity="0.18" stroke="var(--accent-ok)" stroke-dasharray="2 2" />
      <text x="384" y="${by + 3.5}" text-anchor="middle" class="inst-micro-ok-bold" font-size="9.5">r = ${r}</text>
      <polygon points="420,${by - waistH / 2} 546,${by - 42} 546,${by + 42} 420,${by + waistH / 2}" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.5" />
      <text x="488" y="${by - 2}" text-anchor="middle" class="inst-micro-ok-bold" font-size="11">B [${r}×768]</text>
      <text x="488" y="${by + 12}" text-anchor="middle" class="inst-micro-muted" font-size="7.5">全 0 初始化 (ΔW=0)</text>
      <line x1="546" y1="${by}" x2="578" y2="${by}" stroke="var(--accent-ok)" stroke-width="1.8" />
      <rect x="578" y="${by - 15}" width="72" height="30" rx="15" class="inst-pill-bg" />
      <text x="614" y="${by + 3.5}" text-anchor="middle" class="inst-micro-accent" font-size="8.8">×${scale.toFixed(2)}</text>
      <path d="M 650 ${by} C 686 ${by}, 686 ${topY + 46}, 686 ${topY + 15}" fill="none" stroke="var(--accent-ok)" stroke-width="2" marker-end="url(#${uid}-arr-ok)" data-pulse="ok" data-p-speed="0.48" data-p-r="2.6" />
      <path d="M 636 ${by + 38} L 236 ${by + 38}" fill="none" stroke="var(--accent-warm)" stroke-width="1.8" marker-end="url(#${uid}-arr-warm)" data-pulse="warm" data-p-count="2" data-p-speed="0.42" data-p-r="2.5" />
      <text x="436" y="${by + 53}" text-anchor="middle" class="inst-micro-warm" font-size="8.2">← 梯度仅更新可训练低秩矩阵 A &amp; B（单层 q_proj 仅占 ${singlePct.toFixed(2)}%）</text>
      <circle cx="686" cy="${topY}" r="14" fill="var(--accent-ok-soft)" stroke="var(--accent-ok)" stroke-width="1.8" />
      <text x="686" y="${topY + 4.5}" text-anchor="middle" class="inst-micro-ok-bold" font-size="14">+</text>
      <line x1="700" y1="${topY}" x2="732" y2="${topY}" stroke="var(--accent-ok)" stroke-width="2" marker-end="url(#${uid}-arr-ok)" />
    `;

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L17', `LOW-RANK ADAPTATION (LORA) · ${merged ? 'MERGED FOR ZERO-LATENCY INFERENCE' : 'h = W₀x + (α/r)·B(Ax)'}`, { dividers: [834], divTop: 64, divBot: 378, rightTag: `r=${r} · α=${alpha} · 仅训 ${pct.toFixed(2)}%` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">单层线性投影旁路（以 q_proj [768×768] 为例）</text>
      <text x="854" y="54" class="inst-col-no">02</text><text x="874" y="54" class="inst-col-title">8 层参数与优化器账本</text>

      <rect x="34" y="${topY - 24}" width="70" height="48" rx="3" class="inst-die-outer" />
      <text x="69" y="${topY - 2}" text-anchor="middle" class="inst-col-title" font-size="11.5">x</text>
      <text x="69" y="${topY + 12}" text-anchor="middle" class="inst-micro-muted" font-size="8">768d</text>
      <rect x="734" y="${topY - 24}" width="74" height="48" rx="3" class="inst-die-outer" />
      <text x="771" y="${topY - 2}" text-anchor="middle" class="inst-micro-ok-bold" font-size="11.5">h</text>
      <text x="771" y="${topY + 12}" text-anchor="middle" class="inst-micro-muted" font-size="8">768d</text>
      ${mergedOverlay}

      <rect x="854" y="84" width="310" height="62" rx="3" class="lp-die-ok" />
      <text x="1009" y="117" text-anchor="middle" class="inst-kpi-ok">${pct.toFixed(2)}%</text>
      <text x="1009" y="135" text-anchor="middle" class="inst-micro-muted">可训练 ${loraParams.toLocaleString()} / 63,912,192</text>

      <text x="856" y="172" class="inst-micro-muted" font-size="8.5">全参微调 · 63.91M</text>
      <rect x="856" y="178" width="306" height="13" rx="2" fill="var(--accent-warm)" opacity="0.72" />
      <text x="856" y="211" class="inst-micro-ok-bold" font-size="8.5">LoRA (${esc(tObj.label)}) · ${(loraParams / 1e6).toFixed(3)}M</text>
      <rect x="856" y="217" width="306" height="13" rx="2" fill="var(--surface-subtle)" stroke="var(--rule)" />
      <rect x="856" y="217" width="${clamp(306 * pct / 100, 4, 306).toFixed(1)}" height="13" rx="2" fill="var(--accent-ok)" />

      <line x1="854" y1="248" x2="1164" y2="248" stroke="var(--rule)" stroke-dasharray="2 3" />
      <rect x="854" y="260" width="149" height="54" rx="2.5" class="inst-tok-box" />
      <text x="928" y="286" text-anchor="middle" class="inst-micro-warm-bold" font-size="13">${fullOptMb.toFixed(0)} MiB</text>
      <text x="928" y="302" text-anchor="middle" class="inst-micro-muted" font-size="8">全参 AdamW+梯度</text>
      <rect x="1015" y="260" width="149" height="54" rx="2.5" class="inst-tok-box" />
      <text x="1089" y="286" text-anchor="middle" class="inst-micro-ok-bold" font-size="13">${loraOptMb.toFixed(1)} MiB</text>
      <text x="1089" y="302" text-anchor="middle" class="inst-micro-muted" font-size="8">LoRA AdamW+梯度</text>

      <rect x="854" y="324" width="310" height="44" rx="2.5" class="inst-tok-box" />
      <text x="868" y="343" class="inst-micro-muted" font-size="8.5">独立 LoRA 权重文件体积（BF16）</text>
      <text x="1150" y="348" text-anchor="end" class="inst-micro-accent" font-size="13.5">${loraFileMb.toFixed(2)} MiB</text>
      <text x="868" y="358" class="inst-micro-muted" font-size="7.8">${esc(tObj.desc)} · 基座共享 122 MiB</text>
      <text x="34" y="396" class="inst-micro-muted">为什么 B 要全零初始化？确保训练第 0 步 ΔW = B·A = 0，模型输出与原预训练/SFT 底座 100% 一致，不会破坏已有能力</text>`;

    container.querySelector('[data-out-r]').textContent = `r = ${r}`;
    container.querySelector('[data-out-a]').textContent = `α = ${alpha} (缩放 ×${scale.toFixed(2)})`;
    mergeBtn.setAttribute('aria-pressed', String(merged));
    mergeBtn.textContent = merged ? '✓ 已合并（点此恢复训练旁路）' : '切换：推理期权重合并';
    container.querySelectorAll('[data-lt]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.lt === targetKey)));
    runner.sync();
  }

  const onClick = e => {
    const lt = e.target.closest('[data-lt]');
    if (lt) { targetKey = lt.dataset.lt; draw(); return; }
    if (e.target.closest('[data-merge]')) { merged = !merged; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  const onInput = e => {
    if (e.target.matches('[data-sr]')) { rIdx = Number(e.target.value); draw(); }
    if (e.target.matches('[data-sa]')) { aIdx = Number(e.target.value); draw(); }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
  };
}

// =========================================================================
// LAB 18 · FIG. L18 — vLLM PagedAttention 显存分页与 Prefix Caching
// =========================================================================
export function mountPagedAttnLab(container) {
  const uid = nextPlateUid('pga');
  const BLOCK = 64; // vLLM v0.34+ 默认块长 64 tok
  const SYS_BLOCKS = 2; // 128 tok 共享 System Prompt
  const TOTAL_PHYS = 24; // 24 × 64 = 1,536 tok 物理显存池
  const MAX_LEN_BLOCKS = 8; // 传统预留 512 tok / 请求
  let mode = 'paged'; // 'paged' | 'contig'
  let prefixCache = true;
  let userToks = [150, 96, 175]; // 各请求正文长度（不含 128 tok System Prompt）
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="paged-attn">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="KV 显存分配策略">
        <button type="button" role="tab" data-pm="paged" aria-selected="true">PagedAttention 分页 (vLLM)</button>
        <button type="button" role="tab" data-pm="contig" aria-selected="false">传统连续预留 (浪费碎片)</button>
      </div>
      <div class="inst-toolbar-right">
        <button type="button" class="inst-action-chip" data-pfx aria-pressed="true">✓ Prefix Caching 前缀共享</button>
        <button type="button" class="inst-action-chip" data-grow>+ 全部续写 48 tok</button>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 435" data-plate-svg role="img" aria-label="vLLM PagedAttention 显存分页与 Prefix Caching 前缀共享图"></svg>`)}
    <div class="inst-console lp-sliders-grid3">
      ${['A', 'B', 'C'].map((lbl, i) => `<label class="lp-slider-cell">
        <div><span>请求 Req ${lbl} 正文长度（+128 sys）</span><strong data-out-u="${i}"></strong></div>
        <input type="range" min="32" max="360" step="16" value="${userToks[i]}" data-su="${i}" aria-label="请求 ${lbl} 长度" />
      </label>`).join('')}
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">教学显存池示意：共 <code>24</code> 个物理块 × <code>64 tok/块</code>（对应 vLLM 默认块长）= <code>1,536 tok</code>；传统连续模式按 <code>--max-model-len=512</code>（8 块/请求）静态预留。多租户开启 Prefix Caching 时须由网关强制注入 <code>cache_salt</code>。</span>
      <span class="inst-foot-links"><a href="#/read/c-05-5">§5.5 PagedAttention 与排障 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const pfxBtn = container.querySelector('[data-pfx]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function draw() {
    const W = 1200, H = 435;
    const reqColors = ['accent', 'accent-warm', 'accent-plum'];
    const reqNames = ['Req A', 'Req B', 'Req C'];
    const isPaged = mode === 'paged';

    // Allocate 24 physical blocks (6 cols x 4 rows)
    const phys = Array.from({ length: TOTAL_PHYS }, (_, i) => ({ id: i, kind: 'free', owner: -1, fill: 0, ref: 0, lbl: '' }));
    const blockTables = [[], [], []];
    const reqOom = [false, false, false];
    let savedByPrefix = 0;

    if (isPaged) {
      // Deterministic scattered order to show non-contiguous allocation cleanly
      const order = [0, 1, 4, 9, 13, 2, 7, 15, 19, 3, 11, 16, 21, 5, 10, 14, 18, 22, 6, 8, 12, 17, 20, 23];
      let ptr = 0;
      const takeFree = () => (ptr < order.length ? order[ptr++] : -1);

      if (prefixCache) {
        const s0 = takeFree(), s1 = takeFree();
        phys[s0] = { id: s0, kind: 'shared', owner: -1, fill: 1, ref: 3, lbl: 'SYS0' };
        phys[s1] = { id: s1, kind: 'shared', owner: -1, fill: 1, ref: 3, lbl: 'SYS1' };
        for (let r = 0; r < 3; r++) blockTables[r].push(s0, s1);
        savedByPrefix = SYS_BLOCKS * 2; // saved 4 blocks (256 tok)
      }
      for (let r = 0; r < 3; r++) {
        if (!prefixCache) {
          for (let s = 0; s < SYS_BLOCKS; s++) {
            const p = takeFree();
            if (p === -1) { reqOom[r] = true; break; }
            phys[p] = { id: p, kind: 'used', owner: r, fill: 1, ref: 1, lbl: `${reqNames[r].slice(-1)}·S${s}` };
            blockTables[r].push(p);
          }
        }
        const need = Math.ceil(userToks[r] / BLOCK);
        for (let b = 0; b < need; b++) {
          const p = takeFree();
          if (p === -1) { reqOom[r] = true; break; }
          const usedInBlk = b === need - 1 ? (userToks[r] - b * BLOCK) : BLOCK;
          phys[p] = { id: p, kind: 'used', owner: r, fill: usedInBlk / BLOCK, ref: 1, lbl: `${reqNames[r].slice(-1)}·${b}` };
          blockTables[r].push(p);
        }
      }
    } else {
      // Contiguous allocation: reserve MAX_LEN_BLOCKS (8) contiguous blocks per request
      for (let r = 0; r < 3; r++) {
        const base = r * MAX_LEN_BLOCKS;
        const totTok = SYS_BLOCKS * BLOCK + userToks[r];
        const usedBlks = Math.ceil(totTok / BLOCK);
        for (let k = 0; k < MAX_LEN_BLOCKS; k++) {
          const pid = base + k;
          if (pid >= TOTAL_PHYS) { reqOom[r] = true; break; }
          if (k < usedBlks) {
            const fill = k === usedBlks - 1 ? ((totTok - k * BLOCK) / BLOCK) : 1;
            phys[pid] = { id: pid, kind: 'used', owner: r, fill, ref: 1, lbl: k < SYS_BLOCKS ? `${reqNames[r].slice(-1)}·S${k}` : `${reqNames[r].slice(-1)}·${k - SYS_BLOCKS}` };
            blockTables[r].push(pid);
          } else {
            phys[pid] = { id: pid, kind: 'reserved', owner: r, fill: 0, ref: 0, lbl: '预留' };
          }
        }
      }
    }

    // Physical grid coords (x: 696..1152, y: 92..322, 6 cols x 4 rows)
    const gx = 696, gy = 92, bw = 70, bh = 50, bgx = 7, bgy = 8;
    const pCenter = pid => {
      const c = pid % 6, r = Math.floor(pid / 6);
      return { x: gx + c * (bw + bgx), y: gy + r * (bh + bgy), cx: gx + c * (bw + bgx) + bw / 2, cy: gy + r * (bh + bgy) + bh / 2 };
    };

    // Col 01: Logical Requests (x: 34..376)
    const reqMarkup = [0, 1, 2].map(r => {
      const ry = 104 + r * 86;
      const totTok = SYS_BLOCKS * BLOCK + userToks[r];
      const uBlks = Math.ceil(userToks[r] / BLOCK);
      const col = `var(--${reqColors[r]})`;
      const chips = [];
      for (let s = 0; s < SYS_BLOCKS; s++) {
        chips.push(`<rect x="${46 + s * 36}" y="${ry + 24}" width="32" height="22" rx="2" fill="${isPaged && prefixCache ? 'var(--accent-ok-soft)' : 'var(--surface-subtle)'}" stroke="${isPaged && prefixCache ? 'var(--accent-ok)' : 'var(--rule-strong)'}" stroke-width="1" />
          <text x="${62 + s * 36}" y="${ry + 38}" text-anchor="middle" class="${isPaged && prefixCache ? 'inst-micro-ok-bold' : 'inst-micro-muted'}" font-size="7.5">SYS${s}</text>`);
      }
      for (let u = 0; u < uBlks; u++) {
        const x = 46 + (SYS_BLOCKS + u) * 36;
        const fill = u === uBlks - 1 ? ((userToks[r] - u * BLOCK) / BLOCK) : 1;
        chips.push(`<rect x="${x}" y="${ry + 24}" width="32" height="22" rx="2" fill="var(--surface-subtle)" stroke="${col}" stroke-width="1" />
          <rect x="${x}" y="${ry + 24}" width="${(32 * fill).toFixed(1)}" height="22" rx="2" fill="${col}" opacity="0.45" />
          <text x="${x + 16}" y="${ry + 38}" text-anchor="middle" class="inst-micro-muted" font-size="7.2">L${u + 2}</text>`);
      }
      // Block Table summary card (Col 02: x: 406..584)
      const listStr = blockTables[r].map(id => `P${id}`).join(' ');
      return `<rect x="34" y="${ry}" width="340" height="62" rx="3" class="inst-tok-box" />
        <text x="46" y="${ry + 17}" class="inst-col-title" font-size="11" fill="${col}">${reqNames[r]} <tspan class="inst-micro-muted">· ${totTok} tok (${SYS_BLOCKS + uBlks} 块)</tspan></text>
        ${reqOom[r] ? `<text x="364" y="${ry + 17}" text-anchor="end" class="inst-micro-warm-bold" font-size="8.5">⚠ 池满抢占!</text>` : `<text x="364" y="${ry + 17}" text-anchor="end" class="inst-micro-ok" font-size="8">${isPaged ? '按需分配' : '占死 8 块'}</text>`}
        ${chips.join('')}
        <line x1="374" y1="${ry + 31}" x2="412" y2="${ry + 31}" stroke="${col}" stroke-width="1.3" />
        <rect x="412" y="${ry + 4}" width="174" height="54" rx="2.5" class="inst-tok-box" />
        <text x="422" y="${ry + 20}" class="inst-micro-muted" font-size="8">Block Table · ${reqNames[r]}</text>
        <text x="422" y="${ry + 37}" font-family="var(--mono)" font-size="8.2" font-weight="600" fill="${col}">${esc(listStr.slice(0, 26))}</text>
        <text x="422" y="${ry + 49}" class="inst-micro-muted" font-size="7.4">${isPaged ? (prefixCache ? 'P0/P1 共享只读 · CoW' : '离散物理页映射') : `连续槽 P${r * 8}..P${r * 8 + 7}`}</text>`;
    }).join('');

    // Pointer curves from Block Tables (x=586) -> key physical blocks
    const ptrWires = [0, 1, 2].map(r => {
      const sy = 104 + r * 86 + 31;
      const tbl = blockTables[r];
      const targets = tbl.length <= 2 ? tbl : [tbl[0], tbl[tbl.length - 1]];
      const tone = r === 0 ? 'accent' : r === 1 ? 'warm' : 'plum';
      return targets.map((pid, ti) => {
        const pc = pCenter(pid);
        const isSh = isPaged && prefixCache && ti === 0;
        const d = `M 586 ${sy} C 634 ${sy}, 648 ${pc.cy.toFixed(1)}, ${pc.x.toFixed(1)} ${pc.cy.toFixed(1)}`;
        return `<path d="${d}" fill="none" stroke="${isSh ? 'var(--accent-ok)' : `var(--${reqColors[r]})`}" stroke-width="${isSh ? 1.8 : 1.25}" opacity="0.72" ${isSh ? 'stroke-dasharray="4 2"' : ''} data-pulse="${isSh ? 'ok' : tone}" data-p-speed="0.44" data-p-r="2.3" data-p-phase="${((r * 0.27 + ti * 0.4) % 1).toFixed(2)}" />`;
      }).join('');
    }).join('');

    // Physical Grid Cells
    const physMarkup = phys.map(b => {
      const { x, y } = pCenter(b.id);
      if (b.kind === 'free') {
        return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="2.5" fill="var(--surface)" stroke="var(--rule)" stroke-dasharray="2 2" />
          <text x="${x + 6}" y="${y + 13}" class="inst-micro-muted" font-size="7.5">P${b.id}</text>
          <text x="${x + bw / 2}" y="${y + 32}" text-anchor="middle" class="inst-micro-muted" font-size="8">空闲</text>`;
      }
      if (b.kind === 'reserved') {
        return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="2.5" fill="url(#${uid}-hatch-warm)" stroke="var(--accent-warm-border)" stroke-width="0.9" />
          <text x="${x + 6}" y="${y + 13}" class="inst-micro-warm" font-size="7.5">P${b.id}</text>
          <text x="${x + bw / 2}" y="${y + 32}" text-anchor="middle" class="inst-micro-warm" font-size="8">预留浪费</text>`;
      }
      const isSh = b.kind === 'shared';
      const col = isSh ? 'var(--accent-ok)' : `var(--${reqColors[b.owner]})`;
      const fillW = Math.max(4, bw * b.fill);
      return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="2.5" fill="var(--surface-subtle)" stroke="${col}" stroke-width="${isSh ? 1.8 : 1.1}" />
        <rect x="${x}" y="${y}" width="${fillW.toFixed(1)}" height="${bh}" rx="2.5" fill="${col}" opacity="${isSh ? 0.28 : 0.25}" />
        ${b.fill < 0.99 ? `<rect x="${(x + fillW).toFixed(1)}" y="${y}" width="${(bw - fillW).toFixed(1)}" height="${bh}" fill="url(#${uid}-hatch-warm)" opacity="0.55" />` : ''}
        <text x="${x + 6}" y="${y + 13}" font-family="var(--mono)" font-size="7.5" font-weight="700" fill="${col}">P${b.id}</text>
        ${isSh ? `<text x="${x + bw - 5}" y="${y + 13}" text-anchor="end" class="inst-micro-ok-bold" font-size="7">ref=3</text>` : ''}
        <text x="${x + bw / 2}" y="${y + 30}" text-anchor="middle" class="inst-col-title" font-size="9.5">${esc(b.lbl)}</text>
        <text x="${x + bw / 2}" y="${y + 42}" text-anchor="middle" class="inst-micro-muted" font-size="7.2">${Math.round(b.fill * BLOCK)}/${BLOCK}</text>`;
    }).join('');

    // Stats tape (y: 356..380)
    const usedToks = phys.reduce((acc, b) => acc + (b.kind === 'used' || b.kind === 'shared' ? b.fill * BLOCK : 0), 0);
    const tailFrag = phys.reduce((acc, b) => acc + (b.kind === 'used' ? (1 - b.fill) * BLOCK : 0), 0);
    const resWaste = phys.filter(b => b.kind === 'reserved').length * BLOCK;
    const freeToks = phys.filter(b => b.kind === 'free').length * BLOCK;
    const totCap = TOTAL_PHYS * BLOCK;
    const tw = 1044;
    const wUsed = (usedToks / totCap) * tw;
    const wFrag = (tailFrag / totCap) * tw;
    const wRes = (resWaste / totCap) * tw;
    const wFree = Math.max(0, tw - wUsed - wFrag - wRes);
    const wastePct = ((tailFrag + resWaste) / totCap * 100).toFixed(1);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L18', `VLLM PAGEDATTENTION · ${isPaged ? '64-TOK NON-CONTIGUOUS BLOCKS' : 'STATIC CONTIGUOUS RESERVATION'}`, { dividers: [392, 608], divTop: 64, divBot: 338, rightTag: `碎片+预留浪费 ${wastePct}%${isPaged && prefixCache ? ` · Prefix 省 ${savedByPrefix} 块` : ''}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">逻辑请求序列 <tspan class="inst-col-sub">(128 sys + 正文)</tspan></text>
      <text x="412" y="54" class="inst-col-no">02</text><text x="432" y="54" class="inst-col-title">页表 Block Table</text>
      <text x="696" y="54" class="inst-col-no">03</text><text x="716" y="54" class="inst-col-title">GPU 物理 KV 显存池 <tspan class="inst-col-sub">(24 块 × 64 tok = 1,536 tok)</tspan></text>
      ${reqMarkup}${ptrWires}${physMarkup}
      <line x1="34" y1="344" x2="1166" y2="344" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="104" y="372" text-anchor="end" class="inst-micro-muted">显存池占比</text>
      <rect x="112" y="356" width="${wUsed.toFixed(1)}" height="24" fill="var(--accent-ok)" />
      <rect x="${(112 + wUsed).toFixed(1)}" y="356" width="${wFrag.toFixed(1)}" height="24" fill="var(--accent-warm)" opacity="0.6" />
      <rect x="${(112 + wUsed + wFrag).toFixed(1)}" y="356" width="${wRes.toFixed(1)}" height="24" fill="url(#${uid}-hatch-warm)" stroke="var(--accent-warm-border)" />
      <rect x="${(112 + wUsed + wFrag + wRes).toFixed(1)}" y="356" width="${wFree.toFixed(1)}" height="24" fill="var(--surface-subtle)" stroke="var(--rule)" />
      ${wUsed > 70 ? `<text x="${(112 + wUsed / 2).toFixed(1)}" y="372" text-anchor="middle" class="lp-badge-ink">有效 ${Math.round(usedToks)}t</text>` : ''}
      ${wRes > 70 ? `<text x="${(112 + wUsed + wFrag + wRes / 2).toFixed(1)}" y="372" text-anchor="middle" class="inst-micro-warm-bold">预留浪费 ${Math.round(resWaste)}t</text>` : ''}
      ${wFree > 70 ? `<text x="${(112 + wUsed + wFrag + wRes + wFree / 2).toFixed(1)}" y="372" text-anchor="middle" class="inst-micro-muted">可接新请求 ${Math.round(freeToks)}t</text>` : ''}
      <text x="112" y="400" class="inst-micro-muted">有效 KV: ${Math.round(usedToks)} tok · 尾块碎片: ${Math.round(tailFrag)} tok (${(tailFrag / totCap * 100).toFixed(1)}%) · 静态预留浪费: ${Math.round(resWaste)} tok · 空闲可分配: ${Math.round(freeToks)} tok (${phys.filter(b => b.kind === 'free').length} 块)</text>`;

    userToks.forEach((v, i) => {
      const out = container.querySelector(`[data-out-u="${i}"]`);
      if (out) out.textContent = `${v} tok (+128 = ${v + 128})`;
      const sl = container.querySelector(`[data-su="${i}"]`);
      if (sl) sl.value = String(v);
    });
    container.querySelectorAll('[data-pm]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.pm === mode)));
    pfxBtn.setAttribute('aria-pressed', String(prefixCache));
    pfxBtn.disabled = !isPaged;
    pfxBtn.style.opacity = isPaged ? '1' : '0.42';
    pfxBtn.textContent = prefixCache ? '✓ Prefix Caching 前缀共享' : 'Prefix Caching 已关';
    runner.sync();
  }

  const onClick = e => {
    const pm = e.target.closest('[data-pm]');
    if (pm) { mode = pm.dataset.pm; draw(); return; }
    if (e.target.closest('[data-pfx]')) { prefixCache = !prefixCache; draw(); return; }
    if (e.target.closest('[data-grow]')) {
      userToks = userToks.map(v => (v + 48 > 360 ? 64 : v + 48));
      draw();
      return;
    }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  const onInput = e => {
    const idx = e.target.dataset.su;
    if (idx !== undefined) { userToks[Number(idx)] = Number(e.target.value); draw(); }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
  };
}

// =========================================================================
// LAB 19 · FIG. L19 — 训练与推理显存账本堆积仪（多模型 / GPU OOM 红线）
// =========================================================================
const VRAM_MODELS = {
  mm64:  { name: 'MiniMind-3 (64M)', paramsB: 0.0639, engramB: 0, layers: 8, kvHeads: 4, headDim: 96, hidden: 768, qsaRatio: 1 },
  q8b:   { name: 'Qwen3-8B (Dense)', paramsB: 8.0,    engramB: 0, layers: 36, kvHeads: 8, headDim: 128, hidden: 4096, qsaRatio: 1 },
  q27b:  { name: 'Qwen3.8-27B',      paramsB: 27.0,   engramB: 0, layers: 64, kvHeads: 4, headDim: 128, hidden: 5120, qsaRatio: 0.25 },
  q4moe: { name: 'Qwen4-35B-A3B',    paramsB: 35.0,   engramB: 20.5, layers: 40, kvHeads: 4, headDim: 128, hidden: 2048, qsaRatio: 0.25 },
};
const GPUS = [
  { id: 't4',   label: 'T4 · 16 GiB',    gb: 16 },
  { id: '4090', label: '4090 · 24 GiB',  gb: 24 },
  { id: 'a100', label: 'A100 · 80 GiB',  gb: 80 },
  { id: '2x80', label: '2×80 · 160 GiB', gb: 160 },
];
const PRECS = {
  fp32: { label: 'FP32', bytes: 4 },
  bf16: { label: 'BF16', bytes: 2 },
  fp8:  { label: 'FP8',  bytes: 1 },
  int4: { label: 'INT4', bytes: 0.55 },
};

export function mountVramBudgetLab(container) {
  const uid = nextPlateUid('vrm');
  let mode = 'infer'; // 'train' | 'infer'
  let modelKey = 'q27b';
  let gpuId = '4090';
  let precKey = 'int4';
  let batch = 8;
  let seqK = 8; // K tokens
  let useOpt1 = true; // train: grad checkpoint | infer: FP8 KV cache
  let useOpt2 = true; // train: LoRA (1.5%) | infer: offload Engram to RAM
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="vram-budget">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="场景切换">
        <button type="button" role="tab" data-vm="infer" aria-selected="true">推理部署显存 (vLLM)</button>
        <button type="button" role="tab" data-vm="train" aria-selected="false">训练显存 (AdamW)</button>
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" role="group" aria-label="模型选择">
          ${Object.entries(VRAM_MODELS).map(([k, v]) => `<button type="button" data-md="${k}" aria-pressed="${k === modelKey}">${esc(v.name.split(' ')[0])}</button>`).join('')}
        </div>
        <div class="inst-seg" role="group" aria-label="GPU 显存上限">
          ${GPUS.map(g => `<button type="button" data-gpu="${g.id}" aria-pressed="${g.id === gpuId}">${g.gb}G</button>`).join('')}
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 425" data-plate-svg role="img" aria-label="大模型训练与推理显存账本堆积与 OOM 红线图"></svg>`)}
    <div class="inst-console lp-sliders-grid4">
      <div class="lp-slider-cell">
        <div><span>权重精度</span><strong data-out-p>INT4</strong></div>
        <div class="inst-seg" role="group" aria-label="精度选择">
          ${Object.entries(PRECS).map(([k, v]) => `<button type="button" data-pr="${k}" aria-pressed="${k === precKey}">${v.label}</button>`).join('')}
        </div>
      </div>
      <label class="lp-slider-cell">
        <div><span data-lbl-b>并发请求数</span><strong data-out-b>8</strong></div>
        <input type="range" min="1" max="32" step="1" value="${batch}" data-sb aria-label="Batch 或并发数" />
      </label>
      <label class="lp-slider-cell">
        <div><span>上下文长度 (K tok)</span><strong data-out-s>8K</strong></div>
        <input type="range" min="1" max="64" step="1" value="${seqK}" data-ss aria-label="上下文长度 K" />
      </label>
      <div class="lp-slider-cell">
        <div><span>省显存开关</span><strong data-out-opt>已启</strong></div>
        <div class="inst-seg">
          <button type="button" data-o1 aria-pressed="true">KV FP8</button>
          <button type="button" data-o2 aria-pressed="true">Engram→RAM</button>
        </div>
      </div>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">按 1024³ GiB 口径估算（1B 参数 ≈ 10⁹）：权重、梯度、AdamW 优化器与标准 GQA/混合 KV 精确套公式；激活值与 CUDA/框架开销为教学工程估算，实测随引擎与 KV 块长变化。</span>
      <span class="inst-foot-links"><a href="#/read/c-05-2">§5.2 vLLM 显存规划 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function computeSlices(isBaseline = false) {
    const m = VRAM_MODELS[modelKey];
    const pr = isBaseline ? PRECS.bf16 : PRECS[precKey];
    const gbOf = bytes => bytes / (1024 ** 3);
    const activeParams = m.paramsB * 1e9;
    const engramOnGpu = (mode === 'infer' && !isBaseline && useOpt2) ? 0 : m.engramB * 1e9;
    const weights = gbOf((activeParams + engramOnGpu) * pr.bytes);

    if (mode === 'train') {
      const trainableFrac = (!isBaseline && useOpt2) ? 0.015 : 1.0;
      const trainable = activeParams * trainableFrac;
      const grads = gbOf(trainable * (pr.bytes >= 4 ? 4 : 2));
      const optim = gbOf(trainable * (pr.bytes >= 4 ? 8 : 12)); // m+v (+fp32 master copy in mixed precision)
      const seq = seqK * 1024;
      const ckptFactor = (!isBaseline && useOpt1) ? 0.25 : 1.0;
      const acts = gbOf(batch * seq * m.layers * m.hidden * 10 * ckptFactor);
      const cuda = m.paramsB < 1 ? 0.45 : 1.8;
      return [
        { k: 'weights', lbl: '模型权重', gb: weights, col: 'var(--accent)', note: `${pr.label} · ${m.engramB && !engramOnGpu ? 'Engram 卸载' : `${(m.paramsB + (engramOnGpu ? m.engramB : 0)).toFixed(m.paramsB < 1 ? 3 : 1)}B`}` },
        { k: 'grads',   lbl: '梯度 Grads', gb: grads, col: 'var(--accent-plum)', note: trainableFrac < 1 ? 'LoRA 1.5%' : '全量梯度' },
        { k: 'optim',   lbl: 'AdamW 状态', gb: optim, col: 'var(--accent-warm)', note: trainableFrac < 1 ? 'LoRA 仅 1.5%' : 'm+v+FP32 主副本' },
        { k: 'acts',    lbl: '前向激活值', gb: acts, col: 'var(--accent-ok)', note: ckptFactor < 1 ? 'Grad Ckpt (÷4)' : '未开重计算' },
        { k: 'cuda',    lbl: 'CUDA/框架', gb: cuda, col: 'var(--muted-soft)', note: 'PyTorch 上下文' },
      ];
    }
    const kvBytesPerElem = (!isBaseline && useOpt1) ? 1 : 2;
    const effLayers = m.layers * m.qsaRatio;
    const seq = seqK * 1024;
    const kvFull = gbOf(2 * effLayers * seq * m.kvHeads * m.headDim * kvBytesPerElem * batch);
    const linearState = m.qsaRatio < 1 ? (0.04 * batch * (m.layers * (1 - m.qsaRatio) / 30)) : 0;
    const kv = kvFull + linearState;
    const acts = Math.max(0.15, gbOf(batch * Math.min(seq, 4096) * m.hidden * 4 * 2));
    const cuda = m.paramsB < 1 ? 0.35 : 1.6;
    return [
      { k: 'weights', lbl: '模型权重', gb: weights, col: 'var(--accent)', note: `${pr.label}${m.engramB && !engramOnGpu ? ' (Engram→RAM)' : ''}` },
      { k: 'kv',      lbl: 'KV Cache 池', gb: kv, col: 'var(--accent-ok)', note: `${batch}并发×${seqK}K · ${kvBytesPerElem === 1 ? 'FP8' : 'BF16'}` },
      { k: 'acts',    lbl: '推理激活', gb: acts, col: 'var(--accent-plum)', note: 'Prefill 临时缓冲' },
      { k: 'cuda',    lbl: 'CUDA/vLLM', gb: cuda, col: 'var(--muted-soft)', note: 'CUDA Graph 预留' },
    ];
  }

  function draw() {
    const W = 1200, H = 425;
    const m = VRAM_MODELS[modelKey];
    const gpu = GPUS.find(g => g.id === gpuId) || GPUS[1];
    const curSlices = computeSlices(false);
    const baseSlices = computeSlices(true);
    const curTotal = curSlices.reduce((a, s) => a + s.gb, 0);
    const baseTotal = baseSlices.reduce((a, s) => a + s.gb, 0);
    const isOom = curTotal > gpu.gb;
    const savePct = baseTotal > 0 ? Math.max(0, Math.round((1 - curTotal / baseTotal) * 100)) : 0;

    // Left stacked bar chart (x: 84..512, y: 92..344)
    const pT = 96, pB = 344, ph = pB - pT;
    const yMax = Math.max(gpu.gb * 1.25, curTotal * 1.12, Math.min(baseTotal * 1.08, gpu.gb * 2.6), 4);
    const yOf = g => pB - (clamp(g, 0, yMax) / yMax) * ph;
    const drawStack = (bx, bw, slices, label, total, isCur) => {
      let acc = 0;
      const rects = slices.map(s => {
        const y1 = yOf(acc + s.gb), y0 = yOf(acc);
        acc += s.gb;
        const h = Math.max(0, y0 - y1);
        return h > 0.6 ? `<rect x="${bx}" y="${y1.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" fill="${s.col}" opacity="${isCur ? 0.88 : 0.34}" stroke="var(--bg)" stroke-width="0.9" />
          ${h >= 16 && isCur ? `<text x="${bx + bw / 2}" y="${(y1 + h / 2 + 3).toFixed(1)}" text-anchor="middle" class="lp-badge-ink" font-size="8.2">${s.gb >= 1 ? `${s.gb.toFixed(1)}G` : `${(s.gb * 1024).toFixed(0)}M`}</text>` : ''}` : '';
      }).join('');
      const topY = yOf(total);
      const capped = total > yMax;
      return `${rects}
        <text x="${bx + bw / 2}" y="${(Math.max(pT - 6, topY - 7)).toFixed(1)}" text-anchor="middle" class="${isCur ? (isOom ? 'inst-micro-warm-bold' : 'inst-micro-ok-bold') : 'inst-micro-muted'}" font-size="10.5">${capped ? '↑ ' : ''}${total >= 10 ? total.toFixed(1) : total.toFixed(2)} GiB</text>
        <text x="${bx + bw / 2}" y="${pB + 17}" text-anchor="middle" class="${isCur ? 'inst-col-title' : 'inst-micro-muted'}" font-size="10.5">${label}</text>`;
    };

    const oomY = yOf(gpu.gb);
    const ticks = [0, 0.25, 0.5, 0.75, 1.0].map(f => yMax * f);

    // Right breakdown bars (x: 562..1162)
    const barMax = 290;
    const breakdown = curSlices.map((s, i) => {
      const y = 136 + i * 42;
      const frac = curTotal > 0 ? s.gb / curTotal : 0;
      const bw = Math.max(4, frac * barMax);
      return `<rect x="568" y="${y - 8}" width="10" height="10" rx="1.5" fill="${s.col}" />
        <text x="586" y="${y + 1}" class="inst-col-title" font-size="11.5">${esc(s.lbl)}</text>
        <text x="586" y="${y + 14}" class="inst-micro-muted" font-size="8">${esc(s.note)}</text>
        <rect x="744" y="${y - 7}" width="${barMax}" height="15" rx="2" fill="var(--surface-subtle)" />
        <rect x="744" y="${y - 7}" width="${bw.toFixed(1)}" height="15" rx="2" fill="${s.col}" opacity="0.88" />
        <text x="1102" y="${y + 4}" text-anchor="end" class="inst-col-title" font-size="10.5">${s.gb >= 1 ? `${s.gb.toFixed(2)} GiB` : `${(s.gb * 1024).toFixed(0)} MiB`}</text>
        <text x="1156" y="${y + 4}" text-anchor="end" class="inst-micro-muted" font-size="9">${(frac * 100).toFixed(1)}%</text>`;
    }).join('');

    const headroom = gpu.gb - curTotal;
    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L19', `VRAM MEMORY BUDGET · ${mode === 'train' ? 'TRAINING (ADAMW)' : 'INFERENCE (VLLM)'} · ${m.name.toUpperCase()}`, { dividers: [540], divTop: 64, divBot: 380, rightTag: isOom ? `⚠ OOM 超出 ${Math.abs(headroom).toFixed(1)} GiB` : `✓ 余量 ${headroom.toFixed(1)} GiB` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">显存堆积塔 vs GPU 红线 <tspan class="inst-col-sub">(GiB)</tspan></text>
      <text x="562" y="54" class="inst-col-no">02</text><text x="582" y="54" class="inst-col-title">分项显存账本 <tspan class="inst-col-sub">(较 BF16 未优化基线省 ${savePct}%)</tspan></text>
      ${isOom ? `<rect x="86" y="${pT}" width="424" height="${Math.max(0, oomY - pT).toFixed(1)}" fill="url(#${uid}-hatch-warm)" opacity="0.45" />` : ''}
      ${ticks.map(v => `<line x1="86" y1="${yOf(v).toFixed(1)}" x2="510" y2="${yOf(v).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="78" y="${(yOf(v) + 3.5).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${v >= 10 ? Math.round(v) : v.toFixed(1)}G</text>`).join('')}
      <line x1="86" y1="${pB}" x2="510" y2="${pB}" stroke="var(--rule-strong)" />
      ${drawStack(126, 108, baseSlices, 'BF16 未优化基线', baseTotal, false)}
      ${drawStack(276, 118, curSlices, '当前配置', curTotal, true)}
      <path d="M 86 ${oomY.toFixed(1)} L 510 ${oomY.toFixed(1)}" fill="none" stroke="var(--accent-warm)" stroke-width="2" stroke-dasharray="6 3" data-pulse="warm" data-p-speed="0.22" data-p-r="2.4" />
      <rect x="410" y="${(oomY - 19).toFixed(1)}" width="100" height="16" rx="2" fill="var(--accent-warm)" />
      <text x="460" y="${(oomY - 8).toFixed(1)}" text-anchor="middle" class="lp-badge-ink" font-size="7.5">OOM · ${gpu.gb} GiB</text>

      <rect x="566" y="78" width="592" height="36" rx="3" fill="${isOom ? 'var(--accent-warm-soft)' : 'var(--accent-ok-soft)'}" stroke="${isOom ? 'var(--accent-warm)' : 'var(--accent-ok-border)'}" />
      <text x="582" y="100" class="${isOom ? 'inst-micro-warm-bold' : 'inst-micro-ok-bold'}" font-size="11">${isOom ? `⚠ 显存溢出（OOM）：需 ${curTotal.toFixed(2)} GiB > ${gpu.label}` : `✓ 可平稳运行：预计 ${curTotal.toFixed(2)} GiB / ${gpu.label}（富余 ${headroom.toFixed(2)} GiB）`}</text>
      <text x="1144" y="100" text-anchor="end" class="inst-micro-muted" font-size="9">${esc(m.name)}</text>
      ${breakdown}
      <line x1="566" y1="348" x2="1158" y2="348" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="566" y="368" class="inst-micro-muted" font-size="8.6">${mode === 'train' ? '全参混合精度 AdamW ≈ 16–18 B/参数（2B 权重 + 2B 梯度 + 12B FP32 主副本/m/v）；开启 LoRA 后梯度与优化器直降 ~98.5%！' : `KV 公式：2 × ${m.layers * m.qsaRatio} 全局层 × ${seqK}K × ${m.kvHeads} KV头 × ${m.headDim} × ${useOpt1 ? '1B(FP8)' : '2B(BF16)'} × ${batch} 并发`}</text>
      <text x="34" y="400" class="inst-micro-muted">${m.engramB > 0 ? 'Qwen4-35B-A3B 含 ~20.5B L2 Engram N-gram 表，推理开启「Engram→RAM」可卸载到主机内存，大幅压低 GPU 显存门槛' : '切换左上角模型 / GPU / 精度，体验为何 64M 模型训练要吃几 GB、27B 模型 INT4 能塞进单卡 24G 4090'}</text>`;

    container.querySelector('[data-out-p]').textContent = PRECS[precKey].label;
    container.querySelector('[data-lbl-b]').textContent = mode === 'train' ? '微批 Batch Size' : '并发请求数';
    container.querySelector('[data-out-b]').textContent = String(batch);
    container.querySelector('[data-out-s]').textContent = `${seqK}K`;
    const o1 = container.querySelector('[data-o1]');
    const o2 = container.querySelector('[data-o2]');
    o1.textContent = mode === 'train' ? 'Grad Ckpt' : 'KV FP8';
    o2.textContent = mode === 'train' ? 'LoRA' : 'Engram→RAM';
    o1.setAttribute('aria-pressed', String(useOpt1));
    o2.setAttribute('aria-pressed', String(useOpt2));
    container.querySelector('[data-out-opt]').textContent = (useOpt1 || useOpt2) ? '已优化' : '原始';
    container.querySelectorAll('[data-vm]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.vm === mode)));
    container.querySelectorAll('[data-md]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.md === modelKey)));
    container.querySelectorAll('[data-gpu]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gpu === gpuId)));
    container.querySelectorAll('[data-pr]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pr === precKey)));
    runner.sync();
  }

  const onClick = e => {
    const vm = e.target.closest('[data-vm]');
    if (vm) { mode = vm.dataset.vm; if (mode === 'train' && precKey === 'int4') precKey = 'bf16'; draw(); return; }
    const md = e.target.closest('[data-md]');
    if (md) { modelKey = md.dataset.md; draw(); return; }
    const gp = e.target.closest('[data-gpu]');
    if (gp) { gpuId = gp.dataset.gpu; draw(); return; }
    const pr = e.target.closest('[data-pr]');
    if (pr) { precKey = pr.dataset.pr; draw(); return; }
    if (e.target.closest('[data-o1]')) { useOpt1 = !useOpt1; draw(); return; }
    if (e.target.closest('[data-o2]')) { useOpt2 = !useOpt2; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  const onInput = e => {
    if (e.target.matches('[data-sb]')) { batch = Number(e.target.value); draw(); }
    if (e.target.matches('[data-ss]')) { seqK = Number(e.target.value); draw(); }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
  };
}
