// V6 新增交互实验室：08 DPO 偏好拉推 · 09 PPO/GRPO/CISPO/GSPO 对照 · 10 Qwen4 混合架构与 256 专家路由
// 全部在浏览器本地计算，严格遵守 Nginx CSP（零内联事件），并显式区分真实架构参数与教学示意值。

const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sigmoid = x => 1 / (1 + Math.exp(-clamp(x, -40, 40)));
const logsigmoid = x => (x >= 0 ? -Math.log1p(Math.exp(-x)) : x - Math.log1p(Math.exp(x)));

// ---------- 08 · DPO 偏好拉推工作台 ----------
export function mountDpoLab(container) {
  const presets = [
    { name: '刚起步 (π = π_ref)', beta: 0.15, dw: 0.0, dl: 0.0, note: '初始时刻 π_θ == π_ref，margin = 0，loss 精确等于 ln(2) ≈ 0.6931。' },
    { name: '模型答反了 (纠偏)', beta: 0.15, dw: -4.0, dl: 6.0, note: '坏回答概率反而更高（margin = -1.50），梯度权重 σ(-margin) 飙升至 0.82，DPO 猛烈纠偏。' },
    { name: '健康对齐态', beta: 0.15, dw: 5.5, dl: -6.5, note: '好回答被拉升、坏回答被压低，margin = +1.80，loss 降至 0.1528，权重自动收敛到 0.14。' },
    { name: '双降退化警告', beta: 0.15, dw: -6.0, dl: -18.0, note: '学习率过高时的典型陷阱：margin 虽达 +1.80，但 chosen 概率也在暴跌（r_w < 0）！' },
  ];
  let beta = 0.15, dw = 2.0, dl = -3.0, pairedMask = true;

  container.innerHTML = `<div class="lab-panel v6-lab">
    <div class="v6-lab-bar">
      <div class="v6-presets" role="group" aria-label="DPO 状态预设">
        ${presets.map((p, i) => `<button type="button" class="v6-pill ${i === 2 ? '' : ''}" data-dpo-preset="${i}">${p.name}</button>`).join('')}
      </div>
      <a class="v6-src-link" href="#/source/trainer/train_dpo.py?line=34">train_dpo.py:34 源码 ↗</a>
    </div>

    <div class="v6-dpo-grid">
      <div class="v6-card v6-svg-card">
        <div class="v6-card-head"><span>DPO 损失曲线 · L = −log σ(margin)</span><small class="v6-tag-demo">教学示意参数</small></div>
        <svg class="v6-svg" viewBox="0 0 520 240" data-dpo-svg role="img" aria-label="DPO 损失与梯度权重曲线"></svg>
        <div class="v6-tug" data-dpo-tug></div>
      </div>

      <div class="v6-card v6-dpo-controls">
        <div class="v6-metric-row" data-dpo-metrics></div>
        <div class="v6-sliders">
          <label><span>温度约束 <code>β</code> <small>(源码默认 0.15)</small></span><strong data-val-beta></strong><input type="range" min="0.05" max="0.50" step="0.01" value="${beta}" data-s-beta /></label>
          <label><span>好回答偏移 <code>Δlog π(y_w|x)</code></span><strong data-val-dw></strong><input type="range" min="-15" max="15" step="0.5" value="${dw}" data-s-dw /></label>
          <label><span>坏回答偏移 <code>Δlog π(y_l|x)</code></span><strong data-val-dl></strong><input type="range" min="-20" max="15" step="0.5" value="${dl}" data-s-dl /></label>
        </div>
        <div class="v6-pair-box">
          <div class="v6-pair-head">
            <span>PR #829 · 空 <code>&lt;think&gt;</code> 成对掩码开关</span>
            <button type="button" class="v6-toggle" data-dpo-pair aria-pressed="true">已修复：成对共享</button>
          </div>
          <div class="v6-pair-cols" data-dpo-pair-view></div>
        </div>
        <p class="v6-callout" data-dpo-note></p>
      </div>
    </div>
  </div>`;

  const sBeta = container.querySelector('[data-s-beta]');
  const sDw = container.querySelector('[data-s-dw]');
  const sDl = container.querySelector('[data-s-dl]');
  const svg = container.querySelector('[data-dpo-svg]');
  const metrics = container.querySelector('[data-dpo-metrics]');
  const tug = container.querySelector('[data-dpo-tug]');
  const noteEl = container.querySelector('[data-dpo-note]');
  const pairBtn = container.querySelector('[data-dpo-pair]');
  const pairView = container.querySelector('[data-dpo-pair-view]');

  function draw() {
    const rw = beta * dw;
    const rl = beta * dl;
    const margin = rw - rl;
    const loss = -logsigmoid(margin);
    const gradW = sigmoid(-margin);
    const winProb = sigmoid(margin);
    const collapseWarn = dw < -2.0 && margin > 0.5;

    container.querySelector('[data-val-beta]').textContent = beta.toFixed(2);
    container.querySelector('[data-val-dw]').textContent = `${dw >= 0 ? '+' : ''}${dw.toFixed(1)}`;
    container.querySelector('[data-val-dl]').textContent = `${dl >= 0 ? '+' : ''}${dl.toFixed(1)}`;

    metrics.innerHTML = `
      <div class="v6-stat"><b>${loss.toFixed(4)}</b><span>DPO Loss</span></div>
      <div class="v6-stat ${margin >= 0 ? 'ok' : 'warn'}"><b>${margin >= 0 ? '+' : ''}${margin.toFixed(3)}</b><span>Margin (r_w − r_l)</span></div>
      <div class="v6-stat"><b>${gradW.toFixed(3)}</b><span>梯度权重 σ(−m)</span></div>
      <div class="v6-stat ${winProb >= 0.5 ? 'ok' : 'warn'}"><b>${(winProb * 100).toFixed(1)}%</b><span>隐式胜率 σ(m)</span></div>
    `;

    // SVG plot: x in [-4, 4], y1 = loss in [0, 4.2], y2 = gradW in [0, 1]
    const padL = 44, padR = 20, padT = 20, padB = 34, W = 520, H = 240;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xOf = m => padL + ((clamp(m, -4, 4) + 4) / 8) * plotW;
    const yOf = l => padT + (1 - clamp(l, 0, 4.2) / 4.2) * plotH;
    const yGrad = g => padT + (1 - g) * plotH;

    const lossPts = [], gradPts = [];
    for (let i = 0; i <= 80; i += 1) {
      const m = -4 + (i / 80) * 8;
      lossPts.push(`${xOf(m).toFixed(1)},${yOf(-logsigmoid(m)).toFixed(1)}`);
      gradPts.push(`${xOf(m).toFixed(1)},${yGrad(sigmoid(-m)).toFixed(1)}`);
    }
    const cx = xOf(margin), cy = yOf(loss), gy = yGrad(gradW);
    svg.innerHTML = `
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" class="svg-axis" />
      <line x1="${xOf(0)}" y1="${padT}" x2="${xOf(0)}" y2="${padT + plotH}" class="svg-grid-dash" />
      <line x1="${padL}" y1="${yOf(Math.log(2))}" x2="${W - padR}" y2="${yOf(Math.log(2))}" class="svg-grid-soft" />
      <text x="${padL - 6}" y="${yOf(Math.log(2)) + 4}" text-anchor="end" class="svg-lbl">0.69</text>
      <text x="${padL - 6}" y="${yOf(0) + 4}" text-anchor="end" class="svg-lbl">0</text>
      <text x="${padL - 6}" y="${yOf(4) + 4}" text-anchor="end" class="svg-lbl">4.0</text>
      <text x="${xOf(-4)}" y="${H - 10}" text-anchor="start" class="svg-lbl">margin -4</text>
      <text x="${xOf(0)}" y="${H - 10}" text-anchor="middle" class="svg-lbl">0 (π=π_ref)</text>
      <text x="${xOf(4)}" y="${H - 10}" text-anchor="end" class="svg-lbl">+4</text>
      <polyline points="${gradPts.join(' ')}" fill="none" class="svg-curve-alt" />
      <polyline points="${lossPts.join(' ')}" fill="none" class="svg-curve-main" />
      <line x1="${cx}" y1="${padT}" x2="${cx}" y2="${padT + plotH}" class="svg-cursor" />
      <circle cx="${cx}" cy="${gy}" r="4.5" class="svg-dot-alt" />
      <circle cx="${cx}" cy="${cy}" r="6.5" class="svg-dot-main" />
      <g transform="translate(${W - padR - 235}, ${padT + 4})">
        <line x1="0" y1="5" x2="18" y2="5" class="svg-curve-main" /><text x="23" y="9" class="svg-lbl">Loss −log σ(m)</text>
        <line x1="122" y1="5" x2="140" y2="5" class="svg-curve-alt" /><text x="145" y="9" class="svg-lbl">梯度权重 σ(−m)</text>
      </g>
    `;

    const pullPct = clamp((winProb * 100), 6, 94);
    tug.innerHTML = `
      <div class="v6-tug-row">
        <span class="good">↑ 拉升 chosen · r_w = ${rw >= 0 ? '+' : ''}${rw.toFixed(2)}</span>
        <span class="bad">↓ 压低 rejected · r_l = ${rl >= 0 ? '+' : ''}${rl.toFixed(2)}</span>
      </div>
      <div class="v6-tug-bar"><i style="width:${pullPct.toFixed(1)}%"></i></div>
      <div class="v6-tug-sub">梯度推力系数 β·σ(−m) = <code>${(beta * gradW).toFixed(4)}</code>（${collapseWarn ? '⚠ 警告：chosen 与 rejected 同步下降！' : margin < 0 ? '模型判断反了，正施加高权重纠偏' : margin === 0 ? '初始平衡点 L = ln(2) ≈ 0.6931' : '偏好已拉开，梯度温和衰减'}）</div>
    `;

    pairBtn.setAttribute('aria-pressed', String(pairedMask));
    pairBtn.textContent = pairedMask ? '已修复：成对共享' : '旧 Bug：独立随机';
    pairView.innerHTML = pairedMask
      ? `<div class="good"><small>chosen</small><code>请先规律起床时间，睡前 1 小时远离手机…</code></div><div class="bad"><small>rejected</small><code>多喝热水早点睡就好了。</code></div>`
      : `<div class="good"><small>chosen (已去标签)</small><code>请先规律起床时间…</code></div><div class="bad"><small>rejected (残留空标签!)</small><code>&lt;think&gt;&lt;/think&gt;多喝热水…</code></div>`;

    noteEl.className = `v6-callout ${collapseWarn ? 'is-warn' : ''}`;
    noteEl.innerHTML = collapseWarn
      ? `<strong>双降退化警告：</strong>虽然 <code>margin = +${margin.toFixed(2)}</code> 看似很大，但 <code>r_w = ${rw.toFixed(2)} &lt; 0</code> 说明好回答概率也在往下掉！这就是 <code>trainer/train_dpo.py:128</code> 建议 <code>lr ≤ 5e-8</code> 的原因。`
      : pairedMask
        ? `当前 <code>pi_logratios − ref_logratios = ${(dw - dl).toFixed(1)}</code>，乘以 <code>β=${beta.toFixed(2)}</code> 得到隐式奖励差 <code>${margin >= 0 ? '+' : ''}${margin.toFixed(3)}</code>。归一化常数 <code>log Z(x)</code> 在相减时精确抵消。`
        : `<strong>格式偏差风险（#829 修复前）：</strong>两条样本独立决定是否移除空 <code>&lt;think&gt;</code>，模型会偷懒学会「看见空标签就压低概率」，而非学习真正的内容质量！`;
  }

  const onInput = () => { beta = Number(sBeta.value); dw = Number(sDw.value); dl = Number(sDl.value); draw(); };
  const onClick = e => {
    const p = e.target.closest('[data-dpo-preset]');
    if (p) {
      const item = presets[Number(p.dataset.dpoPreset)];
      beta = item.beta; dw = item.dw; dl = item.dl;
      sBeta.value = beta; sDw.value = dw; sDl.value = dl;
      draw();
      return;
    }
    if (e.target.closest('[data-dpo-pair]')) { pairedMask = !pairedMask; draw(); }
  };
  sBeta.addEventListener('input', onInput);
  sDw.addEventListener('input', onInput);
  sDl.addEventListener('input', onInput);
  container.addEventListener('click', onClick);
  draw();
  return () => {
    sBeta.removeEventListener('input', onInput);
    sDw.removeEventListener('input', onInput);
    sDl.removeEventListener('input', onInput);
    container.removeEventListener('click', onClick);
  };
}

