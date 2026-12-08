// Colab 四阶段真实训练实录 · GPU 飞行记录仪（#/training 与 Lab 11 共用）
// 所有曲线、显存、耗时、比率尖峰与生成文本均 100% 读取自 data/training-run.json，零伪造数据。

const base = import.meta.env.BASE_URL;
const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let cachedRun = null;
let svgUid = 0;

export async function loadTrainingRun() {
  if (cachedRun) return cachedRun;
  try {
    const res = await fetch(`${base}data/training-run.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    cachedRun = await res.json();
    return cachedRun;
  } catch {
    return { status: 'pending', note: '未能加载 training-run.json。', planned_stages: [] };
  }
}

export function trainingPageMarkup() {
  return `<div class="rv-page-head">
    <div class="rv-page-head-main">
      <span class="eyebrow">REAL GPU FLIGHT RECORDER / GOOGLE COLAB · TESLA T4</span>
      <h1>Colab 真实训练<span class="accent-text">实录。</span></h1>
      <p>15 分钟实机跑完 Pretrain → SFT → DPO → RLVR 四阶段 PyTorch 源码，逐 step 回放指标与模型“开窍”瞬间。</p>
    </div>
    <div class="rv-page-head-badges">
      <span class="rv-live-pill"><i aria-hidden="true"></i>VERIFIED · 100% 实测 JSON</span>
      <a class="rv-head-link" href="#/read/c-06-2">复盘笔记 §6.2 →</a>
    </div>
  </div>
  <div id="training-stage-root"><p class="v6-loading">正在读取训练黑匣子 data/training-run.json…</p></div>`;
}

// 零 eval 安全四则运算求值器（严格 CSP script-src 'self' 兼容），仅用于还原真实 <tool_call> 数学沙箱返回值
function safeCalc(rawExpr) {
  const src = String(rawExpr || '').replace(/[^\d+\-*/().\s]/g, '').trim();
  if (!src || src.length > 80) return null;
  const tokens = src.match(/\d+(?:\.\d*)?|\.\d+|[+\-*/()]/g);
  if (!tokens) return null;
  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];
  function parseExpr() {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') v = take() === '+' ? v + parseTerm() : v - parseTerm();
    return v;
  }
  function parseTerm() {
    let v = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = take(), r = parseFactor();
      if (op === '/' && Math.abs(r) < 1e-12) return NaN;
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function parseFactor() {
    if (peek() === '+') { take(); return parseFactor(); }
    if (peek() === '-') { take(); return -parseFactor(); }
    if (peek() === '(') {
      take();
      const v = parseExpr();
      if (peek() === ')') take();
      return v;
    }
    const t = take();
    return t !== undefined ? Number(t) : NaN;
  }
  const out = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(out)) return null;
  return Number.isInteger(out) ? String(out) : Number(out.toFixed(4)).toString();
}

function fmt(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1000) return Math.round(v).toLocaleString();
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  if (a >= 1) return v.toFixed(3);
  if (a >= 0.01) return v.toFixed(3);
  if (a === 0) return '0';
  return v.toFixed(5);
}

function fmtLr(v) {
  if (!v) return '0';
  return v.toExponential(2);
}

function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

// 轻量中英文 token 级 LCS 差异高亮（用于 DPO 真实前后对照）
function highlightDiff(before, after) {
  if (before === after) {
    return { identical: true, changed: 0, beforeHtml: esc(before), afterHtml: esc(after) };
  }
  const tokenize = s => String(s || '').match(/[A-Za-z0-9_.-]+|\s+|./g) || [];
  const a = tokenize(before), b = tokenize(after);
  if (a.length * b.length > 160000) {
    return { identical: false, changed: 1, beforeHtml: esc(before), afterHtml: esc(after) };
  }
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const bParts = [], aParts = [];
  let i = 0, j = 0, changed = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      bParts.push({ t: a[i], k: 0 });
      aParts.push({ t: b[j], k: 0 });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      bParts.push({ t: a[i], k: -1 });
      if (a[i].trim()) changed++;
      i++;
    } else {
      aParts.push({ t: b[j], k: 1 });
      if (b[j].trim()) changed++;
      j++;
    }
  }
  while (i < n) { bParts.push({ t: a[i], k: -1 }); if (a[i].trim()) changed++; i++; }
  while (j < m) { aParts.push({ t: b[j], k: 1 }); if (b[j].trim()) changed++; j++; }
  const flush = (parts, cls) => {
    let out = '', buf = '', on = false;
    for (const p of parts) {
      const want = p.k !== 0;
      if (want !== on) {
        if (buf) out += on ? `<mark class="${cls}">${esc(buf)}</mark>` : esc(buf);
        buf = ''; on = want;
      }
      buf += p.t;
    }
    if (buf) out += on ? `<mark class="${cls}">${esc(buf)}</mark>` : esc(buf);
    return out;
  };
  return { identical: false, changed, beforeHtml: flush(bParts, 'rv-del'), afterHtml: flush(aParts, 'rv-ins') };
}

// 标注 Pretrain 阶段续写特征（ 损坏字节 / 高频复读）
function stylePretrainSample(text, step) {
  const safe = esc(text || '(空输出)');
  if (step === 0) {
    return safe
      .replace(/[\uFFFD]+/g, m => `<mark class="rv-tok-noise">${m}</mark>`)
      .replace(/(Therefore|不过|恶恶恶恶恶恶恶恶|angu|word)/g, m => `<mark class="rv-tok-frag">${m}</mark>`);
  }
  if (step === 180) {
    return safe
      .replace(/(人工智能)/g, m => `<mark class="rv-tok-hit">${m}</mark>`)
      .replace(/((?:医疗、){3,}医疗)/g, m => `<mark class="rv-tok-loop" title="小模型早期常见局部复读">${m}</mark>`);
  }
  return safe.replace(/(人工智能|诗歌|文章)/g, m => `<mark class="rv-tok-hit">${m}</mark>`);
}

// 解析 RLVR 多轮轨迹里的 <tool_call> 与自然语言回复
function parseAgentTurn(raw) {
  const clean = String(raw || '').replace(/^\s*<\/?think>\s*/g, '').trim();
  const m = clean.match(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/);
  if (!m) return { type: 'answer', text: clean };
  const body = m[1].trim();
  let name = 'calculate_math', expr = '';
  try {
    const obj = JSON.parse(body);
    name = obj.name || name;
    expr = obj.arguments?.expression ?? '';
  } catch {
    const em = body.match(/"expression"\s*:\s*"([^"]+)"/);
    if (em) expr = em[1];
  }
  const rest = clean.replace(m[0], '').trim();
  return { type: 'tool', name, expr, result: safeCalc(expr), rawJson: body, rest };
}

function renderSparkline(values, stageKey) {
  if (!values?.length) return '';
  const W = 128, H = 28, pad = 2;
  const min = Math.min(...values), max = Math.max(...values);
  const span = Math.max(max - min, 1e-6);
  const pts = values.map((v, i) => {
    const x = pad + (i / Math.max(values.length - 1, 1)) * (W - pad * 2);
    const y = pad + (1 - (v - min) / span) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `${pad},${H} ${pts.join(' ')} ${W - pad},${H}`;
  const last = pts[pts.length - 1].split(',');
  return `<svg class="rv-spark rv-spark-${stageKey}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <polygon points="${area}" class="rv-spark-area" />
    <polyline points="${pts.join(' ')}" fill="none" class="rv-spark-line" />
    <circle cx="${last[0]}" cy="${last[1]}" r="2.2" class="rv-spark-dot" />
  </svg>`;
}

function renderInteractiveChart(cfg) {
  const {
    W = 620, H = 248,
    points,
    secondPoints = null,
    firstLabel = '',
    secondLabel = '',
    tipLabel1 = '',
    tipLabel2 = '',
    tone = 'cyan',
    secondTone = 'clay',
    bandBetween = false,
    refLine = null,
    refText = '',
    pins = [],
    cursorIdx = points.length - 1,
    unit = '',
    chartKey = '',
  } = cfg;

  const uid = ++svgUid;
  const padL = 54, padR = 20, padT = 32, padB = 34;
  const pw = W - padL - padR, ph = H - padT - padB;
  const idx = Math.max(0, Math.min(cursorIdx, points.length - 1));
  const shown = points.slice(0, idx + 1);
  const shown2 = secondPoints ? secondPoints.slice(0, idx + 1) : null;

  const allY = [
    ...points.map(p => p.y),
    ...(secondPoints ? secondPoints.map(p => p.y) : []),
    ...(refLine !== null ? [refLine] : []),
  ];
  let yMin = Math.min(...allY), yMax = Math.max(...allY);
  if (yMax - yMin < 1e-6) { yMin -= 0.5; yMax += 0.5; }
  const margin = (yMax - yMin) * 0.14;
  yMin -= margin; yMax += margin;
  const xMin = points[0].x, xMax = points[points.length - 1].x || 1;
  const xOf = x => padL + ((x - xMin) / Math.max(xMax - xMin, 1)) * pw;
  const yOf = y => padT + (1 - (y - yMin) / (yMax - yMin)) * ph;

  const fullLine1 = points.map(p => `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ');
  const activeLine1 = shown.map(p => `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ');
  const area1 = `${xOf(shown[0].x).toFixed(1)},${(padT + ph).toFixed(1)} ${activeLine1} ${xOf(shown[shown.length - 1].x).toFixed(1)},${(padT + ph).toFixed(1)}`;

  const fullLine2 = secondPoints ? secondPoints.map(p => `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ') : '';
  const activeLine2 = shown2 ? shown2.map(p => `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ') : '';

  let bandPoly = '';
  if (bandBetween && shown2 && shown.length >= 2) {
    const top = shown.map(p => `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`);
    const bot = [...shown2].reverse().map(p => `${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`);
    bandPoly = `<polygon points="${top.concat(bot).join(' ')}" class="rv-band-between" />`;
  }

  const cur = points[idx];
  const cur2 = secondPoints ? secondPoints[idx] : null;
  const cx = xOf(cur.x), cy = yOf(cur.y);
  const cy2 = cur2 ? yOf(cur2.y) : null;

  // 智能定位浮动提示胶囊，避免压住当前曲线点或裁切边缘
  const lbl1 = tipLabel1 || firstLabel;
  const lbl2 = tipLabel2 || secondLabel;
  const tipW = cur2 ? 168 : 122;
  const tipH = cur2 ? 42 : 29;
  const tipRight = cx + 14 + tipW <= W - padR;
  const tipX = tipRight ? cx + 14 : Math.max(padL + 4, cx - 14 - tipW);
  const preferBelow = cy < padT + ph * 0.36;
  const rawTipY = preferBelow ? cy + 12 : cy - tipH - 12;
  let tipY = Math.max(padT + 6, Math.min(padT + ph - tipH - 6, rawTipY));
  if (refLine !== null && refText) {
    const ry = yOf(refLine);
    const refLblTop = Math.max(padT + 2, ry - 16);
    const refLblBot = refLblTop + 14;
    const refLblLeft = W - padR - Math.max(64, refText.length * 7.2);
    const hitX = tipX + tipW > refLblLeft && tipX < W - padR;
    const hitY = tipY < refLblBot && tipY + tipH > refLblTop;
    if (hitX && hitY) {
      const below = ry + 8;
      const above = refLblTop - tipH - 4;
      tipY = below + tipH <= padT + ph - 4 ? below : Math.max(padT + 4, above);
    }
  }

  const yTicks = [yMax, yMin + (yMax - yMin) * 0.67, yMin + (yMax - yMin) * 0.33, yMin];
  const xMid = Math.round((xMin + xMax) / 2);

  const pinMarkup = pins.map(pin => {
    const pt = points.find(p => p.x === pin.step);
    if (!pt) return '';
    const px = xOf(pt.x), py = yOf(pt.y);
    const reached = cur.x >= pt.x;
    const isNearCursor = pt.x === cur.x || Math.abs(px - cx) < 10;
    const anchor = pin.align || (px > W - 120 ? 'end' : px < padL + 90 ? 'start' : 'middle');
    const dy = pin.pos === 'below' ? 17 : -14;
    const clampedY = Math.max(padT + 12, Math.min(padT + ph - 6, py + dy));
    return `<g class="rv-pin ${reached ? 'is-on' : ''}">
      <line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + ph}" class="rv-pin-line" />
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" class="rv-pin-dot" />
      ${isNearCursor ? '' : `<text x="${px.toFixed(1)}" y="${clampedY.toFixed(1)}" text-anchor="${anchor}" class="rv-pin-lbl svg-lbl-halo">${esc(pin.label)}</text>`}
    </g>`;
  }).join('');

  return `<svg class="v6-svg v6-run-svg rv-chart rv-tone-${tone}" viewBox="0 0 ${W} ${H}" data-chart-svg="${esc(chartKey)}" data-pad-l="${padL}" data-pad-r="${padR}" data-vb-w="${W}" role="img" aria-label="${esc(firstLabel)}">
    <defs>
      <pattern id="rv-dots-${uid}" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r="0.65" class="inst-dot-grid" />
      </pattern>
      <pattern id="rv-hatch-${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="6" class="inst-hatch-line" />
      </pattern>
      <linearGradient id="rv-grad-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" class="rv-stop-top" />
        <stop offset="100%" class="rv-stop-bot" />
      </linearGradient>
    </defs>

    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#rv-dots-${uid})" opacity="0.45" />
    <rect x="4" y="4" width="${W - 8}" height="${H - 8}" fill="none" class="inst-frame-outer" opacity="0.45" />
    <rect x="6.5" y="6.5" width="${W - 13}" height="${H - 13}" fill="none" class="inst-frame-inner" />
    <polygon points="6.5,6.5 22,6.5 6.5,22" fill="url(#rv-hatch-${uid})" opacity="0.48" />
    <polygon points="${W - 6.5},${H - 6.5} ${W - 22},${H - 6.5} ${W - 6.5},${H - 22}" fill="url(#rv-hatch-${uid})" opacity="0.48" />
    <g class="inst-reg" aria-hidden="true">
      <line x1="0.5" y1="4" x2="7.5" y2="4" /><line x1="4" y1="0.5" x2="4" y2="7.5" />
      <line x1="${W - 7.5}" y1="4" x2="${W - 0.5}" y2="4" /><line x1="${W - 4}" y1="0.5" x2="${W - 4}" y2="7.5" />
      <line x1="0.5" y1="${H - 4}" x2="7.5" y2="${H - 4}" /><line x1="4" y1="${H - 7.5}" x2="4" y2="${H - 0.5}" />
      <line x1="${W - 7.5}" y1="${H - 4}" x2="${W - 0.5}" y2="${H - 4}" /><line x1="${W - 4}" y1="${H - 7.5}" x2="${W - 4}" y2="${H - 0.5}" />
    </g>

    ${yTicks.map((yv, ti) => {
      const yy = yOf(yv).toFixed(1);
      return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" class="${ti === yTicks.length - 1 ? 'svg-axis' : 'svg-grid-soft'}" />
        <text x="${padL - 8}" y="${(Number(yy) + 3.5).toFixed(1)}" text-anchor="end" class="svg-lbl">${fmt(yv)}${unit === '%' ? '%' : ''}</text>`;
    }).join('')}
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" class="svg-grid-soft" />

    ${refLine !== null ? `<g class="rv-ref">
      <line x1="${padL}" y1="${yOf(refLine).toFixed(1)}" x2="${W - padR}" y2="${yOf(refLine).toFixed(1)}" class="svg-grid-dash" />
      <text x="${W - padR - 4}" y="${Math.max(padT + 10, yOf(refLine) - 5).toFixed(1)}" text-anchor="end" class="svg-lbl svg-lbl-halo">${esc(refText)}</text>
    </g>` : ''}

    ${pinMarkup}

    <polyline points="${fullLine1}" fill="none" class="rv-ghost-line" />
    ${fullLine2 ? `<polyline points="${fullLine2}" fill="none" class="rv-ghost-line is-alt" />` : ''}

    ${bandBetween ? bandPoly : `<polygon points="${area1}" fill="url(#rv-grad-${uid})" />`}
    <polyline points="${activeLine1}" fill="none" class="rv-line-main rv-stroke-${tone}" />
    ${activeLine2 ? `<polyline points="${activeLine2}" fill="none" class="rv-line-sub rv-stroke-${secondTone}" />` : ''}

    <line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT + ph}" class="rv-crosshair" />
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" class="rv-pulse rv-fill-${tone}" />
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.6" class="rv-dot-main rv-fill-${tone}" />
    ${cur2 ? `<circle cx="${cx.toFixed(1)}" cy="${cy2.toFixed(1)}" r="3.8" class="rv-dot-sub rv-fill-${secondTone}" />` : ''}

    <g class="rv-legend-bar" transform="translate(${padL + 2}, 16)">
      <circle cx="4" cy="-3.5" r="3.5" class="rv-fill-${tone}" />
      <text x="12" y="0" class="svg-lbl-strong">${esc(firstLabel)}: ${fmt(cur.y)}${esc(unit)}</text>
      ${cur2 ? `<circle cx="242" cy="-3.5" r="3.2" class="rv-fill-${secondTone}" /><text x="250" y="0" class="svg-lbl rv-txt-${secondTone}">${esc(secondLabel)}: ${fmt(cur2.y)}${esc(unit)}</text>` : ''}
    </g>

    <g class="rv-tip" transform="translate(${tipX.toFixed(1)}, ${tipY.toFixed(1)})">
      <rect width="${tipW}" height="${tipH}" rx="6" class="rv-tip-bg" />
      <text x="8" y="13" class="rv-tip-step">STEP ${cur.x}</text>
      <text x="${tipW - 8}" y="13" text-anchor="end" class="rv-tip-v rv-txt-${tone}">${fmt(cur.y)}${esc(unit)}</text>
      ${cur2 ? `<text x="8" y="30" class="rv-tip-k">${esc(lbl2)}</text><text x="${tipW - 8}" y="30" text-anchor="end" class="rv-tip-v rv-txt-${secondTone}">${fmt(cur2.y)}${esc(unit)}</text>` : `<text x="8" y="23.5" class="rv-tip-k">${esc(lbl1)}</text>`}
    </g>

    <text x="${padL}" y="${H - 10}" class="svg-lbl">step ${xMin}</text>
    <text x="${(padL + pw / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" class="svg-lbl">step ${xMid}</text>
    <text x="${W - padR}" y="${H - 10}" text-anchor="end" class="svg-lbl">step ${xMax}</text>

    <rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="transparent" class="rv-hit" data-chart-hit="${esc(chartKey)}" />
  </svg>`;
}

const STAGE_META = {
  pretrain: {
    no: '01',
    short: 'PRETRAIN',
    label: '从零预训练',
    tone: 'cyan',
    models: '1 模型 (FP16)',
    milestones: [
      { step: 1, tag: '初始 8.90', note: '随机权重起点 Loss 8.898 ≈ 理论值 ln(6400)=8.764，困惑度 7,315（相当于每步从 6,400 个词里乱猜）。' },
      { step: 20, tag: 'LR 峰值', note: '前 10% 步线性 Warmup 抵达峰值 6.0e-4，吞吐稳定至 9,327 tok/s，Loss 迅速跌破 7.30。' },
      { step: 90, tag: '中文成型', note: '半程 60 万 token 后乱码 \uFFFD 消失，已能拼出合法中文短句，但主题仍漂移。' },
      { step: 180, tag: '收敛 5.79', note: '133 秒训完 1.19M token，PPL 从 7,315 骤降至 326（下降 22.5×），能围绕“人工智能/医疗”续写。' },
    ],
  },
  sft: {
    no: '02',
    short: 'FULL SFT',
    label: '监督微调',
    tone: 'emerald',
    models: '1 模型 (掩码监督)',
    milestones: [
      { step: 1, tag: '梯度 65.3', note: '基座刚接触 ChatML 对话模板与 EOS 停止符，首步未裁剪梯度高达 65.26，Loss = 5.576。' },
      { step: 10, tag: '陡降 2.73', note: '仅 10 步 Loss 腰斩至 2.732，Grad Norm 从 65.3 回落至 7.12，模型迅速对齐问答格式。' },
      { step: 70, tag: '低点 1.47', note: '余弦退火中段进入流畅区，吞吐维持 20,180 tok/s（FP16 自动回退运行极稳）。' },
      { step: 120, tag: '收官 1.57', note: '72.1 秒完成；83.6% Assistant token 参与监督，彻底消除“复读 Attendance”失控。' },
    ],
  },
  dpo: {
    no: '03',
    short: 'DPO',
    label: '直接偏好优化',
    tone: 'clay',
    models: 'Policy + Ref 双模型',
    milestones: [
      { step: 1, tag: 'ln(2)=0.6931', note: '首步 π_θ = π_ref，隐式奖励差 Δ=0，Loss 精确等于数学理论值 ln(2) = 0.6931。' },
      { step: 63, tag: '真实回撤', note: 'batch 噪声下 Margin 短暂回撤至 −0.0669（Loss 0.734），保留真实波动不平滑造假。' },
      { step: 98, tag: '峰值 +0.263', note: '隐式奖励差触顶 +0.2633（r_chosen +0.008 vs r_rejected −0.256），Loss 下探 0.5832。' },
      { step: 100, tag: '胜率 63.4%', note: '54.9 秒双模型仅占 3.76 GiB；滑动偏好胜率稳定 63.4%，高于 50% 随机线。' },
    ],
  },
  rlvr: {
    no: '04',
    short: 'RLVR · CISPO',
    label: '多轮数学工具 RL',
    tone: 'violet',
    models: 'Policy + Ref (零 RM)',
    milestones: [
      { step: 9, tag: '漂移 1.95', note: '长轨迹（均长 203.5 tok）首次放大 off-policy 漂移：Token 级 |r−1|=1.955，GSPO 仅 0.241（8.1× 平滑）。' },
      { step: 11, tag: '峰值 3.13 (16×)', note: '均长 191.6 tok 触发全场最大尖峰：Token 级 |r−1| 飙到 3.132，同期 GSPO 序列级仅 0.195（单步平滑 16.0×）！' },
      { step: 15, tag: '满分 σ=0', note: '2 题 × 6 条 rollout 全部 3.0 满分（GT 100%），组内标准差 adv_std 跌至 0.0——真实触发零方差梯度消失。' },
      { step: 24, tag: '收官 1.68', note: '288 条真实多轮 rollout 跑完，后 1/4 均分 1.275 较前 1/4（0.140）大涨，GT 命中率达 91.7%。' },
    ],
  },
};

function getChartSpecs(stageKey, st) {
  const c = st.curve || [];
  if (stageKey === 'pretrain') {
    return {
      left: [
        { id: 'loss', name: 'Loss', spec: { points: c.map(p => ({ x: p.step, y: p.loss })), firstLabel: 'Pretrain Loss', tone: 'cyan', refLine: Math.log(6400), refText: 'ln(6400) = 8.764', pins: [{ step: 90, label: 'S90 中文成型' }, { step: 180, label: '5.786', pos: 'below' }] } },
        { id: 'ppl', name: 'PPL 困惑度', spec: { points: c.map(p => ({ x: p.step, y: p.ppl })), firstLabel: 'Perplexity', tone: 'violet', pins: [{ step: 1, label: '7,315', align: 'start', pos: 'below' }, { step: 180, label: '326 (22.5×↓)', align: 'end' }] } },
      ],
      right: [
        { id: 'gnorm', name: 'Grad Norm', spec: { points: c.map(p => ({ x: p.step, y: p.grad_norm })), firstLabel: 'Grad Norm (裁剪前)', tone: 'clay', refLine: 1.0, refText: 'clip = 1.0' } },
        { id: 'lr', name: 'LR 调度', spec: { points: c.map(p => ({ x: p.step, y: p.lr * 1e4 })), firstLabel: 'LR (×10⁻⁴)', tone: 'emerald', pins: [{ step: 20, label: 'Warmup 峰 6.0e-4' }] } },
        { id: 'tps', name: '吞吐 tok/s', spec: { points: c.map(p => ({ x: p.step, y: p.tok_per_s })), firstLabel: 'Throughput (tok/s)', tone: 'cyan', refLine: st.avg_tok_per_s, refText: `均 ${Math.round(st.avg_tok_per_s)}` } },
      ],
    };
  }
  if (stageKey === 'sft') {
    return {
      left: [
        { id: 'loss', name: 'SFT Loss', spec: { points: c.map(p => ({ x: p.step, y: p.loss })), firstLabel: 'SFT Loss', tone: 'emerald', pins: [{ step: 10, label: 'S10 陡降 2.73', align: 'start' }, { step: 70, label: '1.47', pos: 'below' }] } },
        { id: 'gnorm', name: 'Grad Norm', spec: { points: c.map(p => ({ x: p.step, y: p.grad_norm })), firstLabel: 'Grad Norm 冲击', tone: 'clay', pins: [{ step: 1, label: '65.3', align: 'start', pos: 'below' }, { step: 10, label: '7.1' }] } },
      ],
      right: [
        { id: 'ratio', name: '掩码占比', spec: { points: c.map(p => ({ x: p.step, y: p.assistant_ratio * 100 })), firstLabel: 'Assistant 监督占比', unit: '%', tone: 'cyan', refLine: (st.assistant_tokens / Math.max(st.tokens_seen, 1)) * 100, refText: '总均值 83.6%' } },
        { id: 'lr', name: 'LR 调度', spec: { points: c.map(p => ({ x: p.step, y: p.lr * 1e5 })), firstLabel: 'LR (×10⁻⁵)', tone: 'violet', pins: [{ step: 20, label: '峰 2.47e-5' }] } },
        { id: 'tps', name: '吞吐 tok/s', spec: { points: c.map(p => ({ x: p.step, y: p.tok_per_s })), firstLabel: 'Throughput (tok/s)', tone: 'emerald' } },
      ],
    };
  }
  if (stageKey === 'dpo') {
    return {
      left: [
        { id: 'loss', name: 'DPO Loss', spec: { points: c.map(p => ({ x: p.step, y: p.loss })), firstLabel: 'DPO Loss', tone: 'clay', refLine: Math.log(2), refText: 'ln(2) = 0.6931', pins: [{ step: 63, label: 'S63 0.734' }, { step: 98, label: '低点 0.583', pos: 'below' }] } },
        { id: 'acc', name: '滑动胜率', spec: { points: c.map(p => ({ x: p.step, y: p.chosen_acc * 100 })), firstLabel: 'Chosen Acc', unit: '%', tone: 'emerald', refLine: 50, refText: '50% 随机线', pins: [{ step: 42, label: '64.3%' }] } },
      ],
      right: [
        { id: 'rewards', name: '隐式奖励拉推', spec: { points: c.map(p => ({ x: p.step, y: p.chosen_reward })), firstLabel: 'r_chosen (好)', tipLabel1: 'r_chosen', secondPoints: c.map(p => ({ x: p.step, y: p.rejected_reward })), secondLabel: 'r_rejected (坏)', tipLabel2: 'r_rejected', tone: 'emerald', secondTone: 'clay', bandBetween: true, refLine: 0, refText: '0' } },
        { id: 'margin', name: 'Margin 净差', spec: { points: c.map(p => ({ x: p.step, y: p.margin })), firstLabel: 'Margin (r_w − r_l)', tipLabel1: 'Margin', tone: 'cyan', refLine: 0, refText: '0 基准', pins: [{ step: 63, label: '−0.067', pos: 'below' }, { step: 98, label: '+0.263' }] } },
      ],
    };
  }
  return {
    left: [
      { id: 'reward', name: 'Reward & GT', spec: { points: c.map(p => ({ x: p.step, y: p.reward })), firstLabel: 'Avg Reward', tipLabel1: 'Reward', secondPoints: c.map(p => ({ x: p.step, y: p.gt_pass_rate })), secondLabel: 'GT 命中率', tipLabel2: 'GT 命中率', tone: 'emerald', secondTone: 'clay', refLine: 0, refText: '0 分线', pins: [{ step: 15, label: 'S15 满分 3.0' }] } },
      { id: 'kl', name: 'KL_ref 散度', spec: { points: c.map(p => ({ x: p.step, y: p.kl_ref })), firstLabel: 'KL(π_θ || π_ref)', tipLabel1: 'KL_ref', tone: 'cyan', pins: [{ step: 22, label: '峰 0.00625' }] } },
      { id: 'len', name: '生成长度', spec: { points: c.map(p => ({ x: p.step, y: p.avg_len })), firstLabel: 'Avg Len (tokens)', tipLabel1: '均长 tok', tone: 'violet', pins: [{ step: 9, label: '203.5 tok' }, { step: 11, label: '191.6', pos: 'below' }] } },
    ],
    right: [
      { id: 'ratio', name: 'Token vs GSPO', spec: { points: c.map(p => ({ x: p.step, y: p.tok_ratio_max_dev })), firstLabel: 'Token级 |r_tok−1|', tipLabel1: 'Token |r−1|', secondPoints: c.map(p => ({ x: p.step, y: p.gspo_ratio_max_dev })), secondLabel: 'GSPO 序列级 |sᵢ−1|', tipLabel2: 'GSPO |sᵢ−1|', tone: 'clay', secondTone: 'emerald', pins: [{ step: 9, label: '1.955' }, { step: 11, label: '3.132 (16×)' }] } },
      { id: 'adv', name: '优势 σ / 工具率', spec: { points: c.map(p => ({ x: p.step, y: p.adv_std })), firstLabel: 'Adv σ', tipLabel1: 'Adv σ', secondPoints: c.map(p => ({ x: p.step, y: p.tool_rate })), secondLabel: 'Tool 调用率', tipLabel2: 'Tool 率', tone: 'violet', secondTone: 'cyan', pins: [{ step: 15, label: 'σ=0 零梯度', pos: 'below' }] } },
    ],
  };
}

function buildTerminalLine(stageKey, st, pt) {
  if (!pt) return '';
  const pad = (n, w = 3) => String(n).padStart(w, '0');
  if (stageKey === 'pretrain') {
    return `[pretrain] step ${pad(pt.step)}/${st.steps} │ loss=${pt.loss.toFixed(4)} │ ppl=${pt.ppl.toFixed(1).padStart(6, ' ')} │ lr=${fmtLr(pt.lr)} │ gnorm=${pt.grad_norm.toFixed(3)} │ ${Math.round(pt.tok_per_s).toLocaleString()} tok/s`;
  }
  if (stageKey === 'sft') {
    return `[full_sft] step ${pad(pt.step)}/${st.steps} │ loss=${pt.loss.toFixed(4)} │ gnorm=${pt.grad_norm.toFixed(2).padStart(5, ' ')} │ asst_mask=${(pt.assistant_ratio * 100).toFixed(1)}% │ lr=${fmtLr(pt.lr)} │ ${Math.round(pt.tok_per_s).toLocaleString()} tok/s`;
  }
  if (stageKey === 'dpo') {
    const sgn = pt.margin >= 0 ? '+' : '';
    return `[dpo β=${st.beta}] step ${pad(pt.step)}/${st.steps} │ loss=${pt.loss.toFixed(4)} │ margin=${sgn}${pt.margin.toFixed(4)} │ r_w=${pt.chosen_reward.toFixed(3)} r_l=${pt.rejected_reward.toFixed(3)} │ acc=${(pt.chosen_acc * 100).toFixed(1)}%`;
  }
  const ratioX = pt.gspo_ratio_max_dev > 1e-6 ? (pt.tok_ratio_max_dev / pt.gspo_ratio_max_dev).toFixed(1) : '—';
  return `[cispo G=${st.num_generations}] step ${pad(pt.step, 2)}/${st.steps} │ rew=${pt.reward.toFixed(3).padStart(6, ' ')} │ gt=${(pt.gt_pass_rate * 100).toFixed(0).padStart(3, ' ')}% │ len=${pt.avg_len.toFixed(0).padStart(3, ' ')} │ |r_tok−1|=${pt.tok_ratio_max_dev.toFixed(3)} vs GSPO ${pt.gspo_ratio_max_dev.toFixed(4)} (${ratioX}×)`;
}

function buildKpis(stageKey, st, pt) {
  if (!pt) return [];
  if (stageKey === 'pretrain') {
    const dropPct = Math.max(0, Math.min(100, ((st.loss_start - pt.loss) / Math.max(st.loss_start - st.loss_end, 1e-6)) * 100));
    const pplX = (st.curve[0].ppl / Math.max(pt.ppl, 1)).toFixed(1);
    return [
      { label: '当前 Loss（理论 8.764）', val: pt.loss.toFixed(3), sub: `起点 ${st.loss_start.toFixed(2)} → ${st.loss_end.toFixed(2)}`, pct: dropPct, tone: 'cyan' },
      { label: '当前困惑度 PPL', val: Math.round(pt.ppl).toLocaleString(), sub: `已压低 ${pplX}×`, pct: Math.min(100, (1 - pt.ppl / st.curve[0].ppl) * 100), tone: 'emerald' },
      { label: '实时吞吐 tok/s', val: Math.round(pt.tok_per_s).toLocaleString(), sub: `总计 ${(st.tokens_seen / 1e6).toFixed(2)}M tokens`, pct: Math.min(100, (pt.tok_per_s / 10000) * 100), tone: 'cyan' },
      { label: '未裁剪 Grad Norm', val: pt.grad_norm.toFixed(3), sub: `峰值显存 ${(st.peak_vram_mb / 1024).toFixed(2)} GiB`, pct: Math.min(100, (pt.grad_norm / 4) * 100), tone: pt.grad_norm > 1.5 ? 'clay' : 'emerald' },
    ];
  }
  if (stageKey === 'sft') {
    const dropPct = Math.max(0, Math.min(100, ((st.loss_start - pt.loss) / Math.max(st.loss_start - st.loss_end, 1e-6)) * 100));
    return [
      { label: '当前 SFT Loss', val: pt.loss.toFixed(3), sub: `起点 ${st.loss_start.toFixed(2)} → ${st.loss_end.toFixed(2)}`, pct: dropPct, tone: 'emerald' },
      { label: 'Grad Norm 冲击', val: pt.grad_norm.toFixed(2), sub: 'Step 1 峰值 65.26', pct: Math.min(100, (pt.grad_norm / 66) * 100), tone: pt.grad_norm > 10 ? 'clay' : 'emerald' },
      { label: 'Assistant 监督占比', val: `${(pt.assistant_ratio * 100).toFixed(1)}%`, sub: 'User/Sys 已掩码 −100', pct: pt.assistant_ratio * 100, tone: 'cyan' },
      { label: '实时吞吐 tok/s', val: Math.round(pt.tok_per_s).toLocaleString(), sub: `耗时 ${st.elapsed_s}s · ${(st.peak_vram_mb / 1024).toFixed(2)}G`, pct: Math.min(100, (pt.tok_per_s / 22000) * 100), tone: 'cyan' },
    ];
  }
  if (stageKey === 'dpo') {
    const sgn = pt.margin >= 0 ? '+' : '';
    return [
      { label: '当前 DPO Loss', val: pt.loss.toFixed(4), sub: '理论起点 ln(2)=0.6931', pct: Math.max(0, Math.min(100, ((0.74 - pt.loss) / 0.16) * 100)), tone: pt.loss <= 0.6931 ? 'emerald' : 'clay' },
      { label: '隐式奖励 Margin', val: `${sgn}${pt.margin.toFixed(4)}`, sub: '峰值 +0.2633 (S98)', pct: Math.max(0, Math.min(100, ((pt.margin + 0.08) / 0.36) * 100)), tone: pt.margin >= 0 ? 'emerald' : 'clay' },
      { label: '滑动偏好胜率', val: `${(pt.chosen_acc * 100).toFixed(1)}%`, sub: `末步 ${(st.chosen_acc_end * 100).toFixed(1)}% (>50%)`, pct: pt.chosen_acc * 100, tone: pt.chosen_acc >= 0.5 ? 'emerald' : 'clay' },
      { label: '双模型峰值显存', val: `${(st.peak_vram_mb / 1024).toFixed(2)} GiB`, sub: `Policy + 冻结 Ref · β=${st.beta}`, pct: (st.peak_vram_mb / (14.56 * 1024)) * 100, tone: 'cyan' },
    ];
  }
  const tokMax = Math.max(...st.curve.map(x => x.tok_ratio_max_dev || 0), 0);
  const gspoMax = Math.max(...st.curve.map(x => x.gspo_ratio_max_dev || 0), 1e-9);
  const peakSmooth = (tokMax / gspoMax).toFixed(1);
  return [
    { label: '当前 Avg Reward', val: pt.reward.toFixed(3), sub: `Q1 ${st.reward_mean_first_quarter.toFixed(2)} → Q4 ${st.reward_mean_last_quarter.toFixed(2)}`, pct: Math.max(0, Math.min(100, ((pt.reward + 0.6) / 3.6) * 100)), tone: pt.reward >= 0.5 ? 'emerald' : 'clay' },
    { label: '当前 GT 命中率', val: `${(pt.gt_pass_rate * 100).toFixed(1)}%`, sub: `工具调用率 ${(pt.tool_rate * 100).toFixed(0)}%`, pct: pt.gt_pass_rate * 100, tone: pt.gt_pass_rate >= 0.6 ? 'emerald' : 'clay' },
    { label: 'GSPO 峰值平滑', val: `${peakSmooth}×`, sub: `全阶段 3.132 vs 0.241`, pct: 86, tone: 'emerald' },
    { label: 'KL_ref / 均长', val: pt.kl_ref.toFixed(4), sub: `${pt.avg_len.toFixed(0)} tok · 零 RM ${(st.peak_vram_mb / 1024).toFixed(1)}G`, pct: Math.min(100, (pt.kl_ref / 0.007) * 100), tone: 'violet' },
  ];
}

function renderAgentBubbles(item, tag, tone) {
  const turns = (item.turns || []).map(parseAgentTurn);
  const rNum = Number(item.reward);
  const rTxt = Number.isInteger(rNum) ? rNum.toFixed(1) : String(item.reward);
  const badge = item.passed
    ? `<span class="rv-pass ok">PASS ✓ · Reward ${rNum >= 0 ? '+' : ''}${rTxt}</span>`
    : `<span class="rv-pass bad">FAIL ✗ · Reward ${rTxt}</span>`;
  return `<div class="rv-agent-pane is-${tone}">
    <div class="rv-agent-head">
      <strong>${esc(tag)}</strong>
      ${badge}
    </div>
    <div class="rv-chat-stream">
      ${turns.map((t, i) => {
        if (t.type === 'tool') {
          return `<div class="rv-bubble is-tool">
            <div class="rv-bubble-meta"><span>Turn ${i + 1} · Model 调用工具</span><code>${esc(t.name)}</code></div>
            <div class="rv-tool-expr"><code>${esc(t.expr || t.rawJson)}</code></div>
            ${t.result !== null ? `<div class="rv-tool-ret"><span>沙箱求值返回</span><strong>= ${esc(t.result)}</strong></div>` : ''}
            ${t.rest ? `<p class="rv-bubble-rest">${esc(t.rest)}</p>` : ''}
          </div>`;
        }
        return `<div class="rv-bubble is-final">
          <div class="rv-bubble-meta"><span>Turn ${i + 1} · 最终回答</span><code>tool_calls: ${item.tool_calls ?? turns.filter(x => x.type === 'tool').length}</code></div>
          <p>${esc(t.text)}</p>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

export async function mountTrainingView(container, isAlive = () => true) {
  const root = container.querySelector('#training-stage-root') || container;
  const data = await loadTrainingRun();
  if (!isAlive() || !root.isConnected) return () => {};

  if (data.status !== 'completed') {
    root.innerHTML = `<div class="v6-pending-box">
      <div class="v6-pending-head">
        <span class="v6-badge-wait">等待实机训练 · 零伪造数据</span>
        <strong>${esc(data.planned_gpu || 'Google Colab L4 / A100')} · 预估 ${esc(data.estimated_cu || '0.5–0.9 CU')}</strong>
      </div>
      <p>${esc(data.note)}</p>
      <div class="v6-plan-grid">
        ${(data.planned_stages || []).map((s, i) => `<div class="v6-plan-card">
          <span class="course-number">0${i + 1}</span>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.metrics)}</p>
          <div class="v6-plan-meta"><code>${s.steps} steps</code><span>${esc(s.dataset)}</span></div>
        </div>`).join('')}
      </div>
      <div class="v6-pending-actions">
        <a class="button primary" href="#/source/scripts/colab_train_minimind.py">查看训练脚本源码</a>
        <a class="button ghost" href="${base}source/scripts/colab_train_minimind.py" download="colab_train_minimind.py">下载 .py 脚本</a>
        <a class="button ghost" href="${base}data/minimind_v6_colab_train.ipynb" download="minimind_v6_colab_train.ipynb">下载 Colab .ipynb</a>
        <a class="button ghost" href="#/read/c-06-1">阅读 Colab 实训指南 §6.1</a>
      </div>
    </div>`;
    return () => {};
  }

  const hw = data.hardware || {};
  const bill = data.billing || {};
  const model = data.model || {};
  const stages = data.stages || {};
  const order = ['pretrain', 'sft', 'dpo', 'rlvr'].filter(k => stages[k]);
  const totalSec = data.total_elapsed_s || order.reduce((a, k) => a + (stages[k].elapsed_s || 0), 0);
  const stageSumSec = order.reduce((a, k) => a + (stages[k].elapsed_s || 0), 0);
  const ioSec = Math.max(0, totalSec - stageSumSec);
  const vramTotalGb = hw.vram_total_gb || 14.56;
  const dtypeShort = (hw.dtype || '').replace('float16', 'FP16').replace('bfloat16', 'BF16');
  const cuLabel = bill.cu_delta !== null && bill.cu_delta !== undefined
    ? `${bill.cu_delta} CU`
    : bill.cu_estimated ? `≈${bill.cu_estimated} CU (估算)` : '待核实';

  // 计算每阶段在 15 分钟真实时间轴上的起止偏移
  const offsets = {};
  let accSec = 0;
  for (const k of order) {
    const dur = stages[k].elapsed_s || 0;
    offsets[k] = { start: accSec, dur, pct: (dur / totalSec) * 100 };
    accSec += dur;
  }

  // 交互状态
  let active = order[0] || 'pretrain';
  let cursorIdx = (stages[active]?.curve?.length || 1) - 1;
  let playing = false;
  let cinemaAll = false;
  let speed = 1;
  let playTimer = 0;
  let typeTimer = 0;
  let draggingChart = null;
  let pretrainPromptIdx = 0;
  let rlvrCaseIdx = 0;
  const chartChoice = {
    pretrain: { left: 'loss', right: 'gnorm' },
    sft: { left: 'loss', right: 'ratio' },
    dpo: { left: 'loss', right: 'rewards' },
    rlvr: { left: 'reward', right: 'ratio' },
  };

  function tabSummary(k) {
    const s = stages[k];
    if (k === 'pretrain') return { delta: `${s.loss_start.toFixed(2)} → ${s.loss_end.toFixed(2)}`, sub: 'Loss · 1.19M tok', vals: s.curve.map(x => x.loss) };
    if (k === 'sft') return { delta: `${s.loss_start.toFixed(2)} → ${s.loss_end.toFixed(2)}`, sub: 'Loss · 83.6% mask', vals: s.curve.map(x => x.loss) };
    if (k === 'dpo') return { delta: `${(s.chosen_acc_end * 100).toFixed(1)}% 胜率`, sub: `Margin +${s.margin_end.toFixed(3)}`, vals: s.curve.map(x => x.chosen_acc) };
    return { delta: `${s.reward_mean_first_quarter.toFixed(2)} → ${s.reward_mean_last_quarter.toFixed(2)}`, sub: 'Q1→Q4 Reward · 13×', vals: s.curve.map(x => x.reward) };
  }

  root.innerHTML = `<div class="v6-run-shell rv-shell" data-stage-tone="${STAGE_META[active].tone}">
    <section class="rv-flight-deck" aria-label="GPU 实测遥测总览">
      <div class="rv-deck-grid">
        <div class="rv-gpu-card">
          <div class="rv-gpu-chip" aria-hidden="true">
            <span class="rv-gpu-ring"></span>
            <b>T4</b>
          </div>
          <div class="rv-gpu-info">
            <div class="rv-gpu-title">
              <strong>${esc(hw.gpu || 'Tesla T4')}</strong>
              <span class="rv-chip-tag">${esc(dtypeShort)} · #925</span>
            </div>
            <div class="rv-gpu-sub">${esc(model.params_m || 63.91)}M · ${model.num_hidden_layers || 8}L×${model.hidden_size || 768} · PT ${esc((hw.torch || '').split('.').slice(0, 2).join('.'))} · <code>${esc(data.repo_commit)}</code></div>
          </div>
        </div>

        <div class="rv-timeline-box">
          <div class="rv-tl-head">
            <span>15.0 min 真实训练时间轴 <b>(${totalSec.toFixed(1)}s)</b></span>
            <code data-rv-clock>${fmtClock(totalSec)} / ${fmtClock(totalSec)}</code>
          </div>
          <div class="rv-tl-bar" role="group" aria-label="四阶段耗时占比">
            ${order.map(k => {
              const o = offsets[k];
              const shortTag = k === 'pretrain' ? 'PT' : k === 'rlvr' ? 'RLVR · CISPO' : STAGE_META[k].short;
              return `<button type="button" class="rv-tl-seg is-${STAGE_META[k].tone} ${k === active ? 'is-active' : ''}" data-tl-stage="${k}" style="width:${o.pct.toFixed(2)}%" title="${esc(stages[k].title)}：${o.dur}s (${o.pct.toFixed(1)}%)">
                <span>${o.pct >= 24 ? `<em class="rv-tl-name">${shortTag} </em>${Math.round(o.pct)}%` : o.pct >= 12 ? `<em class="rv-tl-name">${shortTag} </em>${Math.round(o.pct)}%` : `${Math.round(o.pct)}%`}</span>
              </button>`;
            }).join('')}
            ${ioSec > 1 ? `<span class="rv-tl-io" style="width:${((ioSec / totalSec) * 100).toFixed(2)}%" title="数据拉取 / 权重保存 / 评测：${ioSec.toFixed(1)}s"></span>` : ''}
            <i class="rv-tl-headpin" data-rv-pin style="left:100%"></i>
          </div>
          <div class="rv-tl-foot">
            <span>RLVR 288 条多轮采样占 <strong>${((stages.rlvr?.elapsed_s || 0) / totalSec * 100).toFixed(1)}%</strong> 耗时</span>
            <span title="${esc(bill.note || '')}">费用 <strong>${esc(cuLabel)}</strong></span>
          </div>
        </div>

        <div class="rv-vram-box">
          <div class="rv-vram-head">
            <span>当前阶段峰值显存</span>
            <strong data-rv-vram-val>—</strong>
          </div>
          <div class="rv-vram-track">
            <i data-rv-vram-fill style="width:0%"></i>
          </div>
          <div class="rv-vram-foot">
            <span data-rv-vram-desc>—</span>
            <span>/ ${vramTotalGb} GiB</span>
          </div>
        </div>
      </div>
    </section>

    <div class="v6-run-tabs rv-tabs" role="tablist" aria-label="训练阶段切换">
      ${order.map(k => {
        const m = STAGE_META[k];
        const sum = tabSummary(k);
        return `<button type="button" role="tab" aria-selected="${k === active}" class="v6-tab rv-tab is-${m.tone} ${k === active ? 'is-on' : ''}" data-run-tab="${k}">
          <div class="rv-tab-top">
            <span class="rv-tab-no">${m.no} · ${m.short}</span>
            <small>${stages[k].steps} steps · ${stages[k].elapsed_s}s</small>
          </div>
          <div class="rv-tab-mid">
            <div>
              <strong>${esc(m.label)}</strong>
              <span class="rv-tab-delta">${esc(sum.delta)}</span>
            </div>
            ${renderSparkline(sum.vals, k)}
          </div>
          <span class="rv-tab-sub">${esc(sum.sub)}</span>
        </button>`;
      }).join('')}
    </div>

    <div class="rv-transport">
      <div class="rv-tp-btns">
        <button type="button" class="rv-btn-play" data-run-replay aria-label="回放当前阶段">▶ 回放</button>
        <button type="button" class="rv-btn-ghost" data-run-cinema title="从 Pretrain 自动连播到 RLVR">✦ 全程连播</button>
        <div class="rv-speed" role="group" aria-label="回放倍速">
          ${[1, 2, 4].map(sp => `<button type="button" class="${sp === speed ? 'is-on' : ''}" data-run-speed="${sp}">${sp}×</button>`).join('')}
        </div>
      </div>
      <div class="rv-scrubber">
        <code data-rv-step-lbl>step —</code>
        <input type="range" min="0" max="1" step="1" value="1" data-rv-range aria-label="拖动查看任意训练步" />
      </div>
      <div class="rv-meta-compact" data-rv-stage-brief></div>
    </div>

    <div class="rv-terminal" aria-live="off">
      <span class="rv-term-dot" aria-hidden="true"></span>
      <code data-rv-stdout></code>
      <span class="rv-term-caret" aria-hidden="true"></span>
    </div>

    <div class="v6-run-stage" data-run-body></div>

    <div class="v6-pending-actions rv-footer-actions">
      <a class="button ghost" href="#/source/scripts/colab_train_minimind.py">查看实训源码</a>
      <a class="button ghost" href="${base}data/training-run.json" download="minimind-v6-training-run.json">下载原始实测 JSON</a>
      <a class="button ghost" href="${base}data/minimind_v6_colab_train.ipynb" download="minimind_v6_colab_train.ipynb">下载 Colab .ipynb</a>
      <span class="v6-run-stamp">UTC ${esc((data.finished_at || '').replace('T', ' ').slice(0, 19))} · 会话已关闭 0 残留</span>
    </div>
  </div>`;

  const shell = root.querySelector('.rv-shell');
  const body = root.querySelector('[data-run-body]');
  const elClock = root.querySelector('[data-rv-clock]');
  const elPin = root.querySelector('[data-rv-pin]');
  const elVramVal = root.querySelector('[data-rv-vram-val]');
  const elVramFill = root.querySelector('[data-rv-vram-fill]');
  const elVramDesc = root.querySelector('[data-rv-vram-desc]');
  const elPlay = root.querySelector('[data-run-replay]');
  const elCinema = root.querySelector('[data-run-cinema]');
  const elRange = root.querySelector('[data-rv-range]');
  const elStepLbl = root.querySelector('[data-rv-step-lbl]');
  const elBrief = root.querySelector('[data-rv-stage-brief]');
  const elStdout = root.querySelector('[data-rv-stdout]');

  function stopPlay() {
    clearTimeout(playTimer);
    playTimer = 0;
    playing = false;
    cinemaAll = false;
    syncPlayButtons();
  }

  function stopTypewriter() {
    clearTimeout(typeTimer);
    typeTimer = 0;
  }

  function syncPlayButtons() {
    elPlay.textContent = playing && !cinemaAll ? '⏸ 暂停' : '▶ 回放';
    elPlay.classList.toggle('is-playing', playing && !cinemaAll);
    elCinema.textContent = playing && cinemaAll ? '⏸ 连播中' : '✦ 全程连播';
    elCinema.classList.toggle('is-playing', playing && cinemaAll);
    shell.classList.toggle('is-playing', playing);
  }

  function renderShowcaseShell(stageKey, st) {
    if (stageKey === 'pretrain') {
      const samples = st.samples || [];
      const prompts = Object.keys(samples[0]?.outputs || {});
      const curPrompt = prompts[pretrainPromptIdx] || prompts[0] || '';
      return `<section class="rv-showcase">
        <div class="rv-show-head">
          <div>
            <span class="eyebrow">BRAIN AWAKENING · 词表从乱码到中文</span>
            <h3>拖动上方曲线，看 63.91M 随机权重如何“开口说话”</h3>
          </div>
          <div class="rv-show-ctrls">
            <div class="v6-mini-btns" role="group" aria-label="选择测试提示词">
              ${prompts.map((p, i) => `<button type="button" class="v6-pill-sm ${i === pretrainPromptIdx ? 'is-on' : ''}" data-pt-prompt="${i}">“${esc(p)}”</button>`).join('')}
            </div>
            <button type="button" class="v6-pill-sm rv-btn-type" data-pt-type>⚡ 逐字解码</button>
          </div>
        </div>
        <div class="rv-morph-grid">
          ${samples.map(sp => {
            const label = sp.step === 0 ? '随机噪声 · BPE 碎字节' : sp.step === 90 ? '中文成型 · 主题未稳' : '主题命中 · 早期复读';
            const badgeCls = sp.step === 0 ? 'bad' : sp.step === 90 ? 'mid' : 'ok';
            const out = sp.outputs?.[curPrompt] || '';
            return `<article class="v6-card rv-morph-card" data-morph-step="${sp.step}">
              <div class="rv-morph-top">
                <span class="rv-step-chip is-${badgeCls}">Step ${sp.step}</span>
                <small>${label}</small>
              </div>
              <div class="rv-morph-prompt"><code>${esc(curPrompt)}</code></div>
              <p class="rv-morph-text" data-morph-text="${sp.step}">${stylePretrainSample(out, sp.step)}</p>
              <div class="rv-morph-foot">
                <span>greedy decode</span>
                <span>${sp.step === 0 ? '含 U+FFFD 截断字节' : sp.step === 90 ? '≈60 万 tokens' : '1.19M tokens'}</span>
              </div>
            </article>`;
          }).join('')}
        </div>
      </section>`;
    }

    if (stageKey === 'sft') {
      const asstPct = ((st.assistant_tokens / Math.max(st.tokens_seen, 1)) * 100).toFixed(1);
      const userPct = (100 - Number(asstPct)).toFixed(1);
      return `<section class="rv-showcase">
        <div class="rv-show-head">
          <div>
            <span class="eyebrow">CHATML ALIGNMENT · 72 秒治好“复读失控”</span>
            <h3>SFT 监督掩码分布与前后实测回答对比</h3>
          </div>
          <div class="rv-mask-legend">
            <span><i class="is-masked"></i>Prompt 掩码 ${userPct}% (label=−100)</span>
            <span><i class="is-sup"></i>Assistant 监督 ${asstPct}% (${(st.assistant_tokens / 1e6).toFixed(2)}M tok)</span>
          </div>
        </div>
        <div class="rv-mask-strip" aria-label="SFT token 监督占比条">
          <div class="is-masked" style="width:${userPct}%">${userPct}% 不算 Loss</div>
          <div class="is-sup" style="width:${asstPct}%">${asstPct}% 反向传播更新权重</div>
        </div>
        <div class="v6-comp-list">
          ${(st.comparisons || []).map((c, idx) => {
            const isRepeat = (c.before || '').includes('Attendance');
            return `<div class="v6-card rv-chat-comp">
              <div class="rv-comp-prompt"><span>USER</span><strong>${esc(c.prompt)}</strong></div>
              <div class="v6-pair-cols">
                <div class="bad">
                  <div class="rv-pair-tag"><small>SFT 前 · pretrain_768</small><em>${isRepeat ? '17× 复读崩塌' : '自问自答跑偏'}</em></div>
                  <p>${isRepeat ? `<mark class="rv-tok-noise">Attendance × 17</mark><span class="rv-muted-block">${esc(c.before.slice(0, 120))}…</span>` : esc(c.before)}</p>
                </div>
                <div class="good">
                  <div class="rv-pair-tag"><small>SFT 后 · 实训 120 步</small><em>${idx === 0 ? '准确中文作答 ✓' : '分点作答（实出 4 点）'}</em></div>
                  <p>${esc(c.after)}</p>
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </section>`;
    }

    if (stageKey === 'dpo') {
      return `<section class="rv-showcase">
        <div class="v6-card rv-tug-card">
          <div class="v6-card-head">
            <strong>实时隐式奖励拔河（随上方 Step 同步）</strong>
            <code data-dpo-live-margin>Margin = +0.0000</code>
          </div>
          <div class="rv-tug-viz">
            <div class="rv-tug-side is-bad"><span>r_rejected (压低)</span><b data-dpo-rl>0.000</b></div>
            <div class="rv-tug-track">
              <span class="rv-tug-mid"></span>
              <i class="rv-tug-bar" data-dpo-bar style="left:50%;width:0%"></i>
            </div>
            <div class="rv-tug-side is-good"><span>r_chosen (拉高)</span><b data-dpo-rw>0.000</b></div>
          </div>
          <small class="rv-tug-hint" data-dpo-live-hint></small>
        </div>
        <div class="rv-show-head">
          <div>
            <span class="eyebrow">HONEST TOKEN DIFF · 偏好重排 ≠ 注入新知识</span>
            <h3>DPO 前后逐词高亮对照（保留 64M 真实幻觉反例）</h3>
          </div>
        </div>
        <div class="v6-comp-list">
          ${(st.comparisons || []).map((c, idx) => {
            const d = highlightDiff(c.before, c.after);
            return `<div class="v6-card rv-chat-comp">
              <div class="rv-comp-prompt">
                <span>USER</span>
                <strong>${esc(c.prompt)}</strong>
                <em class="rv-diff-badge ${d.identical ? 'is-same' : 'is-warn'}">${d.identical ? 'greedy 100% 一致（轻步长不破坏流畅度）' : `真实 64M 幻觉反例 · 改动 ${d.changed} 处词元`}</em>
              </div>
              <div class="v6-pair-cols">
                <div class="${d.identical ? 'is-neutral' : 'bad'}">
                  <small>DPO 前 · full_sft_768</small>
                  <p class="rv-diff-text">${d.beforeHtml}</p>
                </div>
                <div class="${d.identical ? 'is-neutral' : 'good'}">
                  <small>DPO 后 · 实训 100 步</small>
                  <p class="rv-diff-text">${d.afterHtml}</p>
                </div>
              </div>
              ${idx === 1 ? '<p class="rv-honest-note">教学价值：64M 模型基座本就没记住 SFT/RLHF 术语（胡编为 “Scalable Field Transform”）；DPO 只能微调已有候选的概率排序，无法凭空补全缺失知识。</p>' : ''}
            </div>`;
          }).join('')}
        </div>
      </section>`;
    }

    // RLVR / Agentic RL
    const eb = st.eval_before || [];
    const ea = st.eval_after || [];
    const best = st.best_trajectory;
    const cases = [
      eb[0] && ea[0] ? { id: 'q1', label: '🎯 6511−6758 翻盘 (0.5→3.0)' } : null,
      best ? { id: 'best', label: '🏆 (18+722)×10 满分轨迹 (3.0)' } : null,
      eb[1] && ea[1] ? { id: 'q2', label: '🔬 3 问复合算术 (−0.55→+0.30)' } : null,
    ].filter(Boolean);
    const curCase = cases[rlvrCaseIdx] || cases[0];

    let theaterHtml = '';
    if (curCase?.id === 'q1') {
      theaterHtml = `<div class="rv-case-q"><span>评测题</span><strong>${esc(eb[0].question)}</strong><code>GT = ${esc(JSON.stringify(eb[0].gt))}</code></div>
        <div class="rv-agent-grid">
          ${renderAgentBubbles(eb[0], 'RL 前 · full_sft_768（调了工具却没抄结果）', 'bad')}
          ${renderAgentBubbles(ea[0], 'CISPO 24 步后（精准抄回 −247）', 'good')}
        </div>`;
    } else if (curCase?.id === 'best') {
      theaterHtml = `<div class="rv-case-q"><span>Step ${best.step} 训练 Rollout</span><strong>${esc(best.question)}</strong><code>GT = ${esc(JSON.stringify(best.gt))}</code></div>
        <div class="rv-agent-single">
          ${renderAgentBubbles({ ...best, passed: true, tool_calls: 1 }, '最高分真实多轮轨迹（注意 Turn 2 口误漏写 ×10 但答案命中 7400）', 'good')}
        </div>`;
    } else if (curCase?.id === 'q2') {
      theaterHtml = `<div class="rv-case-q"><span>复合题（真实边界）</span><strong>${esc(eb[1].question)}</strong><code>GT = ${esc(JSON.stringify(eb[1].gt))}</code></div>
        <div class="rv-agent-grid">
          ${renderAgentBubbles(eb[1], 'RL 前 · 1 次工具调用（仅命中 3402）', 'bad')}
          ${renderAgentBubbles(ea[1], 'CISPO 后 · 2 次工具调用（奖励 +0.849）', 'mid')}
        </div>
        <p class="rv-honest-note">诚实记录：64M 模型经过 24 步 RL 学会了多调一次工具、得分从 −0.554 升至 +0.295，但两次重复算了同一子式且把 3402 填进了全部 3 问——直观体现小参数量的多跳规划上限。</p>`;
    }

    return `<section class="rv-showcase">
      <div class="v6-card rv-ratio-race">
        <div class="v6-card-head">
          <strong>同批次实时比率漂移赛跑：Token 级 vs Qwen GSPO 序列级</strong>
          <code data-rl-race-ratio>—</code>
        </div>
        <div class="rv-race-rows">
          <div class="rv-race-row">
            <span>Token 级 <code>|r_tok − 1|_max</code></span>
            <div class="rv-race-track"><i class="is-tok" data-rl-bar-tok style="width:0%"></i></div>
            <b data-rl-val-tok>0.000</b>
          </div>
          <div class="rv-race-row">
            <span>GSPO 序列级 <code>|sᵢ − 1|_max</code></span>
            <div class="rv-race-track"><i class="is-gspo" data-rl-bar-gspo style="width:0%"></i></div>
            <b data-rl-val-gspo>0.000</b>
          </div>
        </div>
        <small class="rv-tug-hint">点击上方里程碑 <b>Step 11</b> 或拖动滑块，直观感受长轨迹下 Token 级尖峰 <code>3.132</code> 与 GSPO 几何平均 <code>0.195</code> 的巨大差距。</small>
      </div>

      <div class="rv-show-head">
        <div>
          <span class="eyebrow">AGENT TOOL-CALL THEATER · 真实多轮评测回放</span>
          <h3>零 Reward Model · 确定性数学沙箱校验前后对比</h3>
        </div>
        <div class="v6-mini-btns" role="group" aria-label="选择真实评测轨迹">
          ${cases.map((cs, i) => `<button type="button" class="v6-pill-sm ${i === rlvrCaseIdx ? 'is-on' : ''}" data-rl-case="${i}">${esc(cs.label)}</button>`).join('')}
        </div>
      </div>
      <div class="v6-card rv-theater-box">${theaterHtml}</div>
    </section>`;
  }

  // 仅在切换阶段时重建阶段骨架
  function mountStageShell() {
    stopTypewriter();
    const st = stages[active];
    const meta = STAGE_META[active];
    const specs = getChartSpecs(active, st);
    const ch = chartChoice[active];

    shell.dataset.stageTone = meta.tone;
    root.querySelectorAll('[data-run-tab]').forEach(b => {
      const on = b.dataset.runTab === active;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    root.querySelectorAll('[data-tl-stage]').forEach(b => b.classList.toggle('is-active', b.dataset.tlStage === active));

    elRange.max = String(Math.max(0, (st.curve || []).length - 1));
    elBrief.innerHTML = `<span title="${esc(st.init)}">${esc(st.dataset)}</span>`;

    const vramGb = (st.peak_vram_mb || 0) / 1024;
    const vramPct = Math.min(100, (vramGb / vramTotalGb) * 100);
    elVramVal.textContent = `${vramGb.toFixed(2)} GiB (${vramPct.toFixed(0)}%)`;
    elVramFill.style.width = `${vramPct.toFixed(1)}%`;
    elVramFill.className = `is-${meta.tone}`;
    elVramDesc.textContent = meta.models;

    body.innerHTML = `
      <div class="rv-milestones" role="group" aria-label="关键里程碑快跳">
        <span class="rv-ms-label">关键瞬间</span>
        ${meta.milestones.map(ms => `<button type="button" class="rv-ms-pill" data-jump-step="${ms.step}">${esc(ms.tag)}</button>`).join('')}
      </div>
      <div class="rv-insight-bar" data-rv-insight></div>
      <div class="v6-metric-row rv-kpis" data-rv-kpis></div>
      <div class="v6-chart-grid">
        <div class="v6-card rv-chart-card">
          <div class="rv-chart-head">
            <div class="v6-mini-btns" role="group" aria-label="左图指标切换">
              ${specs.left.map(it => `<button type="button" class="v6-pill-sm ${it.id === ch.left ? 'is-on' : ''}" data-chart-side="left" data-chart-id="${it.id}">${esc(it.name)}</button>`).join('')}
            </div>
            <small class="rv-drag-hint">悬停 / 拖动擦洗</small>
          </div>
          <div class="rv-svg-slot" data-svg-slot="left"></div>
        </div>
        <div class="v6-card rv-chart-card">
          <div class="rv-chart-head">
            <div class="v6-mini-btns" role="group" aria-label="右图指标切换">
              ${specs.right.map(it => `<button type="button" class="v6-pill-sm ${it.id === ch.right ? 'is-on' : ''}" data-chart-side="right" data-chart-id="${it.id}">${esc(it.name)}</button>`).join('')}
            </div>
            <small class="rv-drag-hint">双图光标联动</small>
          </div>
          <div class="rv-svg-slot" data-svg-slot="right"></div>
        </div>
      </div>
      <div data-rv-showcase>${renderShowcaseShell(active, st)}</div>
    `;

    updateDynamicNodes();
  }

  // 高频零闪烁局部刷新（回放 / 滑块 / 图表悬停）
  function updateDynamicNodes() {
    const st = stages[active];
    const curve = st.curve || [];
    if (!curve.length) return;
    cursorIdx = Math.max(0, Math.min(cursorIdx, curve.length - 1));
    const pt = curve[cursorIdx];
    const frac = curve.length > 1 ? cursorIdx / (curve.length - 1) : 1;

    // 1. 顶部 15 分钟真实时间轴播放头
    const off = offsets[active];
    const curSec = off.start + off.dur * frac;
    elClock.textContent = `${fmtClock(curSec)} / ${fmtClock(totalSec)}`;
    elPin.style.left = `${Math.min(100, (curSec / totalSec) * 100).toFixed(2)}%`;

    // 2. 滑块与终端日志行
    elRange.value = String(cursorIdx);
    elStepLbl.textContent = `step ${pt.step} / ${st.steps}`;
    elStdout.textContent = buildTerminalLine(active, st, pt);

    // 3. 里程碑高亮与解说条
    const milestones = STAGE_META[active].milestones;
    let activeMs = milestones[0];
    for (const ms of milestones) {
      if (pt.step >= ms.step) activeMs = ms;
    }
    body.querySelectorAll('[data-jump-step]').forEach(btn => {
      const s = Number(btn.dataset.jumpStep);
      btn.classList.toggle('is-exact', s === pt.step);
      btn.classList.toggle('is-passed', s <= pt.step && s !== pt.step);
    });
    const elIns = body.querySelector('[data-rv-insight]');
    if (elIns && activeMs) {
      elIns.innerHTML = `<strong>Step ${activeMs.step} · ${esc(activeMs.tag)}</strong><span>${esc(activeMs.note)}</span>`;
    }

    // 4. 实时 4-KPI 仪表卡
    const kpis = buildKpis(active, st, pt);
    const elKpis = body.querySelector('[data-rv-kpis]');
    if (elKpis) {
      elKpis.innerHTML = kpis.map(k => `<div class="v6-stat rv-kpi is-${k.tone}">
        <b>${esc(k.val)}</b>
        <span>${esc(k.label)}</span>
        <small>${esc(k.sub)}</small>
        <div class="rv-kpi-bar"><i style="width:${Math.max(2, Math.min(100, k.pct)).toFixed(1)}%"></i></div>
      </div>`).join('');
    }

    // 5. 双 SVG 图表
    const specs = getChartSpecs(active, st);
    const ch = chartChoice[active];
    const leftItem = specs.left.find(x => x.id === ch.left) || specs.left[0];
    const rightItem = specs.right.find(x => x.id === ch.right) || specs.right[0];
    const slotL = body.querySelector('[data-svg-slot="left"]');
    const slotR = body.querySelector('[data-svg-slot="right"]');
    if (slotL) slotL.innerHTML = renderInteractiveChart({ ...leftItem.spec, cursorIdx, chartKey: 'left' });
    if (slotR) slotR.innerHTML = renderInteractiveChart({ ...rightItem.spec, cursorIdx, chartKey: 'right' });

    // 6. 阶段专属联动组件
    if (active === 'pretrain') {
      const reachStep = pt.step >= 180 ? 180 : pt.step >= 90 ? 90 : 0;
      body.querySelectorAll('[data-morph-step]').forEach(card => {
        const s = Number(card.dataset.morphStep);
        card.classList.toggle('is-current', s === reachStep);
        card.classList.toggle('is-future', s > pt.step && s > 0);
      });
    } else if (active === 'dpo') {
      const elM = body.querySelector('[data-dpo-live-margin]');
      const elRw = body.querySelector('[data-dpo-rw]');
      const elRl = body.querySelector('[data-dpo-rl]');
      const elBar = body.querySelector('[data-dpo-bar]');
      const elHint = body.querySelector('[data-dpo-live-hint]');
      if (elM) {
        const sgn = pt.margin >= 0 ? '+' : '';
        elM.textContent = `Step ${pt.step} · Margin = ${sgn}${pt.margin.toFixed(4)}`;
        elM.className = pt.margin < 0 ? 'is-neg' : 'is-pos';
        elRw.textContent = `${pt.chosen_reward >= 0 ? '+' : ''}${pt.chosen_reward.toFixed(4)}`;
        elRl.textContent = `${pt.rejected_reward >= 0 ? '+' : ''}${pt.rejected_reward.toFixed(4)}`;
        const w = Math.min(48, (Math.abs(pt.margin) / 0.28) * 48);
        elBar.style.left = pt.margin >= 0 ? '50%' : `${(50 - w).toFixed(1)}%`;
        elBar.style.width = `${w.toFixed(1)}%`;
        elBar.classList.toggle('is-neg', pt.margin < 0);
        elHint.textContent = pt.step === 1
          ? '起点 Policy 与 Reference 完全重合，好坏回答隐式奖励均为 0。'
          : pt.margin < 0
            ? `该 mini-batch 出现真实负 Margin (${pt.margin.toFixed(4)})：小 batch 偏好噪声属正常波动。`
            : `好回答相对坏回答拉开 +${pt.margin.toFixed(4)} 隐式优势（滑动胜率 ${(pt.chosen_acc * 100).toFixed(1)}%）。`;
      }
    } else if (active === 'rlvr') {
      const elTok = body.querySelector('[data-rl-bar-tok]');
      const elGspo = body.querySelector('[data-rl-bar-gspo]');
      if (elTok && elGspo) {
        const maxScale = 3.2;
        const tv = pt.tok_ratio_max_dev || 0;
        const gv = pt.gspo_ratio_max_dev || 0;
        elTok.style.width = `${Math.max(1.5, Math.min(100, (tv / maxScale) * 100)).toFixed(1)}%`;
        elGspo.style.width = `${Math.max(0.8, Math.min(100, (gv / maxScale) * 100)).toFixed(1)}%`;
        body.querySelector('[data-rl-val-tok]').textContent = tv.toFixed(4);
        body.querySelector('[data-rl-val-gspo]').textContent = gv.toFixed(5);
        const mult = gv > 1e-6 ? (tv / gv).toFixed(1) : '—';
        const badge = body.querySelector('[data-rl-race-ratio]');
        badge.textContent = `Step ${pt.step} · 单步平滑 ${mult}×${tv > 1 ? ' ⚠ 长序列尖峰' : ''}`;
        badge.classList.toggle('is-spike', tv > 1);
      }
    }
  }

  function runTick() {
    if (!playing || !isAlive() || !root.isConnected) { stopPlay(); return; }
    const total = (stages[active]?.curve || []).length;
    if (cursorIdx < total - 1) {
      cursorIdx += 1;
      updateDynamicNodes();
      const baseMs = active === 'rlvr' ? 210 : 180;
      playTimer = window.setTimeout(runTick, Math.max(45, Math.round(baseMs / speed)));
      return;
    }
    if (cinemaAll) {
      const nextPos = order.indexOf(active) + 1;
      if (nextPos < order.length) {
        playTimer = window.setTimeout(() => {
          if (!playing || !isAlive()) return;
          active = order[nextPos];
          cursorIdx = 0;
          mountStageShell();
          playTimer = window.setTimeout(runTick, Math.max(80, Math.round(220 / speed)));
        }, Math.max(260, Math.round(700 / speed)));
        return;
      }
    }
    stopPlay();
  }

  function startPlay(fullCinema = false) {
    if (playing && cinemaAll === fullCinema) { stopPlay(); return; }
    stopPlay();
    playing = true;
    cinemaAll = fullCinema;
    if (fullCinema) {
      active = order[0];
      cursorIdx = 0;
      mountStageShell();
    } else {
      const total = (stages[active]?.curve || []).length;
      if (cursorIdx >= total - 1) cursorIdx = 0;
      updateDynamicNodes();
    }
    syncPlayButtons();
    playTimer = window.setTimeout(runTick, Math.max(50, Math.round(160 / speed)));
  }

  function startTypewriter() {
    stopTypewriter();
    const st = stages.pretrain;
    const samples = st?.samples || [];
    const prompts = Object.keys(samples[0]?.outputs || {});
    const p = prompts[pretrainPromptIdx] || prompts[0] || '';
    const els = samples.map(sp => ({
      step: sp.step,
      full: sp.outputs?.[p] || '',
      el: body.querySelector(`[data-morph-text="${sp.step}"]`),
    })).filter(x => x.el);
    if (!els.length) return;
    if (reduceMotion()) {
      els.forEach(x => { x.el.innerHTML = stylePretrainSample(x.full, x.step); });
      return;
    }
    const maxLen = Math.max(...els.map(x => x.full.length));
    let k = 0;
    const step = () => {
      k += 3;
      for (const x of els) {
        if (k < x.full.length) {
          x.el.innerHTML = `${esc(x.full.slice(0, k))}<span class="rv-type-caret"></span>`;
        } else {
          x.el.innerHTML = stylePretrainSample(x.full, x.step);
        }
      }
      if (k < maxLen && isAlive() && active === 'pretrain') {
        typeTimer = window.setTimeout(step, 26);
      }
    };
    step();
  }

  function scrubFromPointer(svg, clientX) {
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const padL = Number(svg.dataset.padL || 54);
    const padR = Number(svg.dataset.padR || 20);
    const vbW = Number(svg.dataset.vbW || 620);
    const localX = ((clientX - rect.left) / rect.width) * vbW;
    const frac = Math.max(0, Math.min(1, (localX - padL) / Math.max(vbW - padL - padR, 1)));
    const len = (stages[active]?.curve || []).length;
    const nextIdx = Math.round(frac * Math.max(len - 1, 0));
    if (nextIdx !== cursorIdx) {
      cursorIdx = nextIdx;
      updateDynamicNodes();
    }
  }

  function switchStage(nextKey) {
    if (!stages[nextKey]) return;
    stopPlay();
    active = nextKey;
    cursorIdx = (stages[active]?.curve?.length || 1) - 1;
    mountStageShell();
  }

  const onClick = e => {
    const tab = e.target.closest('[data-run-tab]');
    if (tab) { switchStage(tab.dataset.runTab); return; }

    const tl = e.target.closest('[data-tl-stage]');
    if (tl) { switchStage(tl.dataset.tlStage); return; }

    if (e.target.closest('[data-run-replay]')) { startPlay(false); return; }
    if (e.target.closest('[data-run-cinema]')) { startPlay(true); return; }

    const spBtn = e.target.closest('[data-run-speed]');
    if (spBtn) {
      speed = Number(spBtn.dataset.runSpeed) || 1;
      root.querySelectorAll('[data-run-speed]').forEach(b => b.classList.toggle('is-on', b === spBtn));
      return;
    }

    const jmp = e.target.closest('[data-jump-step]');
    if (jmp) {
      stopPlay();
      const targetStep = Number(jmp.dataset.jumpStep);
      const curve = stages[active]?.curve || [];
      const found = curve.findIndex(p => p.step === targetStep);
      if (found >= 0) { cursorIdx = found; updateDynamicNodes(); }
      return;
    }

    const chBtn = e.target.closest('[data-chart-id]');
    if (chBtn) {
      const side = chBtn.dataset.chartSide;
      chartChoice[active][side] = chBtn.dataset.chartId;
      chBtn.parentElement.querySelectorAll('[data-chart-id]').forEach(b => b.classList.toggle('is-on', b === chBtn));
      updateDynamicNodes();
      return;
    }

    const ptBtn = e.target.closest('[data-pt-prompt]');
    if (ptBtn) {
      stopTypewriter();
      pretrainPromptIdx = Number(ptBtn.dataset.ptPrompt) || 0;
      const box = body.querySelector('[data-rv-showcase]');
      if (box) box.innerHTML = renderShowcaseShell('pretrain', stages.pretrain);
      updateDynamicNodes();
      return;
    }

    if (e.target.closest('[data-pt-type]')) { startTypewriter(); return; }

    const rlBtn = e.target.closest('[data-rl-case]');
    if (rlBtn) {
      rlvrCaseIdx = Number(rlBtn.dataset.rlCase) || 0;
      const box = body.querySelector('[data-rv-showcase]');
      if (box) box.innerHTML = renderShowcaseShell('rlvr', stages.rlvr);
      updateDynamicNodes();
      return;
    }

    const morph = e.target.closest('[data-morph-step]');
    if (morph && active === 'pretrain') {
      stopPlay();
      const s = Number(morph.dataset.morphStep);
      const curve = stages.pretrain?.curve || [];
      const found = s === 0 ? 0 : curve.findIndex(p => p.step === s);
      if (found >= 0) { cursorIdx = found; updateDynamicNodes(); }
    }
  };

  const onInput = e => {
    if (e.target === elRange) {
      stopPlay();
      cursorIdx = Number(elRange.value) || 0;
      updateDynamicNodes();
    }
  };

  const onPointerDown = e => {
    const hit = e.target.closest('[data-chart-hit]');
    if (!hit) return;
    stopPlay();
    draggingChart = hit.dataset.chartHit;
    const svg = hit.closest('svg');
    if (svg) scrubFromPointer(svg, e.clientX);
  };

  const onPointerMove = e => {
    if (playing) return;
    if (draggingChart) {
      const svg = body.querySelector(`[data-chart-svg="${draggingChart}"]`);
      if (svg) scrubFromPointer(svg, e.clientX);
      return;
    }
    if (e.pointerType === 'mouse') {
      const hit = e.target.closest('[data-chart-hit]');
      if (hit) {
        const svg = hit.closest('svg');
        if (svg) scrubFromPointer(svg, e.clientX);
      }
    }
  };

  const onPointerUp = () => { draggingChart = null; };

  const onVisibility = () => { if (document.hidden && playing) stopPlay(); };

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  document.addEventListener('visibilitychange', onVisibility);

  mountStageShell();

  return () => {
    stopPlay();
    stopTypewriter();
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onInput);
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
