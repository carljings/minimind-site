// V8.1 交互实验室套件（Labs 08 · 09 · 10 · 12）— 瑞士科学铜版全景 SVG 交互仪器
// 全部在浏览器本地计算，严格遵守 Nginx CSP（零内联事件），并显式区分真实参数与教学示意值。

import {
  nextPlateUid, esc, clamp, reduceMotion,
  plateDefs, plateChrome, plateWrap, crosshair, createPulseRunner,
} from './svg-plate.js';

const sigmoid = x => 1 / (1 + Math.exp(-clamp(x, -40, 40)));
const logsigmoid = x => (x >= 0 ? -Math.log1p(Math.exp(-x)) : x - Math.log1p(Math.exp(x)));

// 整词友好折行（中文按 ~1.85 宽、英文单词尽量不断裂），用于 SVG 标本卡多行描述
function wrapSvgText(text, maxUnits = 34, maxLines = 4) {
  const tokens = String(text || '').match(/[A-Za-z0-9_.+-]+|\s+|./g) || [];
  const unitOf = s => [...s].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 1.85 : 0.96), 0);
  const lines = [];
  let cur = '', u = 0;
  for (const tok of tokens) {
    const w = unitOf(tok);
    if (u + w > maxUnits && cur.trim()) {
      lines.push(cur.trimEnd());
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = lines[maxLines - 1].replace(/[·\s]+$/, '').slice(0, -1) + '…';
        return lines;
      }
      cur = tok.trimStart();
      u = unitOf(cur);
    } else {
      cur += tok;
      u += w;
    }
  }
  if (cur.trim() && lines.length < maxLines) lines.push(cur.trimEnd());
  return lines;
}