// ---------- 09 · PPO · GRPO · CISPO · GSPO 算法对照实验室 ----------
export function mountRlAlgoLab(container) {
  let rewards = [2.4, 1.7, 0.6, 0.3, -0.4, -1.1];
  let seqLen = 256;
  let moeNoise = 0.22;
  let algo = 'all';

  // 确定性伪随机序列，拖动参数时曲线平滑连续不闪烁
  const baseNoise = Array.from({ length: 64 }, (_, i) => {
    const raw = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const u = (raw - Math.floor(raw)) * 2 - 1;
    // 刻意在少数关键「反思 Token」上放入 MoE 路由尖峰
    const spike = (i === 14 || i === 33 || i === 49) ? (i === 33 ? -2.9 : 3.2) : 1.0;
    return u * spike;
  });

  container.innerHTML = `<div class="lab-panel v6-lab">
    <div class="v6-vram-strip" aria-label="四种后训练算法显存模型数量对比">
      <div><strong>PPO</strong><span>4 模型</span><small>Actor + Critic + Ref + RM</small></div>
      <div><strong>GRPO</strong><span>3 模型</span><small>Policy + Ref + RM (无 Critic)</small></div>
      <div class="is-hi"><strong>CISPO</strong><span>MiniMind 默认</span><small>截断并 detach 权重 · 保反思梯度</small></div>
      <div class="is-hi2"><strong>GSPO</strong><span>Qwen 自研</span><small>序列级几何平均 · ε≈4e-4</small></div>
    </div>

    <div class="v6-rl-grid">
      <div class="v6-card">
        <div class="v6-card-head">
          <span>① 组内相对优势 Aᵢ = (rᵢ − μ) / (σ + 1e-4)</span>
          <div class="v6-mini-btns">
            <button type="button" class="v6-pill-sm" data-rl-preset="spread">分化明显</button>
            <button type="button" class="v6-pill-sm" data-rl-preset="tie">全对无梯度</button>
            <button type="button" class="v6-pill-sm" data-rl-preset="one">唯独1条对</button>
          </div>
        </div>
        <div class="v6-group-summary" data-rl-gsum></div>
        <div class="v6-rollouts" data-rl-rollouts></div>
        <div class="v6-card-foot"><a class="v6-src-link" href="#/source/trainer/train_grpo.py?line=115">train_grpo.py:115 源码 ↗</a><small class="v6-tag-demo">拖动每条回答得分 rᵢ</small></div>
      </div>

      <div class="v6-card">
        <div class="v6-card-head">
          <span>② 比率稳定性：Token 级 vs GSPO 序列级</span>
          <div class="v6-mini-btns">
            <button type="button" class="v6-pill-sm is-on" data-rl-algo="all">全部对比</button>
            <button type="button" class="v6-pill-sm" data-rl-algo="grpo">GRPO</button>
            <button type="button" class="v6-pill-sm" data-rl-algo="cispo">CISPO</button>
            <button type="button" class="v6-pill-sm" data-rl-algo="gspo">GSPO</button>
          </div>
        </div>
        <svg class="v6-svg" viewBox="0 0 540 252" data-rl-svg role="img" aria-label="GRPO Token 级与 GSPO 序列级重要性比率对比"></svg>
        <div class="v6-sliders v6-sliders-2">
          <label><span>回答长度 <code>|y|</code> (tokens)</span><strong data-val-len></strong><input type="range" min="32" max="2048" step="32" value="${seqLen}" data-s-len /></label>
          <label><span>MoE 路由 / Off-policy 抖动</span><strong data-val-noise></strong><input type="range" min="0.02" max="0.55" step="0.01" value="${moeNoise}" data-s-noise /></label>
        </div>
        <div class="v6-ratio-stats" data-rl-rstats></div>
        <p class="v6-callout" data-rl-note></p>
      </div>
    </div>
  </div>`;

  const rollWrap = container.querySelector('[data-rl-rollouts]');
  const gsum = container.querySelector('[data-rl-gsum]');
  const svg = container.querySelector('[data-rl-svg]');
  const rstats = container.querySelector('[data-rl-rstats]');
  const noteEl = container.querySelector('[data-rl-note]');
  const sLen = container.querySelector('[data-s-len]');
  const sNoise = container.querySelector('[data-s-noise]');

  const labels = ['G1 · 推理+工具全对', 'G2 · 答案正确略啰嗦', 'G3 · 格式对算错尾数', 'G4 · 未闭合 think', 'G5 · 复读扣分', 'G6 · 工具参数错误'];

  function renderRollouts() {
    const mu = rewards.reduce((a, b) => a + b, 0) / rewards.length;
    const vari = rewards.reduce((a, b) => a + (b - mu) ** 2, 0) / rewards.length;
    const std = Math.sqrt(vari);
    const advs = rewards.map(r => (r - mu) / (std + 1e-4));
    gsum.innerHTML = `<span>均值 μ = <code>${mu.toFixed(2)}</code></span><span>标准差 σ = <code>${std.toFixed(2)}</code></span><span class="${std < 0.01 ? 'warn' : 'ok'}">${std < 0.01 ? '⚠ σ=0：全组无梯度' : '✓ 有效相对信号'}</span>`;
    rollWrap.innerHTML = rewards.map((r, i) => {
      const a = advs[i];
      const w = Math.min(Math.abs(a) / 2.2 * 50, 50);
      const pos = a >= 0;
      return `<div class="v6-roll-row">
        <div class="v6-roll-top"><span>${labels[i]}</span><code>r=${r.toFixed(1)} · A=${a >= 0 ? '+' : ''}${a.toFixed(2)}</code></div>
        <div class="v6-roll-body">
          <input type="range" min="-3" max="3" step="0.1" value="${r}" data-r-idx="${i}" aria-label="${labels[i]} 得分" />
          <div class="v6-adv-track"><i class="${pos ? 'pos' : 'neg'}" style="left:${pos ? 50 : 50 - w}%;width:${w.toFixed(1)}%"></i><b></b></div>
        </div>
      </div>`;
    }).join('');
  }

  function renderRatios() {
    container.querySelector('[data-val-len]').textContent = `${seqLen} tok`;
    container.querySelector('[data-val-noise]').textContent = moeNoise.toFixed(2);
    const scaleLen = 1 + Math.log2(seqLen / 32) * 0.14;
    const logRatios = baseNoise.map(n => n * moeNoise * scaleLen * 0.45);
    const tokRatios = logRatios.map(lr => Math.exp(clamp(lr, -2.5, 2.5)));
    // Raw un-normalized sequence product would explode: exp(sum(log_r))
    const rawSum = logRatios.reduce((a, b) => a + b, 0) * (seqLen / logRatios.length);
    // GSPO length-normalized sequence geometric mean
    const meanLog = logRatios.reduce((a, b) => a + b, 0) / logRatios.length;
    const gspoRatio = Math.exp(meanLog / Math.sqrt(seqLen / 64));

    const grpoClipped = tokRatios.filter(r => r < 0.8 || r > 1.2).length;
    const maxTok = Math.max(...tokRatios);
    const minTok = Math.min(...tokRatios);

    const W = 540, H = 252, padL = 44, padR = 16, padT = 32, padB = 30;
    const pw = W - padL - padR, ph = H - padT - padB;
    const yMax = Math.max(2.2, Math.min(6.0, maxTok + 0.35));
    const xOf = i => padL + (i / (tokRatios.length - 1)) * pw;
    const yOf = v => padT + (1 - clamp(v, 0, yMax) / yMax) * ph;

    const showGrpo = algo === 'all' || algo === 'grpo';
    const showCispo = algo === 'all' || algo === 'cispo';
    const showGspo = algo === 'all' || algo === 'gspo';

    const rawPts = tokRatios.map((r, i) => `${xOf(i).toFixed(1)},${yOf(r).toFixed(1)}`).join(' ');
    const grpoBandTop = yOf(1.2), grpoBandBot = yOf(0.8);
    const cispoCap = yOf(Math.min(5.0, yMax));
    const gspoY = yOf(gspoRatio);

    const spikeDots = [14, 33, 49].map(idx => {
      const r = tokRatios[idx];
      const killed = r < 0.8 || r > 1.2;
      return `<circle cx="${xOf(idx).toFixed(1)}" cy="${yOf(r).toFixed(1)}" r="4.5" class="${killed ? 'svg-dot-warn' : 'svg-dot-main'}" />`;
    }).join('');

    svg.innerHTML = `
      ${showGrpo ? `<rect x="${padL}" y="${grpoBandTop}" width="${pw}" height="${Math.max(1, grpoBandBot - grpoBandTop)}" class="svg-band" />` : ''}
      <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" class="svg-axis" />
      <line x1="${padL}" y1="${yOf(1)}" x2="${W - padR}" y2="${yOf(1)}" class="svg-grid-dash" />
      <text x="${padL - 6}" y="${yOf(1) + 4}" text-anchor="end" class="svg-lbl">1.0</text>
      <text x="${padL - 6}" y="${yOf(yMax) + 4}" text-anchor="end" class="svg-lbl">${yMax.toFixed(1)}</text>
      <text x="${padL - 6}" y="${yOf(0) + 4}" text-anchor="end" class="svg-lbl">0</text>
      <text x="${padL}" y="${H - 9}" class="svg-lbl">Token 1</text>
      <text x="${W / 2}" y="${H - 9}" text-anchor="middle" class="svg-lbl">红点 = 低概率「反思」/ 路由跳变 Token</text>
      <text x="${W - padR}" y="${H - 9}" text-anchor="end" class="svg-lbl">Token ${seqLen}</text>
      ${showCispo && yMax >= 2.5 ? `<line x1="${padL}" y1="${cispoCap}" x2="${W - padR}" y2="${cispoCap}" class="svg-cispo-cap" /><text x="${W - padR - 4}" y="${cispoCap - 5}" text-anchor="end" class="svg-lbl-alt">CISPO 权重上界 ε_high=5.0 (保留梯度)</text>` : ''}
      ${(showGrpo || showCispo) ? `<polyline points="${rawPts}" fill="none" class="svg-curve-tok" />${spikeDots}` : ''}
      ${showGspo ? `<line x1="${padL}" y1="${gspoY}" x2="${W - padR}" y2="${gspoY}" class="svg-curve-gspo" /><text x="${padL}" y="17" class="svg-lbl-gspo">━ GSPO 序列比率 sᵢ = ${gspoRatio.toFixed(4)} (长度归一化)</text>` : ''}
      ${(showGrpo || showCispo) ? `<text x="${W - padR}" y="17" text-anchor="end" class="svg-lbl">━ Token 级比率 rₜ${showGrpo ? ' · 阴影=[0.8, 1.2]' : ''}</text>` : ''}
    `;

    rstats.innerHTML = `
      <div><span>GRPO 梯度被归零</span><b class="${grpoClipped > 8 ? 'warn' : ''}">${grpoClipped} / ${tokRatios.length} (${Math.round(grpoClipped / tokRatios.length * 100)}%)</b></div>
      <div><span>Token ratio 极值</span><b>${minTok.toFixed(2)} ~ ${maxTok.toFixed(2)}</b></div>
      <div><span>未归一化连乘</span><b class="warn">${Math.abs(rawSum) > 8 ? (rawSum > 0 ? '>10³ (溢出)' : '<10⁻³ (归零)') : Math.exp(rawSum).toFixed(2)}</b></div>
      <div><span>GSPO sᵢ (几何平均)</span><b class="ok">${gspoRatio.toFixed(5)}</b></div>
    `;
    noteEl.innerHTML = algo === 'gspo'
      ? `<strong>GSPO（arXiv:2507.18071）：</strong>把 <code>|y|=${seqLen}</code> 个 token 的对数比率求平均再取指数，彻底抚平 MoE 专家切换造成的单点尖峰，无需 Routing Replay。`
      : algo === 'cispo'
        ? `<strong>CISPO（MiniMind-3 默认）：</strong><code>clamped_ratio = clamp(r, max=5.0).detach()</code>，即使 3 个关键反思红点冲出 <code>[0.8, 1.2]</code>，它们的 <code>∇log π</code> 依然照常更新！`
        : `当前有 <strong>${grpoClipped}</strong> 个采样点越过 GRPO 的 <code>[0.8, 1.2]</code> 裁剪带（梯度归零）；而 <strong>GSPO 序列比率</strong> <code>sᵢ=${gspoRatio.toFixed(5)}</code> 几乎纹丝不动。`;
  }

  container.addEventListener('input', e => {
    const rIdx = e.target.dataset.rIdx;
    if (rIdx !== undefined) { rewards[Number(rIdx)] = Number(e.target.value); renderRollouts(); return; }
    if (e.target === sLen) { seqLen = Number(sLen.value); renderRatios(); }
    if (e.target === sNoise) { moeNoise = Number(sNoise.value); renderRatios(); }
  });
  container.addEventListener('click', e => {
    const p = e.target.closest('[data-rl-preset]');
    if (p) {
      const k = p.dataset.rlPreset;
      rewards = k === 'tie' ? [1.5, 1.5, 1.5, 1.5, 1.5, 1.5] : k === 'one' ? [2.8, -0.5, -0.5, -0.5, -0.5, -0.5] : [2.4, 1.7, 0.6, 0.3, -0.4, -1.1];
      renderRollouts();
      return;
    }
    const a = e.target.closest('[data-rl-algo]');
    if (a) {
      algo = a.dataset.rlAlgo;
      container.querySelectorAll('[data-rl-algo]').forEach(b => b.classList.toggle('is-on', b === a));
      renderRatios();
    }
  });
  renderRollouts();
  renderRatios();
  return () => {};
}

// ---------- 10 · Qwen4-35B-A3B 混合架构与 256 专家路由可视化 ----------
export function mountQwen4Lab(container) {
  const tokenPresets = [
    { tok: 'def quick_sort', domain: 'Python 算法', experts: [12, 29, 67, 104, 141, 188, 211, 244], engram: '命中高频语法模板 def …(arr):', note: '路由集中在代码结构、递归控制流与类型推导专家子群。' },
    { tok: '∫ sin(x) dx', domain: '数学微积分', experts: [5, 42, 78, 93, 132, 165, 203, 250], engram: '命中三角积分表项 −cos(x)+C', note: '激活符号推理与公式变换专家，同时 L2 Engram 表直接提供常见原函数先验。' },
    { tok: '北京故宫建于', domain: '中文事实记忆', experts: [18, 54, 89, 117, 152, 179, 219, 236], engram: '强命中 Layer-2 Engram 历史 N-gram', note: '静态事实优先由 ~20.5B Engram 表 O(1) 查表承接，减少 FFN 算力浪费。' },
    { tok: '<tool_call>', domain: 'Agent 工具调用', experts: [3, 37, 64, 111, 147, 192, 224, 248], engram: '命中 JSON Schema 闭合结构', note: '激活函数签名校验、参数类型对齐与多轮规划专家。' },
    { tok: '等一下，验证', domain: '思维链反思', experts: [9, 48, 82, 126, 160, 199, 231, 255], engram: '低查表权重 · 依赖 QSA 远距回看', note: '关键反思 Token 通过 QSA 稀疏检索层回跳前文关键推导步骤。' },
  ];
  const efforts = [
    { id: 'off', label: 'off', budget: '0 tok', latency: '1.0×', desc: '关闭内部思考，直出答案（类似非推理快模型），适合翻译与简单问答。' },
    { id: 'low', label: 'low', budget: '~256–1K', latency: '1.6×', desc: '轻量草稿验证，兼顾速度与基本逻辑准确性。' },
    { id: 'high', label: 'high', budget: '~4K–16K', latency: '4.2×', desc: '完整多步拆解、自我校验与回溯，适合复杂代码与数学题。' },
    { id: 'xhigh', label: 'xhigh', budget: '32K+ tok', latency: '8.5×', desc: '极限测试时计算（Test-Time Compute），用于竞赛级证明与长周期 Agent。' },
  ];

  let selectedTok = 0;
  let selectedLayer = 1; // 0-indexed -> Layer 2 (Engram!)
  let ctxK = 128; // 4K .. 1024K
  let effortIdx = 2;

  container.innerHTML = `<div class="lab-panel v6-lab">
    <div class="v6-spec-banner">
      <div><span>总权重 (含表/MTP)</span><strong>~56B</strong></div>
      <div><span>主干 / 激活</span><strong>35B / ~3.8B</strong></div>
      <div><span>Decoder 层数</span><strong>40 (30+10)</strong></div>
      <div><span>词表大小</span><strong>248,320</strong></div>
      <div><span>原生上下文</span><strong>1,048,576</strong></div>
      <div><span>开源协议</span><strong>Apache 2.0</strong></div>
    </div>

    <div class="v6-q4-grid">
      <div class="v6-card">
        <div class="v6-card-head"><span>① 40 层 3:1 混合注意力堆叠（点击任意层）</span><small>30 GatedDeltaNet + 10 QSA</small></div>
        <div class="v6-layer-stack" data-q4-layers></div>
        <div class="v6-layer-legend"><span><i class="lg-delta"></i>GatedDeltaNet (定长状态)</span><span><i class="lg-qsa"></i>QSA (稀疏精确检索)</span><span><i class="lg-engram"></i>L2 Engram 20.5B 表</span></div>
        <div class="v6-layer-detail" data-q4-ldetail></div>
      </div>

      <div class="v6-card">
        <div class="v6-card-head"><span>② 256 路由专家 Top-8 + 1 共享专家</span><small class="v6-tag-demo">路由为教学示意</small></div>
        <div class="v6-presets" data-q4-toks>
          ${tokenPresets.map((t, i) => `<button type="button" class="v6-pill-sm ${i === 0 ? 'is-on' : ''}" data-tok="${i}"><code>${esc(t.tok)}</code></button>`).join('')}
        </div>
        <div class="v6-moe-shared"><strong>SHARED EXPERT #0</strong><span>始终激活 · 承接通用语法与基础语义</span></div>
        <div class="v6-moe-grid" data-q4-moe aria-label="256 路由专家激活网格"></div>
        <p class="v6-callout" data-q4-mote></p>
      </div>
    </div>

    <div class="v6-q4-bottom">
      <div class="v6-card">
        <div class="v6-card-head"><span>③ 上下文显存缩放：全量 GQA vs 3:1 混合注意力（示意估算）</span><strong data-q4-ctxval></strong></div>
        <input type="range" min="4" max="1024" step="4" value="${ctxK}" data-q4-ctx class="v6-full-range" aria-label="上下文长度 (K tokens)" />
        <div class="v6-mem-bars" data-q4-mem></div>
      </div>
      <div class="v6-card">
        <div class="v6-card-head"><span>④ 可调思考预算 <code>reasoning_effort</code></span><small>统一单模型控制</small></div>
        <div class="v6-effort-tabs" data-q4-efforts>
          ${efforts.map((ef, i) => `<button type="button" class="v6-pill-sm ${i === effortIdx ? 'is-on' : ''}" data-ef="${i}">${ef.label}</button>`).join('')}
        </div>
        <div class="v6-effort-box" data-q4-efbox></div>
      </div>
    </div>
  </div>`;

  const layerWrap = container.querySelector('[data-q4-layers]');
  const lDetail = container.querySelector('[data-q4-ldetail]');
  const moeWrap = container.querySelector('[data-q4-moe]');
  const moeNote = container.querySelector('[data-q4-mote]');
  const ctxSlider = container.querySelector('[data-q4-ctx]');
  const ctxVal = container.querySelector('[data-q4-ctxval]');
  const memWrap = container.querySelector('[data-q4-mem]');
  const efBox = container.querySelector('[data-q4-efbox]');

  function drawLayers() {
    layerWrap.innerHTML = Array.from({ length: 40 }, (_, i) => {
      const qsa = i % 4 === 3;
      const engram = i === 1;
      return `<button type="button" class="v6-lcell ${qsa ? 'is-qsa' : 'is-delta'} ${engram ? 'is-engram' : ''} ${i === selectedLayer ? 'is-sel' : ''}" data-layer="${i}" title="Layer ${i + 1}: ${qsa ? 'QSA 稀疏注意力' : 'GatedDeltaNet 线性注意力'}">${i + 1}</button>`;
    }).join('');
    const i = selectedLayer;
    const qsa = i % 4 === 3;
    const engram = i === 1;
    lDetail.innerHTML = `<strong>Layer ${i + 1} / 40 · ${qsa ? 'Qwen Sparse Attention (QSA)' : 'GatedDeltaNet 线性注意力'}${engram ? ' + Engram 20.5B 表' : ''}</strong>
      <p>${qsa
        ? '每隔 3 层线性层配置 1 层稀疏注意力（全网共 10 层）。通过索引键快速定位历史关键 Token 块，实现百万上下文「大海捞针」精确召回。'
        : '通过门控 Delta 规则持续更新固定大小的状态矩阵 S（全网共 30 层），推理内存复杂度 O(1)，不随上下文增长而线性膨胀。'
      }${engram ? ' 本层同时挂载 ~20.5B 逐层 N-gram 嵌入表（Engram），本地量化部署时可卸载至主机 RAM 或 SSD。' : ''} 残差通道采用 <strong>4 路 HyperConnection</strong> 持久流。</p>`;
  }

  function drawMoe() {
    const t = tokenPresets[selectedTok];
    const activeSet = new Set(t.experts);
    moeWrap.innerHTML = Array.from({ length: 256 }, (_, i) =>
      `<i class="${activeSet.has(i) ? 'on' : ''}" title="Expert #${i}"></i>`
    ).join('');
    moeNote.innerHTML = `<strong>${esc(t.domain)} · Top-8 路由 [${t.experts.join(', ')}]</strong>（仅激活 8/256 ≈ <strong>3.1%</strong> 路由专家 + 1 共享专家）。<code>${esc(t.engram)}</code> — ${esc(t.note)}`;
  }

  function drawMem() {
    ctxVal.textContent = ctxK === 1024 ? '1,024K (1M tokens)' : `${ctxK}K tokens`;
    // 教学比例估算（BF16 相对缩放：40 层全量 GQA vs 10 层稀疏 QSA + 30 层定长 DeltaNet 状态）
    const fullGqaGb = (ctxK / 128) * 18.0;
    const qsaSparseGb = 0.65 + (ctxK / 128) * 1.95; // 30层定长状态(~0.65GB) + 10层QSA稀疏块
    const maxGb = Math.max(fullGqaGb, 20);
    const savePct = Math.round((1 - qsaSparseGb / fullGqaGb) * 100);
    memWrap.innerHTML = `
      <div class="v6-mbar"><span>若 40 层全用标准 GQA (估算)</span><div><i class="is-full" style="width:${clamp(fullGqaGb / maxGb * 100, 3, 100).toFixed(1)}%"></i><b>~${fullGqaGb.toFixed(1)} GB</b></div></div>
      <div class="v6-mbar"><span>Qwen4 3:1 混合 + QSA (估算)</span><div><i class="is-hyb" style="width:${clamp(qsaSparseGb / maxGb * 100, 3, 100).toFixed(1)}%"></i><b>~${qsaSparseGb.toFixed(1)} GB（省 ~${savePct}%）</b></div></div>
      <small>注：为突出 O(N) 与 O(1)+稀疏块 的缩放量级差异所做的教学估算；真实显存随量化精度（FP8/KV Q4）与引擎（vLLM/llama.cpp）变化。</small>
    `;
  }

  function drawEffort() {
    const ef = efforts[effortIdx];
    const barW = [6, 24, 62, 100][effortIdx];
    efBox.innerHTML = `<div class="v6-ef-row"><span>思考预算 <code>${ef.budget}</code></span><span>相对延迟 <code>${ef.latency}</code></span></div>
      <div class="v6-ef-bar"><i style="width:${barW}%"></i></div>
      <p>${ef.desc}</p>`;
  }

  container.addEventListener('click', e => {
    const l = e.target.closest('[data-layer]');
    if (l) { selectedLayer = Number(l.dataset.layer); drawLayers(); return; }
    const tk = e.target.closest('[data-tok]');
    if (tk) {
      selectedTok = Number(tk.dataset.tok);
      container.querySelectorAll('[data-tok]').forEach(b => b.classList.toggle('is-on', b === tk));
      drawMoe();
      return;
    }
    const ef = e.target.closest('[data-ef]');
    if (ef) {
      effortIdx = Number(ef.dataset.ef);
      container.querySelectorAll('[data-ef]').forEach(b => b.classList.toggle('is-on', b === ef));
      drawEffort();
    }
  });
  ctxSlider.addEventListener('input', () => { ctxK = Number(ctxSlider.value); drawMem(); });
  drawLayers();
  drawMoe();
  drawMem();
  drawEffort();
  return () => {};
}