// =========================================================================
// LAB 08 · FIG. L08 — DPO 偏好拔河拓扑 × 损失/梯度双曲线
// =========================================================================
export function mountDpoLab(container) {
  const uid = nextPlateUid('dpo');
  const presets = [
    { name: '刚起步 (π = π_ref)', beta: 0.15, dw: 0.0, dl: 0.0 },
    { name: '模型答反了 (纠偏)', beta: 0.15, dw: -4.0, dl: 6.0 },
    { name: '健康对齐态', beta: 0.15, dw: 5.5, dl: -6.5 },
    { name: '双降退化警告', beta: 0.15, dw: -6.0, dl: -18.0 },
  ];
  let beta = 0.15, dw = 2.0, dl = -3.0, pairedMask = true;
  let activePreset = -1;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="dpo">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="group" aria-label="DPO 状态预设">
        ${presets.map((p, i) => `<button type="button" data-dpo-preset="${i}" aria-selected="false">${esc(p.name)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">L = −log σ(β·(Δlog π_w − Δlog π_l))</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 415" data-plate-svg role="img" aria-label="DPO 偏好拔河拓扑与损失梯度双曲线图"></svg>`)}
    <div class="inst-console lp-sliders-grid3">
      <label class="lp-slider-cell">
        <div><span>温度约束 <code>β</code> <small>(默认 0.15)</small></span><strong data-val-beta></strong></div>
        <input type="range" min="0.05" max="0.50" step="0.01" value="${beta}" data-s-beta aria-label="温度约束 beta" />
      </label>
      <label class="lp-slider-cell">
        <div><span>好回答偏移 <code>Δlog π(y_w|x)</code></span><strong data-val-dw></strong></div>
        <input type="range" min="-15" max="15" step="0.5" value="${dw}" data-s-dw aria-label="好回答对数概率偏移" />
      </label>
      <label class="lp-slider-cell">
        <div><span>坏回答偏移 <code>Δlog π(y_l|x)</code></span><strong data-val-dl></strong></div>
        <input type="range" min="-20" max="15" step="0.5" value="${dl}" data-s-dl aria-label="坏回答对数概率偏移" />
      </label>
    </div>
    <div class="lp-sub-sheet lp-pair-sheet">
      <div class="lp-sheet-head">
        <span>PR #829 · 空 <code>&lt;think&gt;</code> 成对掩码开关</span>
        <button type="button" class="inst-action-chip" data-dpo-pair aria-pressed="true">已修复：成对共享</button>
      </div>
      <div class="v6-pair-cols" data-dpo-pair-view></div>
      <p class="lp-inline-note" data-dpo-note></p>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">公式严格对齐 <code>trainer/train_dpo.py:34</code>；对数概率偏移为教学示意滑杆，归一化常数 <code>log Z(x)</code> 在相减时精确抵消。</span>
      <span class="inst-foot-links"><a href="#/source/trainer/train_dpo.py?line=34">train_dpo.py:34 ↗</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const sBeta = container.querySelector('[data-s-beta]');
  const sDw = container.querySelector('[data-s-dw]');
  const sDl = container.querySelector('[data-s-dl]');
  const pairBtn = container.querySelector('[data-dpo-pair]');
  const pairView = container.querySelector('[data-dpo-pair-view]');
  const noteEl = container.querySelector('[data-dpo-note]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function draw() {
    const W = 1200, H = 415;
    const rw = beta * dw;
    const rl = beta * dl;
    const margin = rw - rl;
    const loss = -logsigmoid(margin);
    const gradW = sigmoid(-margin);
    const winProb = sigmoid(margin);
    const thrust = beta * gradW;
    const collapseWarn = dw < -2.0 && margin > 0.5;

    // Col 01: Tug-of-war topology (x: 34..420)
    const refY = 216;
    const yReward = r => refY - clamp(r, -3.0, 3.0) * 35; // [111, 321]
    const yw = yReward(rw);
    const yl = yReward(rl);
    // Avoid overlapping labels if rw ≈ rl
    let ywLbl = yw, ylLbl = yl;
    if (Math.abs(ywLbl - ylLbl) < 42) {
      const mid = (ywLbl + ylLbl) / 2;
      ywLbl = mid - 23;
      ylLbl = mid + 23;
    }
    const pSpd = (0.20 + gradW * 0.62).toFixed(2);
    const arrowLen = Math.round(14 + clamp(thrust * 120, 4, 34));
    const chosenD = `M 108 ${refY} C 186 ${refY}, 206 ${yw.toFixed(1)}, 276 ${yw.toFixed(1)}`;
    const rejectD = `M 108 ${refY} C 186 ${refY}, 206 ${yl.toFixed(1)}, 276 ${yl.toFixed(1)}`;

    // Col 02: Loss & Gradient Dual Curve (x: 454..916)
    const pL = 500, pR = 898, pT = 88, pB = 336, pw = pR - pL, ph = pB - pT;
    const xM = m => pL + ((clamp(m, -4, 4) + 4) / 8) * pw;
    const yL = l => pT + (1 - clamp(l, 0, 4.2) / 4.2) * ph;
    const yG = g => pT + (1 - g) * ph;

    const lossPts = [], gradPts = [];
    for (let i = 0; i <= 80; i += 1) {
      const m = -4 + (i / 80) * 8;
      lossPts.push(`${xM(m).toFixed(1)},${yL(-logsigmoid(m)).toFixed(1)}`);
      gradPts.push(`${xM(m).toFixed(1)},${yG(sigmoid(-m)).toFixed(1)}`);
    }
    const lossPathD = lossPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt}`).join(' ');
    const areaD = `${lossPathD} L ${pR} ${pB} L ${pL} ${pB} Z`;
    const cx = xM(margin), cy = yL(loss), gy = yG(gradW);

    // Local tangent line at (margin, loss) with exact slope dL/dm = -sigma(-margin)
    const dm = 0.65;
    const tx1 = xM(margin - dm), ty1 = yL(loss + dm * gradW);
    const tx2 = xM(margin + dm), ty2 = yL(loss - dm * gradW);

    // Col 03: Win prob gauge bar
    const barW = 200;
    const fillW = clamp(winProb * barW, 8, barW - 8);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L08', 'DIRECT PREFERENCE OPTIMIZATION · TUG-OF-WAR & LOSS/GRADIENT CURVES', { dividers: [436, 932], divTop: 68, divBot: 374, rightTag: collapseWarn ? '⚠ 双降退化警告' : `β=${beta.toFixed(2)} · m=${margin >= 0 ? '+' : ''}${margin.toFixed(2)}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">隐式奖励拔河拓扑 <tspan class="inst-col-sub">(r = β·Δlog π)</tspan></text>
      <text x="456" y="54" class="inst-col-no">02</text><text x="476" y="54" class="inst-col-title">损失与梯度权重双曲线 <tspan class="inst-col-sub">(斜率 = −σ(−m))</tspan></text>
      <text x="952" y="54" class="inst-col-no">03</text><text x="972" y="54" class="inst-col-title">实时读数 <tspan class="inst-col-sub">BRADLEY-TERRY</tspan></text>
      ${collapseWarn ? `<rect x="116" y="${refY}" width="298" height="122" fill="url(#${uid}-hatch-warm)" opacity="0.55" />
        <rect x="128" y="102" width="268" height="24" rx="3" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.2" />
        <text x="262" y="117.5" text-anchor="middle" class="inst-micro-warm-bold">⚠ 双降区：好/坏回答同步低于 π_ref！</text>` : ''}
      <line x1="112" y1="${refY}" x2="416" y2="${refY}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="4 4" opacity="0.45" />
      <text x="74" y="${refY - 36}" text-anchor="middle" class="inst-micro-muted" font-size="8.5">π_ref 基准 (r=0)</text>
      <line x1="74" y1="${refY - 32}" x2="74" y2="${refY - 28}" stroke="var(--muted-soft)" stroke-width="0.9" />
      <line x1="276" y1="98" x2="276" y2="334" stroke="var(--rule-strong)" stroke-width="1" />
      ${[-2, 0, 2].map(t => `<line x1="272" y1="${yReward(t)}" x2="280" y2="${yReward(t)}" stroke="var(--rule-strong)" />`).join('')}
      <path d="${chosenD}" fill="none" stroke="${rw < -0.3 ? 'var(--accent-warm)' : 'var(--accent-ok)'}" stroke-width="${(1.8 + gradW * 3.0).toFixed(1)}" stroke-linecap="round" data-pulse="${rw < -0.3 ? 'warm' : 'ok'}" data-p-count="2" data-p-speed="${pSpd}" data-p-r="2.9" />
      <path d="${rejectD}" fill="none" stroke="var(--accent-warm)" stroke-width="${(1.6 + gradW * 2.4).toFixed(1)}" stroke-linecap="round" opacity="0.82" data-pulse="warm" data-p-count="2" data-p-speed="${pSpd}" data-p-r="2.6" />
      <rect x="40" y="${refY - 28}" width="68" height="56" rx="3" class="inst-die-outer" />
      <rect x="44" y="${refY - 24}" width="60" height="48" rx="2" class="inst-die-inner" />
      <text x="74" y="${refY - 3}" text-anchor="middle" class="inst-micro-muted">PROMPT</text>
      <text x="74" y="${refY + 15}" text-anchor="middle" class="inst-tok-glyph" font-size="16">x</text>
      <circle cx="276" cy="${yw.toFixed(1)}" r="5" fill="${rw < -0.3 ? 'var(--accent-warm)' : 'var(--accent-ok)'}" stroke="var(--bg)" stroke-width="1.4" />
      <circle cx="276" cy="${yl.toFixed(1)}" r="5" fill="var(--accent-warm)" stroke="var(--bg)" stroke-width="1.4" />
      <line x1="262" y1="${yw.toFixed(1)}" x2="262" y2="${(yw - arrowLen).toFixed(1)}" stroke="var(--accent-ok)" stroke-width="2" marker-end="url(#${uid}-arr-ok)" />
      <line x1="262" y1="${yl.toFixed(1)}" x2="262" y2="${(yl + arrowLen).toFixed(1)}" stroke="var(--accent-warm)" stroke-width="2" marker-end="url(#${uid}-arr-warm)" />
      <line x1="281" y1="${yw.toFixed(1)}" x2="296" y2="${ywLbl.toFixed(1)}" stroke="var(--accent-ok-border)" stroke-width="0.9" />
      <rect x="296" y="${(ywLbl - 17).toFixed(1)}" width="120" height="34" rx="2.5" class="${rw < -0.3 ? 'lp-die-warm' : 'lp-die-ok'}" />
      <text x="305" y="${(ywLbl - 2).toFixed(1)}" class="${rw < -0.3 ? 'inst-micro-warm-bold' : 'inst-micro-ok-bold'}">↑ chosen y_w</text>
      <text x="305" y="${(ywLbl + 11).toFixed(1)}" class="inst-micro-muted">r_w = ${rw >= 0 ? '+' : ''}${rw.toFixed(2)}</text>
      <line x1="281" y1="${yl.toFixed(1)}" x2="296" y2="${ylLbl.toFixed(1)}" stroke="var(--accent-warm-border)" stroke-width="0.9" />
      <rect x="296" y="${(ylLbl - 17).toFixed(1)}" width="120" height="34" rx="2.5" class="lp-die-warm" />
      <text x="305" y="${(ylLbl - 2).toFixed(1)}" class="inst-micro-warm-bold">↓ rejected y_l</text>
      <text x="305" y="${(ylLbl + 11).toFixed(1)}" class="inst-micro-muted">r_l = ${rl >= 0 ? '+' : ''}${rl.toFixed(2)}</text>
      <text x="224" y="362" text-anchor="middle" class="inst-micro-muted">箭头长度 ∝ 梯度推力 β·σ(−m) = ${thrust.toFixed(4)}</text>

      <line x1="${pL}" y1="${pB}" x2="${pR}" y2="${pB}" stroke="var(--rule-strong)" />
      <line x1="${xM(0)}" y1="${pT}" x2="${xM(0)}" y2="${pB}" stroke="var(--ink)" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.4" />
      ${[0, Math.log(2), 2, 4].map(lv => `<line x1="${pL}" y1="${yL(lv).toFixed(1)}" x2="${pR}" y2="${yL(lv).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="${pL - 8}" y="${(yL(lv) + 3.5).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${lv === Math.log(2) ? 'ln2' : lv.toFixed(0)}</text>`).join('')}
      ${crosshair(xM(0), yL(Math.log(2)), 4)}
      <path d="${areaD}" fill="url(#${uid}-area-accent)" />
      <polyline points="${gradPts.join(' ')}" fill="none" stroke="var(--accent-warm)" stroke-width="1.7" stroke-dasharray="5 3" />
      <path d="${lossPathD}" fill="none" stroke="var(--accent)" stroke-width="2.5" data-pulse="accent" data-p-speed="0.24" data-p-r="2.6" />
      <line x1="${tx1.toFixed(1)}" y1="${ty1.toFixed(1)}" x2="${tx2.toFixed(1)}" y2="${ty2.toFixed(1)}" stroke="var(--accent-ok)" stroke-width="1.6" stroke-linecap="round" opacity="0.85" />
      <line x1="${cx.toFixed(1)}" y1="${pT}" x2="${cx.toFixed(1)}" y2="${pB}" stroke="var(--ink)" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.55" />
      <circle cx="${cx.toFixed(1)}" cy="${gy.toFixed(1)}" r="4.5" fill="var(--accent-warm)" stroke="var(--bg)" stroke-width="1.3" />
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="var(--accent)" stroke="var(--bg)" stroke-width="1.6" />
      <line x1="${pR - 208}" y1="77" x2="${pR - 190}" y2="77" stroke="var(--accent)" stroke-width="2.4" />
      <text x="${pR - 185}" y="80" class="inst-micro-accent">Loss −log σ(m)</text>
      <line x1="${pR - 92}" y1="77" x2="${pR - 74}" y2="77" stroke="var(--accent-warm)" stroke-width="1.8" stroke-dasharray="4 2" />
      <text x="${pR - 69}" y="80" class="inst-micro-warm">权重 σ(−m)</text>
      ${[-4, -2, 0, 2, 4].map(mv => `<text x="${xM(mv).toFixed(1)}" y="${pB + 16}" text-anchor="middle" class="inst-micro-muted">${mv === 0 ? '0 (π=π_ref)' : (mv > 0 ? `+${mv}` : mv)}</text>`).join('')}
      <text x="${pR + 6}" y="${yG(1) + 4}" class="inst-micro-warm" font-size="8">1.0</text>
      <text x="${pR + 6}" y="${yG(0.5) + 4}" class="inst-micro-warm" font-size="8">0.5</text>
      <text x="${pR + 6}" y="${yG(0) + 4}" class="inst-micro-warm" font-size="8">0</text>

      <rect x="954" y="88" width="208" height="58" rx="3" class="inst-tok-box" />
      <text x="1058" y="119" text-anchor="middle" class="inst-kpi-big">${loss.toFixed(4)}</text>
      <text x="1058" y="136" text-anchor="middle" class="inst-micro-muted">DPO Loss · 初始 ln2≈0.6931</text>
      <rect x="954" y="154" width="208" height="56" rx="3" class="inst-tok-box" />
      <text x="1058" y="184" text-anchor="middle" class="${margin >= 0 && !collapseWarn ? 'inst-kpi-ok' : 'inst-kpi-warm'}">${margin >= 0 ? '+' : ''}${margin.toFixed(3)}</text>
      <text x="1058" y="201" text-anchor="middle" class="inst-micro-muted">Margin (r_w − r_l)</text>
      <rect x="954" y="218" width="100" height="54" rx="3" class="inst-tok-box" />
      <text x="1004" y="246" text-anchor="middle" class="inst-micro-warm-bold" font-size="14">${gradW.toFixed(3)}</text>
      <text x="1004" y="262" text-anchor="middle" class="inst-micro-muted">σ(−m) 权重</text>
      <rect x="1062" y="218" width="100" height="54" rx="3" class="inst-tok-box" />
      <text x="1112" y="246" text-anchor="middle" class="inst-micro-accent" font-size="14">${thrust.toFixed(3)}</text>
      <text x="1112" y="262" text-anchor="middle" class="inst-micro-muted">β·σ(−m)</text>
      <text x="958" y="302" class="inst-micro-muted">隐式胜率 σ(m)</text>
      <text x="1158" y="302" text-anchor="end" class="${winProb >= 0.5 ? 'inst-micro-ok-bold' : 'inst-micro-warm-bold'}">${(winProb * 100).toFixed(1)}%</text>
      <rect x="958" y="310" width="${barW}" height="14" rx="2" fill="var(--accent-warm-soft)" stroke="var(--rule-strong)" />
      <rect x="958" y="310" width="${fillW.toFixed(1)}" height="14" rx="2" fill="var(--accent-ok)" />
      <line x1="${958 + barW / 2}" y1="307" x2="${958 + barW / 2}" y2="327" stroke="var(--ink)" stroke-width="1.2" opacity="0.55" />
      <text x="1058" y="346" text-anchor="middle" class="${collapseWarn ? 'inst-micro-warm-bold' : margin < 0 ? 'inst-micro-warm' : 'inst-micro-ok'}">${collapseWarn ? '⚠ r_w < 0 · 建议 lr ≤ 5e-8' : margin < 0 ? '模型答反 · 高权重猛烈纠偏' : margin === 0 ? '平衡起点 π = π_ref' : '偏好已拉开 · 梯度温和衰减'}</text>
      <text x="34" y="392" class="inst-micro-muted">短绿线 = 损失曲线在当前 margin 处的切线（斜率 dL/dm = −σ(−m)）：答得越反，切线越陡，拉推越猛</text>`;

    container.querySelector('[data-val-beta]').textContent = beta.toFixed(2);
    container.querySelector('[data-val-dw]').textContent = `${dw >= 0 ? '+' : ''}${dw.toFixed(1)}`;
    container.querySelector('[data-val-dl]').textContent = `${dl >= 0 ? '+' : ''}${dl.toFixed(1)}`;
    container.querySelectorAll('[data-dpo-preset]').forEach(b => b.setAttribute('aria-selected', String(Number(b.dataset.dpoPreset) === activePreset)));

    pairBtn.setAttribute('aria-pressed', String(pairedMask));
    pairBtn.textContent = pairedMask ? '✓ 已修复：成对共享' : '⚠ 旧 Bug：独立随机';
    pairView.innerHTML = pairedMask
      ? `<div class="good"><small>chosen</small><code>请先规律起床时间，睡前 1 小时远离手机…</code></div><div class="bad"><small>rejected</small><code>多喝热水早点睡就好了。</code></div>`
      : `<div class="good"><small>chosen (已去标签)</small><code>请先规律起床时间…</code></div><div class="bad"><small>rejected (残留空标签!)</small><code>&lt;think&gt;&lt;/think&gt;多喝热水…</code></div>`;
    noteEl.className = `lp-inline-note ${collapseWarn || !pairedMask ? 'is-warn' : ''}`;
    noteEl.innerHTML = collapseWarn
      ? `<strong>双降退化警告：</strong><code>margin = +${margin.toFixed(2)}</code> 看似很大，但 <code>r_w = ${rw.toFixed(2)} &lt; 0</code> 说明好回答概率也在掉！这就是 <code>trainer/train_dpo.py:128</code> 建议 <code>lr ≤ 5e-8</code> 的原因。`
      : pairedMask
        ? `当前 <code>Δlog π_w − Δlog π_l = ${(dw - dl).toFixed(1)}</code>，乘以 <code>β=${beta.toFixed(2)}</code> 得到隐式奖励差 <code>${margin >= 0 ? '+' : ''}${margin.toFixed(3)}</code>。`
        : `<strong>格式偏差风险（#829 修复前）：</strong>两条样本独立随机去空 <code>&lt;think&gt;</code>，模型会偷懒学会「见空标签就压低概率」，而非分辨内容好坏。`;

    runner.sync();
  }

  const onInput = () => { activePreset = -1; beta = Number(sBeta.value); dw = Number(sDw.value); dl = Number(sDl.value); draw(); };
  const onClick = e => {
    const p = e.target.closest('[data-dpo-preset]');
    if (p) {
      activePreset = Number(p.dataset.dpoPreset);
      const item = presets[activePreset];
      beta = item.beta; dw = item.dw; dl = item.dl;
      sBeta.value = beta; sDw.value = dw; sDl.value = dl;
      draw();
      return;
    }
    if (e.target.closest('[data-dpo-pair]')) { pairedMask = !pairedMask; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  sBeta.addEventListener('input', onInput);
  sDw.addEventListener('input', onInput);
  sDl.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  draw();

  return () => {
    runner.destroy();
    sBeta.removeEventListener('input', onInput);
    sDw.removeEventListener('input', onInput);
    sDl.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
  };
}

// =========================================================================
// LAB 09 · FIG. L09 — PPO · GRPO · CISPO · GSPO 桑基 × 比率示波器
// =========================================================================
export function mountRlAlgoLab(container) {
  const uid = nextPlateUid('rla');
  let rewards = [2.4, 1.7, 0.6, 0.3, -0.4, -1.1];
  let seqLen = 256;
  let moeNoise = 0.22;
  let algo = 'all';
  let pausedPulse = reduceMotion();

  const shortLabels = ['G1 推理+工具全对', 'G2 正确略啰嗦', 'G3 格式对算错尾数', 'G4 未闭合 think', 'G5 复读扣分', 'G6 工具参数错误'];
  const baseNoise = Array.from({ length: 64 }, (_, i) => {
    const raw = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const u = (raw - Math.floor(raw)) * 2 - 1;
    const spike = (i === 14 || i === 33 || i === 49) ? (i === 33 ? -2.9 : 3.2) : 1.0;
    return u * spike;
  });

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="rl-algo">
    <div class="lp-spec-strip is-4" aria-label="四种后训练算法显存模型数量对比">
      <div><strong>PPO</strong><span>4 模型</span><small>Actor + Critic + Ref + RM</small></div>
      <div><strong>GRPO</strong><span>3 模型</span><small>Policy + Ref + RM（无 Critic）</small></div>
      <div class="is-hi"><strong>CISPO</strong><span>MiniMind 默认</span><small>截断并 detach 权重 · 保反思梯度</small></div>
      <div class="is-hi2"><strong>GSPO</strong><span>Qwen 自研</span><small>序列级几何平均 · ε≈4e-4</small></div>
    </div>
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="比率算法过滤">
        <button type="button" role="tab" data-rl-algo="all" aria-selected="true">全部对比</button>
        <button type="button" role="tab" data-rl-algo="grpo" aria-selected="false">GRPO · [0.8,1.2]</button>
        <button type="button" role="tab" data-rl-algo="cispo" aria-selected="false">CISPO · ε≤5.0</button>
        <button type="button" role="tab" data-rl-algo="gspo" aria-selected="false">GSPO · 序列级</button>
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" role="group" aria-label="组内得分预设">
          <button type="button" data-rl-preset="spread" aria-pressed="true">分化明显</button>
          <button type="button" data-rl-preset="tie" aria-pressed="false">全对无梯度</button>
          <button type="button" data-rl-preset="one" aria-pressed="false">唯独 1 条对</button>
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 430" data-plate-svg role="img" aria-label="GRPO 组内优势桑基与 Token/序列重要性比率示波器"></svg>`)}
    <div class="inst-console lp-sliders-grid2">
      <label class="lp-slider-cell">
        <div><span>回答长度 <code>|y|</code> (tokens)</span><strong data-val-len></strong></div>
        <input type="range" min="32" max="2048" step="32" value="${seqLen}" data-s-len aria-label="回答长度" />
      </label>
      <label class="lp-slider-cell">
        <div><span>MoE 路由 / Off-policy 抖动</span><strong data-val-noise></strong></div>
        <input type="range" min="0.02" max="0.55" step="0.01" value="${moeNoise}" data-s-noise aria-label="MoE 路由抖动" />
      </label>
    </div>
    <div class="lp-sub-sheet">
      <div class="lp-sheet-head">
        <span>拖动 G = 6 条回答得分 <code>rᵢ ∈ [−3, +3]</code>（实时驱动左侧桑基流粗细与优势 Aᵢ）</span>
        <small data-rl-gsum></small>
      </div>
      <div class="lp-rl-sliders">
        ${rewards.map((r, i) => `<label class="lp-slider-cell is-compact">
          <div><span>${esc(shortLabels[i])}</span><strong data-r-out="${i}">r=${r.toFixed(1)}</strong></div>
          <input type="range" min="-3" max="3" step="0.1" value="${r}" data-r-idx="${i}" aria-label="${esc(shortLabels[i])} 得分" />
        </label>`).join('')}
      </div>
      <p class="lp-inline-note" data-rl-note></p>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">组内优势公式对齐 <code>trainer/train_grpo.py:115</code>；比率尖峰曲线使用确定性伪随机序列演示 MoE 路由抖动（非单次实测日志）。</span>
      <span class="inst-foot-links"><a href="#/source/trainer/train_grpo.py?line=115">train_grpo.py:115 ↗</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const gsumEl = container.querySelector('[data-rl-gsum]');
  const noteEl = container.querySelector('[data-rl-note]');
  const sLen = container.querySelector('[data-s-len]');
  const sNoise = container.querySelector('[data-s-noise]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);
  let activePreset = 'spread';

  function draw() {
    const W = 1200, H = 430;
    // Left Sankey math
    const mu = rewards.reduce((a, b) => a + b, 0) / rewards.length;
    const vari = rewards.reduce((a, b) => a + (b - mu) ** 2, 0) / rewards.length;
    const std = Math.sqrt(vari);
    const dead = std < 0.01;
    const advs = rewards.map(r => (r - mu) / (std + 1e-4));

    const ox = 104, oy = 214;
    const sankeyMarkup = rewards.map((r, i) => {
      const y = 102 + i * 44;
      const a = advs[i];
      const pos = a >= 0;
      const sw = dead ? 1.1 : (1.2 + Math.min(Math.abs(a), 2.2) * 2.0);
      const d = `M ${ox} ${oy} C 142 ${oy}, 148 ${y}, 184 ${y}`;
      const bw = dead ? 0 : Math.min((Math.abs(a) / 2.2) * 38, 38);
      const bx = pos ? 386 : 386 - bw;
      const pulse = !dead && Math.abs(a) >= 0.25 ? `data-pulse="${pos ? 'ok' : 'warm'}" data-p-speed="${(0.24 + Math.min(Math.abs(a), 2) * 0.16).toFixed(2)}" data-p-r="${(2.0 + Math.min(Math.abs(a), 2) * 0.8).toFixed(1)}" data-p-phase="${(i * 0.17).toFixed(2)}"` : '';
      return `<path d="${d}" fill="none" stroke="${dead ? 'var(--muted-soft)' : pos ? 'var(--accent-ok)' : 'var(--accent-warm)'}" stroke-width="${sw.toFixed(1)}" ${dead ? 'stroke-dasharray="3 3"' : ''} opacity="${dead ? 0.45 : 0.82}" stroke-linecap="round" ${pulse} />
        <rect x="184" y="${y - 14}" width="154" height="28" rx="2.5" class="${dead ? 'lp-die-muted' : pos ? 'inst-grpo-box-pos' : 'inst-grpo-box-neg'}" />
        <text x="192" y="${y + 3.5}" class="inst-grpo-txt" font-size="10">${esc(shortLabels[i])}</text>
        <text x="332" y="${y + 3.5}" text-anchor="end" class="inst-micro-muted" font-size="8.5">${r >= 0 ? '+' : ''}${r.toFixed(1)}</text>
        <rect x="348" y="${y - 5}" width="76" height="10" rx="1.5" fill="var(--surface-subtle)" />
        ${bw > 0 ? `<rect x="${bx.toFixed(1)}" y="${y - 5}" width="${bw.toFixed(1)}" height="10" rx="1.5" fill="${pos ? 'var(--accent-ok)' : 'var(--accent-warm)'}" />` : ''}
        <line x1="386" y1="${y - 8}" x2="386" y2="${y + 8}" class="inst-zero-tick" />
        <text x="470" y="${y + 3.5}" text-anchor="end" class="${dead ? 'inst-micro-muted' : pos ? 'inst-micro-ok-bold' : 'inst-micro-warm-bold'}" font-size="9">${a >= 0 ? '+' : ''}${a.toFixed(2)}</text>`;
    }).join('');

    // Right Oscilloscope math
    const scaleLen = 1 + Math.log2(seqLen / 32) * 0.14;
    const logRatios = baseNoise.map(n => n * moeNoise * scaleLen * 0.45);
    const tokRatios = logRatios.map(lr => Math.exp(clamp(lr, -2.5, 2.5)));
    const rawSum = logRatios.reduce((a, b) => a + b, 0) * (seqLen / logRatios.length);
    const meanLog = logRatios.reduce((a, b) => a + b, 0) / logRatios.length;
    const gspoRatio = Math.exp(meanLog / Math.sqrt(seqLen / 64));
    const grpoClipped = tokRatios.filter(r => r < 0.8 || r > 1.2).length;
    const maxTok = Math.max(...tokRatios);
    const minTok = Math.min(...tokRatios);

    const pL = 550, pR = 1152, pT = 96, pB = 318, pw = pR - pL, ph = pB - pT;
    const yMax = Math.max(2.2, Math.min(6.0, maxTok + 0.38));
    const xOf = i => pL + (i / (tokRatios.length - 1)) * pw;
    const yOf = v => pT + (1 - clamp(v, 0, yMax) / yMax) * ph;

    const showGrpo = algo === 'all' || algo === 'grpo';
    const showCispo = algo === 'all' || algo === 'cispo';
    const showGspo = algo === 'all' || algo === 'gspo';
    const rawPathD = tokRatios.map((r, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(r).toFixed(1)}`).join(' ');
    const bandTop = yOf(1.2), bandBot = yOf(0.8);
    const cispoCap = yOf(Math.min(5.0, yMax));
    const gspoY = yOf(gspoRatio);

    const spikes = [14, 33, 49].map(idx => {
      const r = tokRatios[idx];
      const out = r < 0.8 || r > 1.2;
      const sx = xOf(idx).toFixed(1), sy = yOf(r).toFixed(1);
      const keptByCispo = algo === 'cispo';
      return `<g>
        ${out ? `<circle cx="${sx}" cy="${sy}" r="8.5" fill="none" stroke="${keptByCispo ? 'var(--accent-ok)' : 'var(--accent-warm)'}" stroke-width="1.2" opacity="0.7" />` : ''}
        <circle cx="${sx}" cy="${sy}" r="4.2" fill="${out ? (keptByCispo ? 'var(--accent-ok)' : 'var(--accent-warm)') : 'var(--accent)'}" stroke="var(--bg)" stroke-width="1.2" />
      </g>`;
    }).join('');

    const rawProdStr = Math.abs(rawSum) > 8 ? (rawSum > 0 ? '>10³ (溢出)' : '<10⁻³ (归零)') : Math.exp(rawSum).toFixed(2);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L09', 'GROUP RELATIVE SANKEY & IMPORTANCE RATIO OSCILLOSCOPE', { dividers: [488], divTop: 68, divBot: 392, rightTag: `|y|=${seqLen} tok · GSPO sᵢ=${gspoRatio.toFixed(4)}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">G=6 组内相对优势桑基 <tspan class="inst-col-sub">(Aᵢ=(rᵢ−μ)/σ)</tspan></text>
      <text x="506" y="54" class="inst-col-no">02</text><text x="526" y="54" class="inst-col-title">重要性比率示波器 <tspan class="inst-col-sub">(Token 级 rₜ vs GSPO 序列级 sᵢ)</tspan></text>
      <text x="34" y="75" class="inst-micro-muted">μ = ${mu.toFixed(2)} · σ = ${std.toFixed(2)}</text>
      <text x="470" y="75" text-anchor="end" class="${dead ? 'inst-micro-warm-bold' : 'inst-micro-ok'}">${dead ? '⚠ σ=0 零梯度' : '✓ 相对优势有效'}</text>
      <rect x="34" y="182" width="70" height="64" rx="3" class="inst-die-outer" />
      <rect x="38" y="186" width="62" height="56" rx="2" class="inst-die-inner" />
      <text x="69" y="209" text-anchor="middle" class="inst-micro-muted">同一题目</text>
      <text x="69" y="229" text-anchor="middle" class="inst-tok-glyph" font-size="14">G = 6</text>
      ${sankeyMarkup}
      ${dead ? `<rect x="198" y="196" width="174" height="32" rx="3" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" stroke-width="1.4" />
        <text x="285" y="216" text-anchor="middle" class="inst-micro-warm-bold">⚠ 全组同分 · 梯度归零</text>` : ''}
      <text x="34" y="384" class="inst-micro-muted">无需 Critic 价值网络 · 绿流 = 拉升高于均值 · 陶土 = 压低低于均值</text>

      ${showGrpo ? `<rect x="${pL}" y="${bandTop.toFixed(1)}" width="${pw}" height="${Math.max(2, bandBot - bandTop).toFixed(1)}" fill="url(#${uid}-hatch)" stroke="var(--accent-border)" stroke-width="0.7" opacity="0.85" />` : ''}
      <line x1="${pL}" y1="${pB}" x2="${pR}" y2="${pB}" stroke="var(--rule-strong)" />
      ${[0, 1, Math.round(yMax * 10) / 10].map(v => `<line x1="${pL}" y1="${yOf(v).toFixed(1)}" x2="${pR}" y2="${yOf(v).toFixed(1)}" stroke="${v === 1 ? 'var(--ink)' : 'var(--rule)'}" stroke-dasharray="${v === 1 ? '4 4' : '2 3'}" opacity="${v === 1 ? 0.42 : 1}" />
        <text x="${pL - 8}" y="${(yOf(v) + 3.5).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${v.toFixed(1)}</text>`).join('')}
      ${showCispo && yMax >= 2.4 ? `<line x1="${pL}" y1="${cispoCap.toFixed(1)}" x2="${pR}" y2="${cispoCap.toFixed(1)}" stroke="var(--accent-plum)" stroke-width="1.3" stroke-dasharray="6 3" />
        <text x="${pR - 4}" y="${(cispoCap - 5).toFixed(1)}" text-anchor="end" class="inst-micro-plum">CISPO 权重上界 ε_high=5.0（detach 保留 ∇log π）</text>` : ''}
      ${(showGrpo || showCispo) ? `<path d="${rawPathD}" fill="none" stroke="var(--accent)" stroke-width="1.8" opacity="0.88" data-pulse="accent" data-p-speed="0.28" data-p-r="2.6" />${spikes}` : ''}
      ${showGspo ? `<path d="M ${pL} ${gspoY.toFixed(1)} L ${pR} ${gspoY.toFixed(1)}" fill="none" stroke="var(--accent-ok)" stroke-width="2.6" data-pulse="ok" data-p-speed="0.22" data-p-r="2.9" />
        <text x="${pL}" y="80" class="inst-micro-ok-bold">━ GSPO 序列比率 sᵢ = ${gspoRatio.toFixed(5)}（几何平均长度归一化）</text>` : ''}
      ${(showGrpo || showCispo) ? `<text x="${pR}" y="80" text-anchor="end" class="inst-micro-muted">━ Token rₜ${showGrpo ? ' · 斜纹=[0.8, 1.2]' : ''}</text>` : ''}
      <text x="${pL}" y="${pB + 15}" class="inst-micro-muted">Token 1</text>
      <text x="${(pL + pR) / 2}" y="${pB + 15}" text-anchor="middle" class="inst-micro-muted">圆环 = 低概率「反思」/ MoE 路由跳变尖峰（t=14, 33, 49）</text>
      <text x="${pR}" y="${pB + 15}" text-anchor="end" class="inst-micro-muted">Token ${seqLen}</text>

      <rect x="510" y="346" width="154" height="46" rx="2.5" class="inst-tok-box" />
      <text x="587" y="367" text-anchor="middle" class="${grpoClipped > 8 ? 'inst-micro-warm-bold' : 'inst-col-title'}" font-size="13">${grpoClipped}/64 (${Math.round(grpoClipped / 64 * 100)}%)</text>
      <text x="587" y="382" text-anchor="middle" class="inst-micro-muted">GRPO 越界归零</text>
      <rect x="674" y="346" width="154" height="46" rx="2.5" class="inst-tok-box" />
      <text x="751" y="367" text-anchor="middle" class="inst-micro-accent" font-size="12.5">${minTok.toFixed(2)} ~ ${maxTok.toFixed(2)}</text>
      <text x="751" y="382" text-anchor="middle" class="inst-micro-muted">Token ratio 极值</text>
      <rect x="838" y="346" width="154" height="46" rx="2.5" class="inst-tok-box" />
      <text x="915" y="367" text-anchor="middle" class="inst-micro-warm-bold" font-size="12.5">${rawProdStr}</text>
      <text x="915" y="382" text-anchor="middle" class="inst-micro-muted">未归一化连乘</text>
      <rect x="1002" y="346" width="154" height="46" rx="2.5" class="inst-tok-box" />
      <text x="1079" y="367" text-anchor="middle" class="inst-micro-ok-bold" font-size="12.5">${gspoRatio.toFixed(5)}</text>
      <text x="1079" y="382" text-anchor="middle" class="inst-micro-muted">GSPO 几何平均 sᵢ</text>`;

    container.querySelector('[data-val-len]').textContent = `${seqLen} tok`;
    container.querySelector('[data-val-noise]').textContent = moeNoise.toFixed(2);
    gsumEl.textContent = `μ=${mu.toFixed(2)} · σ=${std.toFixed(2)} · ${dead ? '⚠ 全组无梯度' : '✓ 有效相对信号'}`;
    rewards.forEach((r, i) => {
      const out = container.querySelector(`[data-r-out="${i}"]`);
      if (out) out.textContent = `r=${r.toFixed(1)} · A=${advs[i] >= 0 ? '+' : ''}${advs[i].toFixed(2)}`;
    });
    container.querySelectorAll('[data-rl-algo]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.rlAlgo === algo)));
    container.querySelectorAll('[data-rl-preset]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rlPreset === activePreset)));
    noteEl.innerHTML = algo === 'gspo'
      ? `<strong>GSPO（arXiv:2507.18071）：</strong>把 <code>|y|=${seqLen}</code> 个 Token 的对数比率求平均再取指数，彻底抚平 MoE 专家切换造成的单点尖峰，无需 Routing Replay。`
      : algo === 'cispo'
        ? `<strong>CISPO（MiniMind-3 默认）：</strong><code>clamped_ratio = clamp(r, max=5.0).detach()</code>，即使 3 个关键反思尖峰冲出 <code>[0.8, 1.2]</code>，它们的 <code>∇log π</code> 依然照常更新！`
        : `当前有 <strong>${grpoClipped}</strong> 个采样点越过 GRPO 的 <code>[0.8, 1.2]</code> 裁剪带（梯度归零）；而 <strong>GSPO 序列比率</strong> <code>sᵢ=${gspoRatio.toFixed(5)}</code> 几乎纹丝不动。`;

    runner.sync();
  }

  const onInput = e => {
    const idx = e.target.dataset.rIdx;
    if (idx !== undefined) {
      activePreset = '';
      rewards[Number(idx)] = Number(e.target.value);
      draw();
      return;
    }
    if (e.target === sLen) { seqLen = Number(sLen.value); draw(); }
    if (e.target === sNoise) { moeNoise = Number(sNoise.value); draw(); }
  };
  const onClick = e => {
    const p = e.target.closest('[data-rl-preset]');
    if (p) {
      activePreset = p.dataset.rlPreset;
      rewards = activePreset === 'tie' ? [1.5, 1.5, 1.5, 1.5, 1.5, 1.5]
        : activePreset === 'one' ? [2.8, -0.5, -0.5, -0.5, -0.5, -0.5]
          : [2.4, 1.7, 0.6, 0.3, -0.4, -1.1];
      rewards.forEach((r, i) => {
        const sl = container.querySelector(`[data-r-idx="${i}"]`);
        if (sl) sl.value = String(r);
      });
      draw();
      return;
    }
    const a = e.target.closest('[data-rl-algo]');
    if (a) { algo = a.dataset.rlAlgo; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };

  container.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
  };
}

// =========================================================================
// LAB 10 · FIG. L10 — Qwen4-35B-A3B 40 层 3:1 全脊柱 × 256→8 路由 × 1M 显存
// =========================================================================
export function mountQwen4Lab(container) {
  const uid = nextPlateUid('qw4');
  const tokenPresets = [
    { tok: 'def quick_sort', domain: 'Python 算法', experts: [12, 29, 67, 104, 141, 188, 211, 244], weights: [0.22, 0.17, 0.14, 0.12, 0.11, 0.09, 0.08, 0.07], engram: '命中语法模板 def …(arr):', note: '路由集中在代码结构、递归控制流与类型推导专家子群。' },
    { tok: '∫ sin(x) dx', domain: '数学微积分', experts: [5, 42, 78, 93, 132, 165, 203, 250], weights: [0.24, 0.18, 0.14, 0.11, 0.10, 0.09, 0.08, 0.06], engram: '命中积分表 −cos(x)+C', note: '激活符号推理与公式变换专家，L2 Engram 表提供原函数先验。' },
    { tok: '北京故宫建于', domain: '中文事实记忆', experts: [18, 54, 89, 117, 152, 179, 219, 236], weights: [0.21, 0.19, 0.14, 0.12, 0.10, 0.09, 0.08, 0.07], engram: '强命中 L2 Engram 历史表', note: '静态事实由 ~20.5B Engram 表 O(1) 查表承接，减少 FFN 算力浪费。' },
    { tok: '<tool_call>', domain: 'Agent 工具调用', experts: [3, 37, 64, 111, 147, 192, 224, 248], weights: [0.23, 0.17, 0.15, 0.12, 0.10, 0.09, 0.08, 0.06], engram: '命中 JSON Schema 闭合', note: '激活函数签名校验、参数类型对齐与多轮规划专家。' },
    { tok: '等一下，验证', domain: '思维链反思', experts: [9, 48, 82, 126, 160, 199, 231, 255], weights: [0.20, 0.18, 0.15, 0.13, 0.11, 0.09, 0.08, 0.06], engram: '低查表权重 · 依赖 QSA', note: '关键反思 Token 通过 QSA 稀疏检索层回跳前文关键推导步骤。' },
  ];
  const efforts = [
    { id: 'off', label: 'off', budget: '0 tok', latency: '1.0×', pct: 6, desc: '关闭内部思考，直出答案，适合翻译与简单问答。' },
    { id: 'low', label: 'low', budget: '~256–1K', latency: '1.6×', pct: 25, desc: '轻量草稿验证，兼顾速度与基本逻辑准确性。' },
    { id: 'high', label: 'high', budget: '~4K–16K', latency: '4.2×', pct: 62, desc: '完整多步拆解、自我校验与回溯，适合复杂代码与数学题。' },
    { id: 'xhigh', label: 'xhigh', budget: '32K+ tok', latency: '8.5×', pct: 100, desc: '极限测试时计算，用于竞赛级证明与长周期 Agent。' },
  ];

  let selectedTok = 0;
  let selectedLayer = 1; // Layer 2 (Engram!)
  let ctxK = 256;
  let effortIdx = 2;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="qwen4">
    <div class="lp-spec-strip is-6">
      <div><span>总权重 (含表/MTP)</span><strong>~56B</strong></div>
      <div><span>主干 / 激活</span><strong>35B / ~3.8B</strong></div>
      <div><span>Decoder 层数</span><strong>40 (30+10)</strong></div>
      <div><span>词表大小</span><strong>248,320</strong></div>
      <div><span>原生上下文</span><strong>1,048,576</strong></div>
      <div class="is-hi"><span>开源协议</span><strong>Apache 2.0</strong></div>
    </div>
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="选择路由示例 Token">
        ${tokenPresets.map((t, i) => `<button type="button" role="tab" data-tok="${i}" aria-selected="${i === selectedTok}">${esc(t.tok)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" role="group" aria-label="reasoning_effort 思考预算">
          ${efforts.map((ef, i) => `<button type="button" data-ef="${i}" aria-pressed="${i === effortIdx}">${ef.label}</button>`).join('')}
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 445" data-plate-svg role="img" aria-label="Qwen4-35B-A3B 40层混合脊柱与256专家路由及显存缩放图"></svg>`)}
    <div class="inst-console lp-console-row">
      <label class="inst-temp-ctrl lp-grow">
        <span>上下文长度（显存缩放对比）</span>
        <input type="range" min="4" max="1024" step="4" value="${ctxK}" data-q4-ctx aria-label="上下文长度 K tokens" />
        <strong data-q4-ctxval></strong>
      </label>
      <span class="inst-micro-note">点击上方任意 Layer 1–40 刻度检查该层注意力类型</span>
    </div>
    <div class="lp-detail-split" data-q4-info></div>
    <div class="inst-foot">
      <span class="inst-honesty">架构规格（40层 3:1、256E Top-8、~20.5B Engram、1M 上下文）来自 Qwen4 公开资料；专家路由索引与显存 GB 数为教学比例估算。</span>
      <span class="inst-foot-links"><a href="#/read/c-06-4">精读 Qwen4 章节 §6.4 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const ctxSlider = container.querySelector('[data-q4-ctx]');
  const ctxVal = container.querySelector('[data-q4-ctxval]');
  const infoEl = container.querySelector('[data-q4-info]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function draw() {
    const W = 1200, H = 445;
    const tp = tokenPresets[selectedTok];
    const ef = efforts[effortIdx];
    const isSelQsa = selectedLayer % 4 === 3;
    const isSelEng = selectedLayer === 1;

    // Upper 40-layer spine (y=138, x: 54..1146, stride=28)
    const lx0 = 54, lStride = 28;
    const lx = i => lx0 + i * lStride;
    const railY = 140;

    // Sparse QSA long-range retrieval arcs between QSA diamonds (3,7,11,...,39)
    const qsaIdx = [3, 7, 11, 15, 19, 23, 27, 31, 35, 39];
    const qsaArcs = qsaIdx.slice(0, -1).map((a, k) => {
      const b = qsaIdx[k + 1];
      const x1 = lx(a), x2 = lx(b);
      const d = `M ${x1} ${railY - 12} Q ${(x1 + x2) / 2} ${railY - 46}, ${x2} ${railY - 12}`;
      const pulse = k % 3 === 0 ? `data-pulse="warm" data-p-speed="0.45" data-p-r="2.2" data-p-phase="${(k * 0.14).toFixed(2)}"` : '';
      return `<path d="${d}" fill="none" class="inst-qsa-arc" stroke-width="1.2" ${pulse} />`;
    }).join('') + `<path d="M ${lx(3)} ${railY - 14} C ${lx(12)} 66, ${lx(30)} 66, ${lx(39)} ${railY - 14}" fill="none" class="inst-qsa-arc-far" stroke-dasharray="4 4" data-pulse="warm" data-p-speed="0.22" data-p-r="2.5" />`;

    const layerTicks = Array.from({ length: 40 }, (_, i) => {
      const x = lx(i);
      const qsa = i % 4 === 3;
      const eng = i === 1;
      const sel = i === selectedLayer;
      const hit = `<rect x="${x - 13}" y="${railY - 30}" width="26" height="60" fill="transparent" />`;
      const body = qsa
        ? `<polygon points="${x},${railY - 11} ${x + 7.5},${railY} ${x},${railY + 11} ${x - 7.5},${railY}" class="inst-qsa-dia" />
           <text x="${x}" y="${railY + 24}" text-anchor="middle" class="inst-q-lbl">L${i + 1}</text>`
        : `<line x1="${x}" y1="${railY - (eng ? 18 : 13)}" x2="${x}" y2="${railY + (eng ? 18 : 13)}" class="${eng ? 'inst-eng-tick' : 'inst-dlt-tick'}" />
           ${eng ? `<text x="${x}" y="${railY - 22}" text-anchor="middle" class="inst-micro-ok-bold" font-size="8.5">L2</text>` : (i === 0 ? `<text x="${x}" y="${railY + 24}" text-anchor="middle" class="inst-micro-muted" font-size="7.5">L1</text>` : '')}`;
      const reticle = sel
        ? `<rect x="${x - 11}" y="${railY - 20}" width="22" height="40" rx="2.5" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 2" />
           <circle cx="${x}" cy="${railY}" r="3.2" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.5" />`
        : '';
      return `<g class="inst-clickable" data-layer="${i}" role="button" tabindex="0">${hit}${body}${reticle}</g>`;
    }).join('');

    // Lower Left: 256-expert 32x8 matrix + Shared Expert #0 + 8 weighted beams
    const activeMap = new Map(tp.experts.map((idx, k) => [idx, tp.weights[k]]));
    const mx = 266, my = 282, cell = 11, gap = 2.1, mStride = cell + gap; // width=419 -> 685
    const tokDieX = 36, tokDieY = 306, tokDieW = 136, tokDieH = 56;
    const gateX = 172, gateY = tokDieY + tokDieH / 2;

    const sharedD = `M ${gateX} ${gateY - 14} C 208 ${gateY - 14}, 220 266, ${mx} 266`;
    const beams = tp.experts.map((eIdx, k) => {
      const col = eIdx % 32, row = Math.floor(eIdx / 32);
      const tx = mx + col * mStride + cell / 2;
      const ty = my + row * mStride + cell / 2;
      const w = tp.weights[k];
      const d = `M ${gateX} ${gateY} C ${gateX + 46} ${gateY}, ${mx - 22} ${ty.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
      return `<path d="${d}" fill="none" class="inst-moe-beam" stroke-width="${(0.9 + w * 9).toFixed(1)}" opacity="${(0.32 + w * 2.4).toFixed(2)}" data-pulse="ok" data-p-speed="${(0.28 + w * 1.1).toFixed(2)}" data-p-r="${(1.8 + w * 5).toFixed(1)}" data-p-phase="${(k * 0.13).toFixed(2)}" />`;
    }).join('');

    const expCells = Array.from({ length: 256 }, (_, i) => {
      const col = i % 32, row = Math.floor(i / 32);
      const x = mx + col * mStride, y = my + row * mStride;
      const on = activeMap.has(i);
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="1.4" class="${on ? 'inst-exp-on' : 'inst-exp-off'}" />`;
    }).join('');

    // Lower Right: 1M Context Memory Scaling dual curve (x: 766..1150, y: 266..358)
    const cL = 772, cR = 1150, cT = 264, cB = 354, cw = cR - cL, ch = cB - cT;
    const fullAt = k => (k / 128) * 18.0; // 144 GB @ 1024K
    const hybAt = k => 0.65 + (k / 128) * 1.95; // 16.25 GB @ 1024K
    const xK = k => cL + ((k - 4) / (1024 - 4)) * cw;
    const yGb = g => cB - (g / 155) * ch;
    const fullNow = fullAt(ctxK);
    const hybNow = hybAt(ctxK);
    const savePct = Math.round((1 - hybNow / fullNow) * 100);
    const wedge = `${xK(4).toFixed(1)},${yGb(fullAt(4)).toFixed(1)} ${xK(ctxK).toFixed(1)},${yGb(fullNow).toFixed(1)} ${xK(ctxK).toFixed(1)},${yGb(hybNow).toFixed(1)} ${xK(4).toFixed(1)},${yGb(hybAt(4)).toFixed(1)}`;

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L10', 'QWEN4-35B-A3B · 3:1 HYBRID ATTENTION · 256E TOP-8 MOE · 1M CONTEXT', { dividers: [{ x: 706, y1: 222, y2: 416 }], rightTag: `L${selectedLayer + 1}: ${isSelQsa ? 'QSA 稀疏' : 'DeltaNet 线性'}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">40 层 3:1 混合注意力脊柱 <tspan class="inst-col-sub">(30× GatedDeltaNet 定长状态 + 10× QSA 稀疏检索 · 点击任意层)</tspan></text>
      <path d="M ${lx(0)} ${railY} L ${lx(39)} ${railY}" fill="none" class="inst-q4-rail" data-pulse="accent" data-p-count="3" data-p-speed="0.26" data-p-r="2.9" />
      ${qsaArcs}${layerTicks}
      <line x1="${lx(1)}" y1="${railY + 18}" x2="${lx(1)}" y2="177" class="inst-eng-drop" />
      <rect x="${lx(1) - 18}" y="177" width="234" height="24" rx="2.5" class="inst-eng-box" />
      <text x="${lx(1) - 8}" y="192.5" class="inst-micro-ok-bold">L2 Engram ~20.5B N-gram 表 (可卸载 RAM)</text>
      <text x="1156" y="192" text-anchor="end" class="inst-micro-muted">竖线 = DeltaNet O(1) · 菱形 = QSA 检索 · 4 路 HyperConnection 残差</text>
      <line x1="28" y1="214" x2="1172" y2="214" stroke="var(--rule-strong)" stroke-dasharray="2 3" />

      <text x="34" y="238" class="inst-col-no">02</text><text x="54" y="238" class="inst-col-title">256 路由专家 Top-8 + 1 共享 <tspan class="inst-col-sub">(仅激活 3.1% · 教学示意)</tspan></text>
      <rect x="${tokDieX}" y="${tokDieY}" width="${tokDieW}" height="${tokDieH}" rx="3" class="inst-die-outer" />
      <rect x="${tokDieX + 4}" y="${tokDieY + 4}" width="${tokDieW - 8}" height="${tokDieH - 8}" rx="2" class="inst-die-inner" />
      <text x="${tokDieX + tokDieW / 2}" y="${tokDieY + 25}" text-anchor="middle" class="inst-moe-tok" font-size="${tp.tok.length > 10 ? 11.5 : 13}">${esc(tp.tok)}</text>
      <text x="${tokDieX + tokDieW / 2}" y="${tokDieY + 42}" text-anchor="middle" class="inst-micro-muted">${esc(tp.domain)}</text>
      <rect x="${mx}" y="259" width="419" height="14" rx="2" fill="var(--accent-soft)" stroke="var(--accent-border)" stroke-width="0.9" />
      <text x="${mx + 209}" y="269.5" text-anchor="middle" class="inst-micro-accent" font-size="8.5">SHARED EXPERT #0 · 始终激活（通用语法与基础语义）</text>
      <path d="${sharedD}" fill="none" class="inst-shared-rail" stroke-dasharray="4 3" data-pulse="accent" data-p-speed="0.45" data-p-r="2.2" />
      <rect x="${mx - 5}" y="${my - 5}" width="429" height="114" rx="3" class="inst-moe-frame" />
      ${expCells}${beams}
      <text x="${tokDieX}" y="398" class="inst-micro-ok">${esc(tp.engram)}</text>
      <text x="686" y="405" text-anchor="end" class="inst-micro-muted">Top-8: [${tp.experts.join(', ')}]</text>

      <text x="724" y="238" class="inst-col-no">03</text><text x="744" y="238" class="inst-col-title">1M 上下文显存缩放 &amp; 思考预算 <tspan class="inst-col-sub">(估算 GB)</tspan></text>
      <line x1="${cL}" y1="${cB}" x2="${cR}" y2="${cB}" stroke="var(--rule-strong)" />
      ${[0, 50, 100, 150].map(g => `<line x1="${cL}" y1="${yGb(g).toFixed(1)}" x2="${cR}" y2="${yGb(g).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="${cL - 6}" y="${(yGb(g) + 3).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${g}G</text>`).join('')}
      <polygon points="${wedge}" fill="url(#${uid}-hatch-ok)" opacity="0.6" />
      <line x1="${xK(4)}" y1="${yGb(fullAt(4)).toFixed(1)}" x2="${xK(1024)}" y2="${yGb(fullAt(1024)).toFixed(1)}" stroke="var(--accent-warm)" stroke-width="2.1" />
      <line x1="${xK(4)}" y1="${yGb(hybAt(4)).toFixed(1)}" x2="${xK(1024)}" y2="${yGb(hybAt(1024)).toFixed(1)}" stroke="var(--accent-ok)" stroke-width="2.4" />
      <line x1="${xK(ctxK).toFixed(1)}" y1="${cT}" x2="${xK(ctxK).toFixed(1)}" y2="${cB}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="3 3" opacity="0.55" />
      <circle cx="${xK(ctxK).toFixed(1)}" cy="${yGb(fullNow).toFixed(1)}" r="4.2" fill="var(--accent-warm)" />
      <circle cx="${xK(ctxK).toFixed(1)}" cy="${yGb(hybNow).toFixed(1)}" r="4.5" fill="var(--accent-ok)" />
      <text x="${cR}" y="${(yGb(144) - 4).toFixed(1)}" text-anchor="end" class="inst-micro-warm">全量 GQA ~${fullNow.toFixed(1)} GB</text>
      <text x="${cR}" y="${(yGb(16.25) - 6).toFixed(1)}" text-anchor="end" class="inst-micro-ok-bold">3:1 混合 ~${hybNow.toFixed(1)} GB (省 ~${savePct}%)</text>
      <text x="${cL}" y="${cB + 13}" class="inst-micro-muted">4K</text>
      <text x="${xK(ctxK).toFixed(1)}" y="${cB + 13}" text-anchor="middle" class="inst-micro-accent">${ctxK === 1024 ? '1M' : `${ctxK}K`}</text>
      <text x="${cR}" y="${cB + 13}" text-anchor="end" class="inst-micro-muted">1,024K (1M)</text>
      <text x="728" y="388" class="inst-micro-muted">reasoning_effort = <tspan class="inst-micro-accent">${ef.label}</tspan> · ${ef.budget}</text>
      <text x="1152" y="388" text-anchor="end" class="inst-micro-muted">延迟 ${ef.latency}</text>
      <rect x="728" y="395" width="424" height="10" rx="2" fill="var(--surface-subtle)" stroke="var(--rule)" />
      <rect x="728" y="395" width="${(424 * ef.pct / 100).toFixed(1)}" height="10" rx="2" fill="var(--accent)" />
      <text x="34" y="425" class="inst-micro-muted">注：显存为突出 O(N) 与 O(1)+稀疏块 量级差异的教学估算；真实占用随量化（FP8 / KV Q4）与推理引擎变化</text>`;

    ctxVal.textContent = ctxK === 1024 ? '1,024K (1M tokens)' : `${ctxK}K tokens`;
    container.querySelectorAll('[data-tok]').forEach(b => b.setAttribute('aria-selected', String(Number(b.dataset.tok) === selectedTok)));
    container.querySelectorAll('[data-ef]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.ef) === effortIdx)));
    infoEl.innerHTML = `
      <div class="lp-detail-copy">
        <span class="lp-detail-tag">LAYER ${selectedLayer + 1} / 40 · ${isSelQsa ? 'QSA 稀疏检索' : 'GatedDeltaNet 线性'}${isSelEng ? ' + ENGRAM' : ''}</span>
        <h3>${isSelQsa ? 'Qwen Sparse Attention (QSA)' : 'GatedDeltaNet 线性注意力'}</h3>
        <p>${isSelQsa
          ? '每隔 3 层线性层配置 1 层稀疏注意力（共 10 层），通过索引键快速定位历史关键 Token 块，实现百万上下文精确召回。'
          : '通过门控 Delta 规则持续更新固定大小状态矩阵 S（共 30 层），推理显存复杂度 O(1)，不随上下文长度线性膨胀。'
        }${isSelEng ? ' 本层同时挂载 ~20.5B N-gram 查表（Engram），本地量化部署可卸载到主机 RAM / SSD。' : ''}</p>
      </div>
      <div class="lp-detail-copy">
        <span class="lp-detail-tag">ROUTING &amp; EFFORT · ${esc(tp.domain)} · ${ef.label.toUpperCase()}</span>
        <h3><code>${esc(tp.tok)}</code> → Top-8 专家 &amp; 思考预算</h3>
        <p>${esc(tp.note)} 当前 <code>reasoning_effort=${ef.label}</code>（预算 ${ef.budget}，相对延迟 ${ef.latency}）：${esc(ef.desc)}</p>
      </div>`;

    runner.sync();
  }

  const onClick = e => {
    const l = e.target.closest('[data-layer]');
    if (l) { selectedLayer = Number(l.dataset.layer); draw(); return; }
    const tk = e.target.closest('[data-tok]');
    if (tk) { selectedTok = Number(tk.dataset.tok); draw(); return; }
    const ef = e.target.closest('[data-ef]');
    if (ef) { effortIdx = Number(ef.dataset.ef); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  const onInput = () => { ctxK = Number(ctxSlider.value); draw(); };

  container.addEventListener('click', onClick);
  ctxSlider.addEventListener('input', onInput);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
    ctxSlider.removeEventListener('input', onInput);
  };
}

// =========================================================================
// LAB 12 · FIG. L12 — 2026-12 全球开源模型前沿图谱 + Pareto 效率前沿
// =========================================================================
export function mountFrontierLab(container) {
  const uid = nextPlateUid('frt');
  const models = [
    { name: 'Kimi K3.1 Pro', lab: 'Kimi', score: 47, totalB: 2800, activeB: 104, ctx: '1M', price: 1.54, timeMin: 38.6, tier: 'restricted', verified: true, arch: 'Kimi Delta Attention + Attn Residuals · 原生全模态 · 大规模多环境联合 RL' },
    { name: 'Amazon Ergo', lab: 'Amazon', score: 38, totalB: 1100, activeB: 55, ctx: '1M', price: 0.52, timeMin: 7.2, tier: 'restricted', verified: true, arch: '1.1T MoE · 面向企业软件工程与长程工具执行（326 tok/s）' },
    { name: 'Tencent Hy4', lab: 'Tencent', score: 35, totalB: 774, activeB: 50.2, ctx: '1M', price: 0.45, timeMin: 13.6, tier: 'restricted', verified: true, arch: '78层 (256E+1共享) · Gated DSA + IndexCache + iHC + DFly2 MTP' },
    { name: 'DeepSeek V4.1 Flash', lab: 'DeepSeek', score: 32, totalB: 552, activeB: 16, ctx: '1M', price: 0.18, timeMin: 12.6, tier: 'open', verified: true, arch: '超稀疏 2.9% 激活 · MLA + 超连接 + Engram 条件记忆' },
    { name: 'GLM-5.3 (Max)', lab: 'Z AI', score: 32, totalB: 753, activeB: 40, ctx: '1M', price: 0.90, timeMin: 24.0, tier: 'open', verified: true, arch: '复用 GLM-5.2 基座 · 靠长程工程沙箱 RL (slime) 实现跃迁' },
    { name: 'ERNIE 5.5 Flash', lab: 'Baidu', score: 31, totalB: 280, activeB: 14, ctx: '1M', price: 0.19, timeMin: 14.1, tier: 'open', verified: true, arch: '280B / 14B 稀疏 MoE · 163 tok/s 高速推理' },
    { name: 'Inkling 2 Small', lab: 'Thinking Machines', score: 31, totalB: 594, activeB: 17, ctx: '1M', price: 0.18, timeMin: 21.9, tier: 'open', verified: true, arch: '超稀疏 2.9% 激活 · 594B / 17B · 1M 上下文' },
    { name: 'MiMo-V2.6-Pro', lab: 'Xiaomi', score: 30, totalB: 1000, activeB: 42, ctx: '1M', price: 0.18, timeMin: 36.1, tier: 'permissive', verified: true, arch: '1T / 42B 宽松开源 · 强 Agent / SWE 强化学习配方' },
    { name: 'Ling 3.1 Flash', lab: 'InclusionAI', score: 30, totalB: 560, activeB: 25, ctx: '1M', price: 0.19, timeMin: null, tier: 'permissive', verified: true, arch: '560B / 25B 宽松开源 MoE · 1M 上下文' },
    { name: 'MiniMax-M3.1-Flash', lab: 'MiniMax', score: 29, totalB: 428, activeB: 23, ctx: '1M', price: 0.10, timeMin: 17.5, tier: 'permissive', verified: true, arch: '428B / 23B · 高速多模态 · 极致性价比 ($0.10/1M)' },
    { name: 'Qwen3.8-Flash-Next', lab: 'Alibaba', score: 28, totalB: 176, activeB: 6, ctx: '256k', price: 0.0882, timeMin: 26.8, tier: 'permissive', verified: false, arch: '125B MoE (512E) + ~51B N-gram 表 · Muon+AdamW 分组优化' },
    { name: 'GLM-5.3-Flash', lab: 'Z AI', score: 28, totalB: 320, activeB: 18, ctx: '1M', price: 0.10, timeMin: 40.0, tier: 'permissive', verified: false, arch: '320B / 18B 轻量版 · 后训练 RL 缩放' },
    { name: 'MiMo-V2.6-Flash', lab: 'Xiaomi', score: 27, totalB: 309, activeB: 15, ctx: '1M', price: 0.058, timeMin: 61.6, tier: 'permissive', verified: false, arch: '309B / 15B · 超低混合单价 ($0.058/1M)' },
    { name: 'Mistral Large 4', lab: 'Mistral', score: 26, totalB: 1100, activeB: 52, ctx: '1M', price: 0.40, timeMin: 13.3, tier: 'restricted', verified: false, arch: '1.1T / 52B 开放权重（商用受限）· 1M 上下文' },
    { name: 'Muse Spark Open', lab: 'Meta', score: 25, totalB: 816, activeB: 42, ctx: '1M', price: 0.78, timeMin: 5.3, tier: 'permissive', verified: false, arch: '816B / 42B · 209 tok/s · 5.3 min 极快任务完成' },
    { name: 'Qwen4-35B-A3B', lab: 'Alibaba', score: 25, totalB: 35, activeB: 3, ctx: '984k', price: 0.0501, timeMin: 14.9, tier: 'open', verified: false, highlight: true, arch: 'Apache 2.0 · 3:1 GatedDeltaNet+QSA · 256E top-8 · 含 ~20.5B Engram 表可卸载内存（230 tok/s）' },
    { name: 'Tencent Hy4 Flash', lab: 'Tencent', score: 24, totalB: 220, activeB: 12, ctx: '1M', price: 0.0442, timeMin: 4.5, tier: 'permissive', verified: false, arch: '220B / 12B · 最低单价 ($0.0442/1M) · 4.5 min 极速' },
    { name: 'DeepSeek V4 Pro', lab: 'DeepSeek', score: 23, totalB: 1600, activeB: 49, ctx: '1M', price: 0.69, timeMin: 19.3, tier: 'permissive', verified: false, arch: '0813 早期 1.6T / 49B MoE（已被 1017 Flash 反超）' },
    { name: 'Qwen3.8-27B (Dense)', lab: 'Alibaba', score: 20, totalB: 27, activeB: 27, ctx: '256k', price: null, timeMin: null, tier: 'permissive', verified: false, arch: '原笔记 §18.2 实测稠密基线 · 64层 (48 DeltaNet + 16 Full Attn)' },
  ];

  const xModes = {
    activeB: { label: '激活参数 (B)', fmt: v => `${v}B`, log: true, min: 2.2, max: 145, ticks: [3, 6, 15, 25, 50, 100] },
    totalB:  { label: '总参数 (B)', fmt: v => (v >= 1000 ? `${(v / 1000).toFixed(1)}T` : `${v}B`), log: true, min: 20, max: 3500, ticks: [30, 100, 300, 600, 1100, 2800] },
    price:   { label: '混合单价 ($/1M)', fmt: v => `$${v}`, log: true, min: 0.036, max: 2.1, ticks: [0.05, 0.1, 0.2, 0.5, 1.0, 1.5] },
    timeMin: { label: '单任务耗时 (m)', fmt: v => `${v}m`, log: false, min: 0, max: 68, ticks: [5, 15, 30, 45, 60] },
  };
  let xKey = 'activeB';
  let filter = 'all';
  let selected = 'Qwen4-35B-A3B';
  let sortKey = 'score';
  let showPareto = true;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="frontier">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="X 轴指标">
        ${Object.entries(xModes).map(([k, v]) => `<button type="button" role="tab" data-fx="${k}" aria-selected="${k === xKey}">${esc(v.label)}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" role="group" aria-label="许可与规模筛选">
          <button type="button" data-ff="all" aria-pressed="true">全部 19</button>
          <button type="button" data-ff="permissive" aria-pressed="false">开放权重</button>
          <button type="button" data-ff="restricted" aria-pressed="false">商用受限</button>
          <button type="button" data-ff="small" aria-pressed="false">≤16B 激活</button>
        </div>
        <button type="button" class="inst-action-chip" data-pareto aria-pressed="true">Pareto 前沿</button>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 440" data-plate-svg role="img" aria-label="2026-12 全球开源模型前沿散点与 Pareto 效率前沿图"></svg>`)}
    <div class="lp-sub-sheet">
      <div class="lp-sheet-head">
        <span>明细对照表（点击任意行锁定上方准星）</span>
        <div class="inst-seg" role="group" aria-label="排序方式">
          <button type="button" data-fs="score" aria-pressed="true">按智能度</button>
          <button type="button" data-fs="ratio" aria-pressed="false">按稀疏度</button>
          <button type="button" data-fs="activeB" aria-pressed="false">按激活参数</button>
          <button type="button" data-fs="price" aria-pressed="false">按单价</button>
        </div>
      </div>
      <div class="table-scroll"><table class="lp-table" data-f-table></table></div>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">数据快照：Artificial Analysis Intelligence Index v5.0.2（2026-12-06）。气泡面积 ∝ 总参数量；绿色虚线为当前 X 轴下的 Pareto 效率前沿。</span>
      <span class="inst-foot-links"><a href="#/read/c-06-5">精读前沿图谱 §6.5 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const tableEl = container.querySelector('[data-f-table]');
  const paretoBtn = container.querySelector('[data-pareto]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  const matchFilter = m => {
    if (filter === 'permissive') return m.tier !== 'restricted';
    if (filter === 'restricted') return m.tier === 'restricted';
    if (filter === 'small') return m.activeB <= 16;
    return true;
  };

  function draw() {
    const W = 1200, H = 440;
    const xm = xModes[xKey];
    const shown = models.filter(matchFilter);
    const cur = shown.find(m => m.name === selected) || models.find(m => m.name === selected) || shown[0] || models[0];
    selected = cur.name;

    const pL = 82, pR = 816, pT = 82, pB = 368, pw = pR - pL, ph = pB - pT;
    const yMin = 15, yMax = 68;
    const xOf = v => {
      const t = xm.log
        ? (Math.log(clamp(v, xm.min, xm.max)) - Math.log(xm.min)) / (Math.log(xm.max) - Math.log(xm.min))
        : (clamp(v, xm.min, xm.max) - xm.min) / (xm.max - xm.min);
      return pL + t * pw;
    };
    const yOf = s => pT + (1 - (s - yMin) / (yMax - yMin)) * ph;

    const pts = shown.filter(m => m[xKey] !== null).map(m => ({
      m,
      cx: xOf(m[xKey]),
      cy: yOf(m.score),
      r: clamp(6 + Math.sqrt(m.totalB) * 0.24, 6.5, 19),
      isSel: m.name === selected,
    }));

    // Compute Pareto frontier (smaller x is better, larger score is better)
    const sortedByX = [...pts].sort((a, b) => a.m[xKey] - b.m[xKey] || b.m.score - a.m.score);
    const paretoPts = [];
    let bestScore = -Infinity;
    for (const p of sortedByX) {
      if (p.m.score > bestScore) {
        paretoPts.push(p);
        bestScore = p.m.score;
      }
    }
    const paretoSet = new Set(paretoPts.map(p => p.m.name));
    const paretoD = paretoPts.length >= 2
      ? paretoPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`).join(' ')
      : '';

    // Focus reticle lines for selected point (if visible on this X axis)
    const selPt = pts.find(p => p.isSel);
    const reticleLines = selPt
      ? `<line x1="${pL}" y1="${selPt.cy.toFixed(1)}" x2="${pR}" y2="${selPt.cy.toFixed(1)}" stroke="var(--accent-ok)" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.55" />
         <line x1="${selPt.cx.toFixed(1)}" y1="${pT}" x2="${selPt.cx.toFixed(1)}" y2="${pB}" stroke="var(--accent-ok)" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.55" />
         <circle cx="${selPt.cx.toFixed(1)}" cy="${selPt.cy.toFixed(1)}" r="${(selPt.r + 6).toFixed(1)}" fill="none" stroke="var(--accent-ok)" stroke-width="1.4" stroke-dasharray="4 3" />`
      : '';

    // Bubbles
    const circles = pts.map(({ m, cx, cy, r, isSel }) => {
      const fill = m.highlight ? 'var(--accent-ok)' : m.tier === 'restricted' ? 'var(--accent-warm)' : 'var(--accent)';
      const onP = showPareto && paretoSet.has(m.name);
      return `<g class="inst-clickable" data-pick="${esc(m.name)}">
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${isSel ? 0.95 : 0.72}" stroke="${isSel ? 'var(--ink)' : onP ? 'var(--bg)' : 'var(--surface)'}" stroke-width="${isSel ? 2.2 : 1.1}" />
      </g>`;
    }).join('');

    // Greedy collision-free labels avoiding BOTH other labels AND neighboring bubbles
    const placed = [];
    const hitRect = (list, x1, y1, x2, y2) => list.some(b => !(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2));
    const bubbleRects = pts.map(p => ({ name: p.m.name, x1: p.cx - p.r - 3, y1: p.cy - p.r - 3, x2: p.cx + p.r + 3, y2: p.cy + p.r + 3 }));
    const priority = [...pts].sort((a, b) => {
      const scoreOf = p => (p.isSel ? 1000 : 0) + (p.m.highlight ? 500 : 0) + (p.m.score >= 35 ? 300 : 0) + (paretoSet.has(p.m.name) ? 180 : 0) + p.m.score;
      return scoreOf(b) - scoreOf(a);
    });
    const labelsMarkup = priority.map(({ m, cx, cy, r, isSel }) => {
      const important = isSel || m.highlight || m.score >= 35 || paretoSet.has(m.name) || m.name.startsWith('Qwen3.8-27B');
      if (!important) return '';
      const txt = `${m.name} (${m.score})`;
      const tw = txt.length * 6.2 + 8;
      const others = bubbleRects.filter(b => b.name !== m.name);
      const candidates = [
        { x: cx + r + 6, y: cy + 3.5, anchor: 'start',  bx1: cx + r + 4, bx2: cx + r + 4 + tw, by1: cy - 7, by2: cy + 7 },
        { x: cx - r - 6, y: cy + 3.5, anchor: 'end',    bx1: cx - r - 4 - tw, bx2: cx - r - 4, by1: cy - 7, by2: cy + 7 },
        { x: cx, y: cy - r - 7, anchor: 'middle',       bx1: cx - tw / 2, bx2: cx + tw / 2, by1: cy - r - 18, by2: cy - r - 4 },
        { x: cx, y: cy + r + 13, anchor: 'middle',      bx1: cx - tw / 2, bx2: cx + tw / 2, by1: cy + r + 2, by2: cy + r + 16 },
        { x: cx + r + 5, y: cy - r - 4, anchor: 'start', bx1: cx + r + 3, bx2: cx + r + 3 + tw, by1: cy - r - 15, by2: cy - r - 1 },
        { x: cx - r - 5, y: cy - r - 4, anchor: 'end',   bx1: cx - r - 3 - tw, bx2: cx - r - 3, by1: cy - r - 15, by2: cy - r - 1 },
        { x: cx + r + 5, y: cy + r + 12, anchor: 'start', bx1: cx + r + 3, bx2: cx + r + 3 + tw, by1: cy + r + 1, by2: cy + r + 15 },
        { x: cx - r - 5, y: cy + r + 12, anchor: 'end',   bx1: cx - r - 3 - tw, bx2: cx - r - 3, by1: cy + r + 1, by2: cy + r + 15 },
      ];
      let chosen = null;
      for (const c of candidates) {
        if (c.bx1 < pL + 3 || c.bx2 > pR - 3 || c.by1 < pT + 18 || c.by2 > pB - 3) continue;
        if (!hitRect(placed, c.bx1, c.by1, c.bx2, c.by2) && !hitRect(others, c.bx1, c.by1, c.bx2, c.by2)) { chosen = c; break; }
      }
      if (!chosen && isSel) {
        for (const c of candidates) {
          if (c.bx1 < pL + 3 || c.bx2 > pR - 3 || c.by1 < pT + 18 || c.by2 > pB - 3) continue;
          if (!hitRect(placed, c.bx1, c.by1, c.bx2, c.by2)) { chosen = c; break; }
        }
        if (!chosen) chosen = candidates[2];
      }
      if (!chosen) return '';
      placed.push({ x1: chosen.bx1 - 2, y1: chosen.by1 - 2, x2: chosen.bx2 + 2, y2: chosen.by2 + 2 });
      return `<text x="${chosen.x.toFixed(1)}" y="${chosen.y.toFixed(1)}" text-anchor="${chosen.anchor}" class="svg-lbl-halo ${isSel ? 'inst-micro-ok-bold' : 'inst-micro-muted'}" font-size="${isSel ? 9.5 : 8.6}">${esc(txt)}</text>`;
    }).join('');

    // Right Specimen Inspector inside SVG (x: 862..1168)
    const ratio = (cur.activeB / cur.totalB * 100);
    const ratioStr = ratio.toFixed(1);
    const totStr = cur.totalB >= 1000 ? `${(cur.totalB / 1000).toFixed(1)}T` : `${cur.totalB}B`;
    const tierTxt = cur.tier === 'restricted' ? '商用受限' : cur.highlight ? 'APACHE 2.0' : '开放权重';
    const archLines = wrapSvgText(cur.arch, 35, 3);
    const onFrontier = paretoSet.has(cur.name);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L12', 'OPEN-WEIGHT FRONTIER ATLAS · AA INTELLIGENCE INDEX v5.0.2', { dividers: [842], divTop: 68, divBot: 404, rightTag: `显示 ${shown.length}/19 · 2026-12-06` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">智能度 vs ${esc(xm.label)} <tspan class="inst-col-sub">(气泡面积 ∝ 总参数量 · 点击锁定)</tspan></text>
      <text x="862" y="54" class="inst-col-no">02</text><text x="882" y="54" class="inst-col-title">选中模型标本卡 <tspan class="inst-col-sub">${onFrontier ? '★ PARETO 前沿' : 'SPECIMEN'}</tspan></text>
      <rect x="${pL}" y="${pT}" width="${pw}" height="${Math.max(0, yOf(62) - pT).toFixed(1)}" fill="url(#${uid}-hatch)" opacity="0.45" />
      ${[20, 30, 40, 50, 60].map(y => `<line x1="${pL}" y1="${yOf(y).toFixed(1)}" x2="${pR}" y2="${yOf(y).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="${pL - 8}" y="${(yOf(y) + 3.5).toFixed(1)}" text-anchor="end" class="inst-micro-muted">${y}</text>`).join('')}
      ${xm.ticks.map(t => `<line x1="${xOf(t).toFixed(1)}" y1="${pT}" x2="${xOf(t).toFixed(1)}" y2="${pB}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="${xOf(t).toFixed(1)}" y="${pB + 16}" text-anchor="middle" class="inst-micro-muted">${xm.fmt(t)}</text>`).join('')}
      <line x1="${pL}" y1="${pB}" x2="${pR}" y2="${pB}" stroke="var(--rule-strong)" />
      <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${pB}" stroke="var(--rule-strong)" />
      <line x1="${pL}" y1="${yOf(65).toFixed(1)}" x2="${pR}" y2="${yOf(65).toFixed(1)}" stroke="var(--accent-warm)" stroke-width="1.2" stroke-dasharray="5 3" />
      <text x="${pR - 4}" y="${(yOf(65) - 5).toFixed(1)}" text-anchor="end" class="inst-micro-warm">闭源参照：Claude Fable 5.2 = 65 · GPT-6.2 / Gemini 4 = 62</text>
      <text x="${pL}" y="${pT - 6}" class="inst-micro-muted">↑ 智能指数 (v5.0.2)</text>
      ${showPareto && paretoD ? `<path d="${paretoD}" fill="none" stroke="var(--accent-ok)" stroke-width="2" stroke-dasharray="6 4" opacity="0.82" data-pulse="ok" data-p-speed="0.18" data-p-r="2.8" />` : ''}
      ${reticleLines}${circles}${labelsMarkup}
      <circle cx="88" cy="404" r="4.5" fill="var(--accent)" /><text x="98" y="407" class="inst-micro-muted">开放权重</text>
      <circle cx="170" cy="404" r="4.5" fill="var(--accent-warm)" /><text x="180" y="407" class="inst-micro-muted">商用受限</text>
      <circle cx="252" cy="404" r="4.5" fill="var(--accent-ok)" /><text x="262" y="407" class="inst-micro-muted">Qwen4-35B-A3B 本地标杆</text>
      ${showPareto ? `<line x1="406" y1="404" x2="430" y2="404" stroke="var(--accent-ok)" stroke-width="2" stroke-dasharray="4 3" /><text x="436" y="407" class="inst-micro-ok">Pareto 前沿 (${paretoPts.length})</text>` : ''}

      <rect x="862" y="80" width="302" height="324" rx="3" class="inst-die-outer" />
      <rect x="866" y="84" width="294" height="316" rx="2" class="inst-die-inner" />
      <text x="880" y="106" class="inst-micro-muted">${esc(cur.lab.toUpperCase())}</text>
      <rect x="1080" y="94" width="68" height="17" rx="2" fill="${cur.tier === 'restricted' ? 'var(--accent-warm-soft)' : 'var(--accent-ok-soft)'}" stroke="${cur.tier === 'restricted' ? 'var(--accent-warm-border)' : 'var(--accent-ok-border)'}" stroke-width="0.8" />
      <text x="1114" y="106" text-anchor="middle" class="${cur.tier === 'restricted' ? 'inst-micro-warm' : 'inst-micro-ok'}" font-size="8">${tierTxt}</text>
      <text x="880" y="136" class="inst-tok-glyph" font-size="${cur.name.length > 16 ? 16 : 19}">${esc(cur.name)}</text>
      <line x1="880" y1="146" x2="1146" y2="146" stroke="var(--rule)" />
      <text x="880" y="185" font-family="var(--serif)" font-size="36" font-weight="700" fill="${cur.highlight ? 'var(--accent-ok)' : 'var(--ink)'}">${cur.score}</text>
      <text x="928" y="176" class="inst-micro-muted">/ 65 闭源最高</text>
      <text x="928" y="190" class="inst-micro-warm">距闭源差 ${65 - cur.score} 分</text>
      <rect x="880" y="198" width="266" height="6" rx="1.5" fill="var(--surface-subtle)" />
      <rect x="880" y="198" width="${(266 * cur.score / 65).toFixed(1)}" height="6" rx="1.5" fill="${cur.highlight ? 'var(--accent-ok)' : 'var(--accent)'}" />

      <rect x="880" y="216" width="128" height="40" rx="2" fill="var(--surface-subtle)" />
      <text x="890" y="231" class="inst-micro-muted" font-size="8">总参数量</text>
      <text x="890" y="247" class="inst-col-title" font-size="13">${totStr}</text>
      <rect x="1018" y="216" width="128" height="40" rx="2" fill="var(--surface-subtle)" />
      <text x="1028" y="231" class="inst-micro-muted" font-size="8">激活参数</text>
      <text x="1028" y="247" class="inst-micro-ok-bold" font-size="13">${cur.activeB}B (${ratioStr}%)</text>
      <rect x="880" y="262" width="128" height="40" rx="2" fill="var(--surface-subtle)" />
      <text x="890" y="277" class="inst-micro-muted" font-size="8">上下文 / 耗时</text>
      <text x="890" y="293" class="inst-col-title" font-size="12">${cur.ctx} · ${cur.timeMin !== null ? `${cur.timeMin}m` : '—'}</text>
      <rect x="1018" y="262" width="128" height="40" rx="2" fill="var(--surface-subtle)" />
      <text x="1028" y="277" class="inst-micro-muted" font-size="8">混合单价</text>
      <text x="1028" y="293" class="inst-micro-accent" font-size="12">${cur.price !== null ? `$${cur.price}/1M` : '—'}</text>

      <text x="880" y="320" class="inst-micro-muted" font-size="8.5">参数稀疏度：激活 ${ratioStr}%</text>
      <text x="1146" y="320" text-anchor="end" class="inst-micro-muted" font-size="8.5">休眠 ${(100 - ratio).toFixed(1)}%</text>
      <rect x="880" y="326" width="266" height="8" rx="1.5" fill="url(#${uid}-hatch)" stroke="var(--rule)" />
      <rect x="880" y="326" width="${clamp(266 * ratio / 100, 5, 266).toFixed(1)}" height="8" rx="1.5" fill="var(--accent-ok)" />
      <text x="880" y="352" class="inst-micro-muted" font-size="9">${archLines.map((ln, i) => `<tspan x="880" dy="${i === 0 ? 0 : 13}">${esc(ln)}</tspan>`).join('')}</text>
      <text x="880" y="392" class="${cur.verified ? 'inst-micro-ok' : 'inst-micro-muted'}" font-size="8.5">${cur.verified ? '✓ Top 10 截图逐行核验' : '• Artificial Analysis 同日列表'}${cur[xKey] === null ? ' · 当前轴缺项' : ''}</text>`;

    const sorted = [...shown].sort((a, b) => {
      if (sortKey === 'score') return b.score - a.score || a.activeB - b.activeB;
      if (sortKey === 'ratio') return (a.activeB / a.totalB) - (b.activeB / b.totalB);
      if (sortKey === 'activeB') return a.activeB - b.activeB;
      return (a.price ?? 99) - (b.price ?? 99);
    });
    tableEl.innerHTML = `<thead><tr><th>模型</th><th>机构</th><th>指数</th><th>总参 / 激活</th><th>激活比</th><th>上下文</th><th>$/1M</th><th>耗时</th></tr></thead>
      <tbody>${sorted.map(m => `<tr class="${m.name === selected ? 'is-sel' : ''}" data-pick="${esc(m.name)}">
        <td><strong>${esc(m.name)}</strong>${paretoSet.has(m.name) ? ' <small class="lp-tag is-ok">前沿</small>' : ''}${m.tier === 'restricted' ? ' <small class="lp-tag is-warm">受限</small>' : m.highlight ? ' <small class="lp-tag is-ok">Apache 2.0</small>' : ''}</td>
        <td>${esc(m.lab)}</td>
        <td><code>${m.score}</code></td>
        <td><code>${m.totalB >= 1000 ? `${(m.totalB / 1000).toFixed(1)}T` : `${m.totalB}B`} / ${m.activeB}B</code></td>
        <td><code>${(m.activeB / m.totalB * 100).toFixed(1)}%</code></td>
        <td>${m.ctx}</td>
        <td><code>${m.price !== null ? `$${m.price}` : '—'}</code></td>
        <td>${m.timeMin !== null ? `${m.timeMin}m` : '—'}</td>
      </tr>`).join('')}</tbody>`;

    container.querySelectorAll('[data-fx]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.fx === xKey)));
    container.querySelectorAll('[data-ff]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ff === filter)));
    container.querySelectorAll('[data-fs]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fs === sortKey)));
    paretoBtn.setAttribute('aria-pressed', String(showPareto));
    runner.sync();
  }

  const onClick = e => {
    const fx = e.target.closest('[data-fx]');
    if (fx) { xKey = fx.dataset.fx; draw(); return; }
    const ff = e.target.closest('[data-ff]');
    if (ff) { filter = ff.dataset.ff; draw(); return; }
    const fs = e.target.closest('[data-fs]');
    if (fs) { sortKey = fs.dataset.fs; draw(); return; }
    if (e.target.closest('[data-pareto]')) { showPareto = !showPareto; draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick) { selected = pick.dataset.pick; draw(); }
  };

  container.addEventListener('click', onClick);
  draw();

  return () => {
    runner.destroy();
    container.removeEventListener('click', onClick);
  };
}