// ---------- 12 · 2026-12 全球开源模型前沿图谱 (Artificial Analysis v5.0.2, 2026-12-06 快照) ----------
export function mountFrontierLab(container) {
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
    activeB: { label: '激活参数 (B · 对数)', fmt: v => `${v}B`, log: true, min: 2, max: 140 },
    totalB: { label: '总参数 (B · 对数)', fmt: v => (v >= 1000 ? `${(v / 1000).toFixed(1)}T` : `${v}B`), log: true, min: 20, max: 3500 },
    price: { label: '混合单价 ($/1M · 对数)', fmt: v => `$${v}`, log: true, min: 0.035, max: 2.2 },
    timeMin: { label: '单任务耗时 (分钟)', fmt: v => `${v}m`, log: false, min: 0, max: 68 },
  };
  let xKey = 'activeB';
  let filter = 'all';
  let selected = 'Qwen4-35B-A3B';
  let sortKey = 'score';

  container.innerHTML = `<div class="lab-panel v6-lab">
    <div class="v6-lab-bar">
      <div class="v6-presets" role="group" aria-label="X 轴指标">
        ${Object.entries(xModes).map(([k, v]) => `<button type="button" class="v6-pill-sm ${k === xKey ? 'is-on' : ''}" data-fx="${k}">${v.label}</button>`).join('')}
      </div>
      <div class="v6-presets" role="group" aria-label="许可与规模筛选">
        <button type="button" class="v6-pill-sm is-on" data-ff="all">全部 (19)</button>
        <button type="button" class="v6-pill-sm" data-ff="permissive">宽松开源 / 非商用受限</button>
        <button type="button" class="v6-pill-sm" data-ff="restricted">商用受限 Top</button>
        <button type="button" class="v6-pill-sm" data-ff="small">轻量 ≤16B 激活</button>
      </div>
    </div>

    <div class="v6-frontier-top">
      <div class="v6-card">
        <div class="v6-card-head">
          <span>Intelligence Index v5.0.2 散点分布（气泡面积 ∝ 总参数量）</span>
          <small class="v6-tag-demo">快照 2026-12-06 · artificialanalysis.ai</small>
        </div>
        <svg class="v6-svg v6-frontier-svg" viewBox="0 0 700 320" data-f-svg role="img" aria-label="2026-12 开源模型智能度散点图"></svg>
        <div class="v6-layer-legend">
          <span><i class="lg-delta"></i>宽松/开放权重</span>
          <span><i class="lg-qsa"></i>开放权重（商用受限）</span>
          <span><i class="lg-engram"></i>Qwen4-35B-A3B（Apache 2.0 本地标杆）</span>
        </div>
      </div>

      <div class="v6-card v6-f-detail" data-f-detail></div>
    </div>

    <div class="v6-card">
      <div class="v6-card-head">
        <span>明细对照表（点击右侧按钮排序，点击行高亮气泡）</span>
        <div class="v6-mini-btns">
          <button type="button" class="v6-pill-sm is-on" data-fs="score">按智能度</button>
          <button type="button" class="v6-pill-sm" data-fs="ratio">按稀疏度</button>
          <button type="button" class="v6-pill-sm" data-fs="activeB">按激活参数</button>
          <button type="button" class="v6-pill-sm" data-fs="price">按单价</button>
        </div>
      </div>
      <div class="table-scroll"><table class="v6-ftable" data-f-table></table></div>
    </div>
  </div>`;

  const svg = container.querySelector('[data-f-svg]');
  const detail = container.querySelector('[data-f-detail]');
  const table = container.querySelector('[data-f-table]');

  const matchFilter = m => {
    if (filter === 'permissive') return m.tier !== 'restricted';
    if (filter === 'restricted') return m.tier === 'restricted';
    if (filter === 'small') return m.activeB <= 16;
    return true;
  };

  function render() {
    const xm = xModes[xKey];
    const shown = models.filter(matchFilter);
    const W = 700, H = 320, padL = 48, padR = 24, padT = 28, padB = 38;
    const pw = W - padL - padR, ph = H - padT - padB;
    const yMin = 15, yMax = 68;
    const xOf = v => {
      const t = xm.log
        ? (Math.log(clamp(v, xm.min, xm.max)) - Math.log(xm.min)) / (Math.log(xm.max) - Math.log(xm.min))
        : (clamp(v, xm.min, xm.max) - xm.min) / (xm.max - xm.min);
      return padL + t * pw;
    };
    const yOf = s => padT + (1 - (s - yMin) / (yMax - yMin)) * ph;

    const xTicks = xKey === 'activeB' ? [3, 6, 15, 25, 50, 100]
      : xKey === 'totalB' ? [30, 100, 300, 600, 1100, 2800]
      : xKey === 'price' ? [0.05, 0.1, 0.2, 0.5, 1.0, 1.5]
      : [5, 15, 30, 45, 60];

    const pts = shown.filter(m => m[xKey] !== null).map(m => ({
      m,
      cx: xOf(m[xKey]),
      cy: yOf(m.score),
      r: clamp(5.5 + Math.sqrt(m.totalB) * 0.22, 6, 17),
      isSel: m.name === selected,
    }));
    const circles = pts.map(({ m, cx, cy, r, isSel }) => {
      const cls = m.highlight ? 'fb-hi' : (m.tier === 'restricted' ? 'fb-res' : 'fb-open');
      return `<g class="fb-group ${isSel ? 'is-sel' : ''}" data-pick="${esc(m.name)}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" class="${cls}" /></g>`;
    }).join('');
    const texts = pts.map(({ m, cx, cy, r, isSel }) => {
      const showLbl = isSel || m.highlight || m.score >= 35 || m.name.startsWith('DeepSeek V4.1') || m.name.startsWith('Qwen3.8-27B');
      if (!showLbl) return '';
      if (m.name.startsWith('DeepSeek V4.1')) {
        return `<text x="${cx.toFixed(1)}" y="${(cy - r - 6).toFixed(1)}" text-anchor="middle" class="svg-lbl-halo ${isSel ? 'svg-lbl-strong' : 'svg-lbl'}">${esc(m.name)} (${m.score})</text>`;
      }
      if (m.name.startsWith('Qwen3.8-27B')) {
        return `<text x="${cx.toFixed(1)}" y="${(cy + r + 11).toFixed(1)}" text-anchor="middle" class="svg-lbl-halo ${isSel ? 'svg-lbl-strong' : 'svg-lbl'}">${esc(m.name)} (${m.score})</text>`;
      }
      const anchor = cx > W - 150 ? 'end' : 'start';
      const dx = anchor === 'end' ? -(r + 5) : (r + 5);
      return `<text x="${(cx + dx).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="${anchor}" class="svg-lbl-halo ${isSel ? 'svg-lbl-strong' : 'svg-lbl'}">${esc(m.name)} (${m.score})</text>`;
    }).join('');
    const bubbles = circles + texts;

    svg.innerHTML = `
      ${[20, 30, 40, 50, 60].map(y => `<line x1="${padL}" y1="${yOf(y).toFixed(1)}" x2="${W - padR}" y2="${yOf(y).toFixed(1)}" class="svg-grid-soft" /><text x="${padL - 7}" y="${(yOf(y) + 3.5).toFixed(1)}" text-anchor="end" class="svg-lbl">${y}</text>`).join('')}
      ${xTicks.map(t => `<line x1="${xOf(t).toFixed(1)}" y1="${padT}" x2="${xOf(t).toFixed(1)}" y2="${padT + ph}" class="svg-grid-soft" /><text x="${xOf(t).toFixed(1)}" y="${H - 12}" text-anchor="middle" class="svg-lbl">${xm.fmt(t)}</text>`).join('')}
      <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" class="svg-axis" />
      <line x1="${padL}" y1="${yOf(65).toFixed(1)}" x2="${W - padR}" y2="${yOf(65).toFixed(1)}" class="svg-grid-dash" />
      <text x="${W - padR}" y="${(yOf(65) - 5).toFixed(1)}" text-anchor="end" class="svg-lbl-alt">闭源参照：Claude Fable 5.2 (Max) = 65 · GPT-6.2 / Gemini 4 = 62</text>
      <text x="${padL}" y="15" class="svg-lbl">↑ 智能指数 (v5.0.2)</text>
      ${bubbles}
    `;

    const cur = models.find(m => m.name === selected) || shown[0] || models[0];
    const ratio = (cur.activeB / cur.totalB * 100).toFixed(1);
    detail.innerHTML = `
      <div class="v6-card-head">
        <span>${esc(cur.lab)}</span>
        <span class="v6-card-badge ${cur.tier === 'restricted' ? '' : 'is-live'}">${cur.tier === 'restricted' ? '商用受限' : cur.highlight ? 'Apache 2.0' : '开放权重'}</span>
      </div>
      <h3 class="v6-f-title">${esc(cur.name)}</h3>
      <div class="v6-f-score"><strong>${cur.score}</strong><span>/ 65 闭源最高 (差距 ${65 - cur.score})</span></div>
      <div class="v6-f-kpis">
        <div><span>总参数</span><b>${cur.totalB >= 1000 ? `${(cur.totalB / 1000).toFixed(1)}T` : `${cur.totalB}B`}</b></div>
        <div><span>激活参数</span><b>${cur.activeB}B (${ratio}%)</b></div>
        <div><span>上下文</span><b>${cur.ctx}</b></div>
        <div><span>混合单价</span><b>${cur.price !== null ? `$${cur.price}/1M` : '—'}</b></div>
      </div>
      <div class="v6-f-bar-label"><span>参数稀疏度（仅激活 ${ratio}%）</span><span>休眠 ${(100 - Number(ratio)).toFixed(1)}%</span></div>
      <div class="v6-ef-bar"><i style="width:${clamp(Number(ratio), 3, 100)}%"></i></div>
      <p class="v6-callout">${esc(cur.arch)}</p>
      <small class="v6-f-src">${cur.verified ? '✓ Top 10 截图逐行核验' : '• 来自 Artificial Analysis 同日列表'}</small>
    `;

    const sorted = [...shown].sort((a, b) => {
      if (sortKey === 'score') return b.score - a.score || a.activeB - b.activeB;
      if (sortKey === 'ratio') return (a.activeB / a.totalB) - (b.activeB / b.totalB);
      if (sortKey === 'activeB') return a.activeB - b.activeB;
      return (a.price ?? 99) - (b.price ?? 99);
    });
    table.innerHTML = `<thead><tr><th>模型</th><th>机构</th><th>指数</th><th>总参 / 激活</th><th>激活比</th><th>上下文</th><th>$/1M</th><th>耗时</th></tr></thead>
      <tbody>${sorted.map(m => `<tr class="${m.name === selected ? 'is-sel' : ''}" data-pick="${esc(m.name)}">
        <td><strong>${esc(m.name)}</strong>${m.tier === 'restricted' ? ' <small class="ft-tag">商用受限</small>' : m.highlight ? ' <small class="ft-tag ok">Apache 2.0</small>' : ''}</td>
        <td>${esc(m.lab)}</td>
        <td><code>${m.score}</code></td>
        <td><code>${m.totalB >= 1000 ? `${(m.totalB / 1000).toFixed(1)}T` : `${m.totalB}B`} / ${m.activeB}B</code></td>
        <td><code>${(m.activeB / m.totalB * 100).toFixed(1)}%</code></td>
        <td>${m.ctx}</td>
        <td><code>${m.price !== null ? `$${m.price}` : '—'}</code></td>
        <td>${m.timeMin !== null ? `${m.timeMin}m` : '—'}</td>
      </tr>`).join('')}</tbody>`;
  }

  container.addEventListener('click', e => {
    const fx = e.target.closest('[data-fx]');
    if (fx) { xKey = fx.dataset.fx; container.querySelectorAll('[data-fx]').forEach(b => b.classList.toggle('is-on', b === fx)); render(); return; }
    const ff = e.target.closest('[data-ff]');
    if (ff) { filter = ff.dataset.ff; container.querySelectorAll('[data-ff]').forEach(b => b.classList.toggle('is-on', b === ff)); render(); return; }
    const fs = e.target.closest('[data-fs]');
    if (fs) { sortKey = fs.dataset.fs; container.querySelectorAll('[data-fs]').forEach(b => b.classList.toggle('is-on', b === fs)); render(); return; }
    const pick = e.target.closest('[data-pick]');
    if (pick) { selected = pick.dataset.pick; render(); }
  });
  render();
  return () => {};
}
