// V10.0 新增四台工业进阶瑞士铜版全景 SVG 交互仪器：
//   Lab 20 · FIG. L20 — GPU Roofline 与 FlashAttention Tiling 仪（SRAM 分块 + Online Softmax + 屋顶线）
//   Lab 21 · FIG. L21 — ZeRO / FSDP 与 3D / EP 分布式切分仪（单卡显存分片 + 集合通信脉冲）
//   Lab 22 · FIG. L22 — Chinchilla Scaling Law 与数据配比仪（IsoFLOPs 曲线 + 7 级清洗漏斗）
//   Lab 23 · FIG. L23 — 投机解码（Draft+Verify）与 PD 分离调度仪（无损接受率 + 迭代级调度时间线）
// 零内联事件（严格 CSP 兼容），零生僻 Unicode 下标字符，共享 src/svg-plate.js。

import {
  nextPlateUid, esc, clamp, reduceMotion,
  plateDefs, plateChrome, plateWrap, createPulseRunner,
} from './svg-plate.js';

// =========================================================================
// LAB 20 · FIG. L20 — GPU Roofline 与 FlashAttention Tiling 仪
// =========================================================================
const GPU_ROOF_SPECS = [
  { id: 'h100', name: 'H100 SXM',  tflops: 989, bw: 3.35, sram: '50 MB L2 / 256 KB SM', note: 'BF16 稠密 Tensor Core（官方规格）' },
  { id: 'a100', name: 'A100 SXM',  tflops: 312, bw: 2.04, sram: '40 MB L2 / 192 KB SM', note: 'BF16 稠密 Tensor Core（官方规格）' },
  { id: '4090', name: 'RTX 4090',  tflops: 165, bw: 1.01, sram: '72 MB L2 / 128 KB SM', note: 'BF16 FP32累加稠密（FP16累加为 330 TF）' },
  { id: 't4',   name: 'Tesla T4',  tflops: 65,  bw: 0.32, sram: '4 MB L2 / 64 KB SM',   note: 'FP16 Tensor Core（Colab 免费卡）' },
];

// 4x4 因果下三角分块执行序列（跳过 j > i）
const FA_TILES = [];
for (let i = 0; i < 4; i += 1) {
  for (let j = 0; j <= i; j += 1) {
    FA_TILES.push({ i, j });
  }
}
// 第 i=3 行（最后一块 Q）4 块教学打分峰值，用于真实 Online Softmax 重标定演示
const FA_ROW_SCORES = [
  [1.2, 0.4],
  [2.4, 1.1],
  [0.8, 1.9],
  [3.1, 2.2],
];

export function mountFlashAttnLab(container) {
  const uid = nextPlateUid('fa');
  let mode = 'tiling'; // 'tiling' | 'roofline'
  let tileIdx = 6;     // 0..9 (6 => Q[3], K[0])
  let seqLen = 32768;
  let gpuId = 'h100';
  let batchSize = 8;
  let playing = false;
  let playFloat = tileIdx;
  let lastTs = 0;
  let playRaf = 0;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="flash-attn">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="视图切换">
        <button type="button" role="tab" data-fa-mode="tiling" aria-selected="true">FlashAttention 分块</button>
        <button type="button" role="tab" data-fa-mode="roofline" aria-selected="false">GPU Roofline 屋顶线</button>
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" data-fa-seq-group role="group" aria-label="序列长度 N">
          <button type="button" data-fa-seq="2048" aria-pressed="false">2K</button>
          <button type="button" data-fa-seq="8192" aria-pressed="false">8K</button>
          <button type="button" data-fa-seq="32768" aria-pressed="true">32K</button>
          <button type="button" data-fa-seq="131072" aria-pressed="false">128K</button>
        </div>
        <div class="inst-seg" data-fa-gpu-group role="group" aria-label="GPU 型号" hidden>
          ${GPU_ROOF_SPECS.map(g => `<button type="button" data-fa-gpu="${g.id}" aria-pressed="${g.id === gpuId}">${g.name}</button>`).join('')}
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="FlashAttention SRAM 分块与 GPU Roofline 屋顶线全景图"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group" data-fa-tiling-ctrl>
        <button type="button" class="lp-btn is-primary" data-fa-play>▶ 步进分块</button>
        <button type="button" class="lp-btn" data-fa-step="-1">← 上一块</button>
        <button type="button" class="lp-btn" data-fa-step="1">下一块 →</button>
        <span class="inst-micro-note" data-fa-step-tag>块 7 / 10</span>
      </div>
      <label class="inst-temp-ctrl" data-fa-roof-ctrl hidden>
        <span>Decode Batch B</span>
        <input type="range" min="0" max="8" step="1" value="3" data-fa-batch />
        <strong data-fa-batch-val>B = 8</strong>
      </label>
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">硬件规格源自 NVIDIA 官方白皮书（BF16/FP16 稠密）；Online Softmax 数值为精确浮点实时计算；HBM 读写量按 <code>H=32, d=128, FP16</code> 单层计算（<code>M=192KB</code> 片上 SRAM）。</span>
      <span class="inst-foot-links"><a href="#/read/c-07-1">§7.1 硬件与 FlashAttention 推导 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const captionEl = container.querySelector('[data-caption]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const seqGroup = container.querySelector('[data-fa-seq-group]');
  const gpuGroup = container.querySelector('[data-fa-gpu-group]');
  const tilingCtrl = container.querySelector('[data-fa-tiling-ctrl]');
  const roofCtrl = container.querySelector('[data-fa-roof-ctrl]');
  const playBtn = container.querySelector('[data-fa-play]');
  const stepTag = container.querySelector('[data-fa-step-tag]');
  const batchSlider = container.querySelector('[data-fa-batch]');
  const batchVal = container.querySelector('[data-fa-batch-val]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function computeOnlineRow(curJ) {
    let m = -Infinity;
    let l = 0;
    let prevM = -Infinity;
    let rescale = 1;
    for (let j = 0; j <= curJ; j += 1) {
      const vals = FA_ROW_SCORES[j];
      const blockMax = Math.max(...vals);
      prevM = m;
      const newM = Math.max(m, blockMax);
      rescale = prevM === -Infinity ? 0 : Math.exp(prevM - newM);
      const blockSum = vals.reduce((s, v) => s + Math.exp(v - newM), 0);
      l = l * rescale + blockSum;
      m = newM;
    }
    return { m, prevM, rescale, l, blockMax: Math.max(...FA_ROW_SCORES[curJ]) };
  }

  function drawTiling() {
    const W = 1200, H = 420;
    const cur = FA_TILES[tileIdx];
    const gx = 54, gy = 98, cell = 46, gap = 6;

    // 4x4 Causal Tile Matrix
    let gridSvg = '';
    for (let i = 0; i < 4; i += 1) {
      gridSvg += `<text x="${gx - 12}" y="${gy + i * (cell + gap) + 27}" text-anchor="end" class="inst-micro-accent" style="font-size:9px">Q[${i}]</text>`;
      gridSvg += `<text x="${gx + i * (cell + gap) + cell / 2}" y="${gy - 10}" text-anchor="middle" class="inst-micro-muted" style="font-size:9px">K/V[${i}]</text>`;
      for (let j = 0; j < 4; j += 1) {
        const x = gx + j * (cell + gap);
        const y = gy + i * (cell + gap);
        const isUpper = j > i;
        const idx = FA_TILES.findIndex(t => t.i === i && t.j === j);
        const isActive = i === cur.i && j === cur.j;
        const isDone = !isUpper && idx < tileIdx;
        if (isUpper) {
          gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="url(#${uid}-hatch)" stroke="var(--rule)" />
            <text x="${x + cell / 2}" y="${y + 26}" text-anchor="middle" class="inst-micro-muted" style="font-size:8px">跳过</text>`;
        } else {
          const cls = isActive ? 'lp-die-accent lp-is-active' : (isDone ? 'lp-die-ok' : 'lp-die-muted');
          gridSvg += `<g class="inst-clickable" data-fa-pick="${idx}">
            <rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" class="${cls}" />
            <text x="${x + cell / 2}" y="${y + 21}" text-anchor="middle" class="${isActive ? 'inst-micro-accent' : (isDone ? 'inst-micro-ok' : 'inst-micro-muted')}" style="font-size:8.6px;font-weight:700">(${i},${j})</text>
            <text x="${x + cell / 2}" y="${y + 34}" text-anchor="middle" class="inst-micro-muted" style="font-size:7.6px">${isActive ? '计算中' : (isDone ? '已归约' : '待加载')}</text>
          </g>`;
        }
      }
    }

    // Center: HBM <-> SRAM Dataflow + Online Softmax live state
    const os = computeOnlineRow(cur.j);
    const prevMStr = os.prevM === -Infinity ? '-inf' : os.prevM.toFixed(1);
    const rescaleStr = os.prevM === -Infinity ? '0.000' : os.rescale.toFixed(3);

    // Right: Exact HBM Memory I/O comparison (H=32, d=128, FP16 = 2B)
    const heads = 32, d = 128, bpe = 2;
    // Standard: read Q,K (2*H*N*d) + write S (H*N^2) + read S + write P (2*H*N^2) + read P,V (H*N^2 + H*N*d) + write O (H*N*d) = 4*H*N^2 + 4*H*N*d elems
    const stdBytes = (4 * heads * seqLen * seqLen + 4 * heads * seqLen * d) * bpe;
    // FlashAttention-2 with Bc=64, Br=128: Q read once, O write once, K/V read ceil(N/Br) times (half due to causal!)
    const tr = Math.ceil(seqLen / 128);
    const faBytes = (2 * heads * seqLen * d + heads * seqLen * d * tr) * bpe;
    const stdGiB = stdBytes / (1024 ** 3);
    const faGiB = faBytes / (1024 ** 3);
    const ratio = stdBytes / faBytes;
    const fmtSize = g => (g >= 1 ? `${g.toFixed(2)} GiB` : `${(g * 1024).toFixed(1)} MiB`);
    const barMaxW = 290;
    const faBarW = Math.max(10, (faGiB / stdGiB) * barMaxW);
    const matGiB = (heads * seqLen * seqLen * bpe) / (1024 ** 3);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L20A', 'FLASHATTENTION-2 TILING · ON-CHIP SRAM & ONLINE SOFTMAX', { dividers: [316, 796], divTop: 64, divBot: 368, rightTag: `因果跳过 6/16 块 · 步 ${tileIdx + 1}/10` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">外循环 Q / 内循环 K,V <tspan class="inst-col-sub">(点击任意块)</tspan></text>
      <text x="336" y="54" class="inst-col-no">02</text><text x="356" y="54" class="inst-col-title">HBM ↔ SRAM 零落地流 <tspan class="inst-col-sub">(192 KB/SM)</tspan></text>
      <text x="816" y="54" class="inst-col-no">03</text><text x="836" y="54" class="inst-col-title">单层 HBM 读写量 <tspan class="inst-col-sub">(N = ${(seqLen / 1024).toFixed(0)}K)</tspan></text>

      ${gridSvg}
      <text x="54" y="324" class="inst-micro-muted" style="font-size:8.6px">当前外层驻留：Q[${cur.i}] · 扫过 K[${cur.j}], V[${cur.j}]</text>
      <text x="54" y="342" class="inst-micro-ok" style="font-size:8.4px">斜纹上三角 j &gt; i 零计算，直接提速 ~2×</text>

      <!-- HBM block -->
      <rect x="338" y="88" width="132" height="196" rx="3" class="lp-die-muted" />
      <text x="404" y="109" text-anchor="middle" class="inst-col-title" style="font-size:10.5px">HBM 显存</text>
      <text x="404" y="123" text-anchor="middle" class="inst-micro-muted" style="font-size:8px">80 GiB · ~3.35 TB/s</text>
      <rect x="354" y="138" width="100" height="32" rx="2" class="lp-die-accent" />
      <text x="404" y="158" text-anchor="middle" class="inst-micro-accent" style="font-size:9px;font-weight:700">Q[${cur.i}] 读入 1 次</text>
      <rect x="354" y="182" width="100" height="32" rx="2" class="lp-die-warm" />
      <text x="404" y="202" text-anchor="middle" class="inst-micro-warm-bold" style="font-size:9px">K[${cur.j}], V[${cur.j}] 流式</text>
      <rect x="354" y="226" width="100" height="32" rx="2" class="lp-die-ok" />
      <text x="404" y="246" text-anchor="middle" class="inst-micro-ok-bold" style="font-size:9px">O[${cur.i}] 写回 1 次</text>

      <!-- Wires HBM <-> SRAM -->
      <path d="M 470 154 L 542 154" fill="none" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.55" data-p-r="2.4" />
      <path d="M 470 198 L 542 198" fill="none" stroke="var(--accent-warm)" stroke-width="1.6" marker-end="url(#${uid}-arr-warm)" data-pulse="warm" data-p-speed="0.72" data-p-r="2.4" />
      <path d="M 542 242 L 470 242" fill="none" stroke="var(--accent-ok)" stroke-width="${cur.j === cur.i ? 2.1 : 1}" stroke-dasharray="${cur.j === cur.i ? 'none' : '3 3'}" marker-end="url(#${uid}-arr-ok)" ${cur.j === cur.i ? 'data-pulse="ok" data-p-speed="0.62" data-p-r="2.5"' : ''} />
      <text x="506" y="146" text-anchor="middle" class="inst-micro-accent" style="font-size:7.4px">加载</text>
      <text x="506" y="190" text-anchor="middle" class="inst-micro-warm" style="font-size:7.4px">分块</text>
      <text x="506" y="257" text-anchor="middle" class="inst-micro-ok" style="font-size:7.4px">${cur.j === cur.i ? '行末写回' : '暂不落盘'}</text>

      <!-- SRAM chip -->
      <rect x="546" y="88" width="228" height="196" rx="3" class="lp-die-ok" />
      <text x="660" y="109" text-anchor="middle" class="inst-col-title" style="font-size:10.5px">片上 SRAM + 寄存器</text>
      <text x="660" y="123" text-anchor="middle" class="inst-micro-ok" style="font-size:8px">~19–33 TB/s（快 ~10×）</text>
      <rect x="562" y="138" width="196" height="36" rx="2" fill="var(--surface)" stroke="var(--accent)" />
      <text x="660" y="153" text-anchor="middle" class="inst-micro-accent" style="font-size:8.6px;font-weight:700">S_ij = Q[${cur.i}] · K[${cur.j}]ᵀ ÷ √d</text>
      <text x="660" y="167" text-anchor="middle" class="inst-micro-muted" style="font-size:7.8px">绝不写回 HBM！直接就地算 exp()</text>

      <rect x="562" y="186" width="196" height="44" rx="2" fill="var(--surface)" stroke="var(--accent-warm)" />
      <text x="660" y="202" text-anchor="middle" class="inst-micro-warm-bold" style="font-size:8.6px">Online Softmax 重标定</text>
      <text x="660" y="216" text-anchor="middle" class="inst-micro-muted" style="font-size:7.8px">m: ${prevMStr} → ${os.m.toFixed(1)} · α=exp(Δm)=${rescaleStr}</text>

      <rect x="562" y="242" width="196" height="28" rx="2" fill="var(--surface)" stroke="var(--accent-ok)" />
      <text x="660" y="260" text-anchor="middle" class="inst-micro-ok-bold" style="font-size:8.5px">O = α·O_old + P_ij·V[${cur.j}] · l=${os.l.toFixed(2)}</text>

      <!-- Online softmax formula strip -->
      <rect x="338" y="302" width="436" height="50" rx="2.5" fill="var(--surface-subtle)" stroke="var(--rule-strong)" />
      <text x="352" y="321" class="inst-micro-accent" style="font-size:8.6px;font-weight:700">为什么不读完一整行也能算精确 Softmax？</text>
      <text x="352" y="339" class="inst-micro-muted" style="font-size:8.2px">每遇新最大值 m_new，把旧累加和 l_old 与输出 O_old 同乘 exp(m_old − m_new) 即可无损校正！</text>

      <!-- Right: HBM I/O bar comparison -->
      <text x="822" y="106" class="inst-micro-warm-bold" style="font-size:9px">标准 Attention（S, P 反复落地 HBM）</text>
      <rect x="822" y="114" width="${barMaxW}" height="24" rx="2" fill="var(--accent-warm-soft)" stroke="var(--accent-warm)" />
      <text x="832" y="130" class="inst-micro-warm-bold" style="font-size:9px">${fmtSize(stdGiB)}</text>

      <text x="822" y="166" class="inst-micro-ok-bold" style="font-size:9px">FlashAttention-2（零 N×N 矩阵落地）</text>
      <rect x="822" y="174" width="${barMaxW}" height="24" rx="2" fill="var(--surface-subtle)" stroke="var(--rule)" />
      <rect x="822" y="174" width="${faBarW.toFixed(1)}" height="24" rx="2" fill="var(--accent-ok)" />
      <text x="${Math.min(1090, 822 + faBarW + 8).toFixed(1)}" y="190" class="inst-micro-ok-bold" style="font-size:9px">${fmtSize(faGiB)}</text>

      <rect x="822" y="218" width="336" height="62" rx="3" class="lp-die-accent" />
      <text x="838" y="241" class="inst-micro-muted" style="font-size:8.4px">HBM 访存削减倍数</text>
      <text x="838" y="266" class="inst-col-title" style="font-size:21px;fill:var(--accent)">${ratio.toFixed(1)}×</text>
      <line x1="964" y1="228" x2="964" y2="270" stroke="var(--accent-border)" stroke-dasharray="2 2" />
      <text x="980" y="241" class="inst-micro-muted" style="font-size:8.4px">省下的 N×N 峰值显存</text>
      <text x="980" y="264" class="inst-col-title" style="font-size:16px;fill:var(--accent-ok)">${fmtSize(matGiB)}</text>

      <text x="822" y="308" class="inst-micro-muted" style="font-size:8.2px">• 反向传播只存 O 与 logsumexp (L = m + ln l)</text>
      <text x="822" y="326" class="inst-micro-muted" style="font-size:8.2px">• 反向按块重算 P_ij：多算一点 FLOPs 换极低 HBM 带宽</text>
      <text x="822" y="344" class="inst-micro-muted" style="font-size:8.2px">• N 越大优势越夸张：128K 单层即可省 1024 GiB S 矩阵</text>

      <line x1="34" y1="378" x2="1166" y2="378" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="34" y="397" class="inst-micro-muted" style="font-size:8.4px">核心口诀：FlashAttention 不是近似算法（数学精确等价），它靠「算子融合 + 分块驻留 SRAM + Online Softmax」消灭了 N×N 显存墙。</text>`;

    stepTag.textContent = `块 ${tileIdx + 1} / ${FA_TILES.length} · (Q[${cur.i}], K[${cur.j}])`;
    captionEl.innerHTML = cur.j === cur.i
      ? `<strong>行末收尾：</strong><code>Q[${cur.i}]</code> 已扫完全部可见 <code>K/V[0..${cur.i}]</code>，将 <code>O[${cur.i}] ÷ ${os.l.toFixed(2)}</code> <strong>一次性写回 HBM</strong>！`
      : `<code>Q[${cur.i}]</code> 驻留 SRAM，流式读入 <code>K/V[${cur.j}]</code>，局部 <code>S_ij</code> <strong>不写回 HBM</strong>，直接乘重标定系数 <code>α = ${rescaleStr}</code> 累加。`;
  }

  function drawRoofline() {
    const W = 1200, H = 420;
    const g = GPU_ROOF_SPECS.find(x => x.id === gpuId) || GPU_ROOF_SPECS[0];
    const ridge = g.tflops / g.bw; // FLOP/Byte (TF / (TB/s) = FLOP/B)

    // Log-log plot box (extra headroom above H100 989 TFLOPS)
    const px = 96, py = 92, pw = 660, ph = 242;
    const minLogX = Math.log10(0.5), maxLogX = Math.log10(2048);
    const minLogY = Math.log10(0.8), maxLogY = Math.log10(3000);
    const toX = v => px + ((Math.log10(clamp(v, 0.5, 2048)) - minLogX) / (maxLogX - minLogX)) * pw;
    const toY = v => py + ph - ((Math.log10(clamp(v, 0.8, 3000)) - minLogY) / (maxLogY - minLogY)) * ph;

    const xTicks = [1, 4, 16, 64, 256, 1024];
    const yTicks = [1, 10, 100, 1000];
    const gridLines = [
      ...xTicks.map(v => {
        const x = toX(v);
        return `<line x1="${x.toFixed(1)}" y1="${py}" x2="${x.toFixed(1)}" y2="${py + ph}" stroke="var(--rule)" stroke-dasharray="2 3" />
          <text x="${x.toFixed(1)}" y="${py + ph + 16}" text-anchor="middle" class="inst-micro-muted" style="font-size:8.4px">${v}</text>`;
      }),
      ...yTicks.map(v => {
        const y = toY(v);
        return `<line x1="${px}" y1="${y.toFixed(1)}" x2="${px + pw}" y2="${y.toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
          <text x="${px - 10}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="inst-micro-muted" style="font-size:8.4px">${v}</text>`;
      }),
    ].join('');

    // Ghost rooflines for other GPUs
    const ghostLines = GPU_ROOF_SPECS.filter(o => o.id !== g.id).map(o => {
      const r = o.tflops / o.bw;
      const d = `M ${toX(0.5).toFixed(1)} ${toY(0.5 * o.bw).toFixed(1)} L ${toX(r).toFixed(1)} ${toY(o.tflops).toFixed(1)} L ${toX(2048).toFixed(1)} ${toY(o.tflops).toFixed(1)}`;
      return `<path d="${d}" fill="none" stroke="var(--rule-strong)" stroke-width="1" stroke-dasharray="3 3" opacity="0.6" />
        <text x="${(toX(1950)).toFixed(1)}" y="${(toY(o.tflops) - 4).toFixed(1)}" text-anchor="end" class="inst-micro-muted" style="font-size:7.6px;opacity:0.75">${o.name}</text>`;
    }).join('');

    // Active GPU roofline
    const rx = toX(ridge), ry = toY(g.tflops);
    const roofD = `M ${toX(0.5).toFixed(1)} ${toY(0.5 * g.bw).toFixed(1)} L ${rx.toFixed(1)} ${ry.toFixed(1)} L ${toX(2048).toFixed(1)} ${ry.toFixed(1)}`;
    const areaD = `${roofD} L ${toX(2048).toFixed(1)} ${py + ph} L ${toX(0.5).toFixed(1)} ${py + ph} Z`;

    // Decode point: for BF16 linear [B, D] x [D, D], FLOPs=2BD^2, Bytes≈2D^2 + 4BD => I ≈ B / (1 + 2B/D), D=4096
    const decI = batchSize / (1 + (2 * batchSize) / 4096);
    const decPerf = Math.min(g.tflops, decI * g.bw);
    const decUtil = (decPerf / g.tflops) * 100;
    const decIsMem = decI < ridge;

    // Prefill point: S=2048 tokens => I ≈ 2048 / (1 + 4096/4096) = 1024 FLOP/B (capped at compute roof!)
    const preI = 1024;
    const prePerf = Math.min(g.tflops, preI * g.bw);

    const dx = toX(decI), dy = toY(decPerf);
    const prx = toX(preI), pry = toY(prePerf);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L20B', 'GPU ROOFLINE MODEL · MEMORY-BOUND VS COMPUTE-BOUND', { dividers: [792], divTop: 64, divBot: 368, rightTag: `${g.name} · 拐点 I* = ${ridge.toFixed(0)} FLOP/B` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">双对数 Roofline 屋顶线 <tspan class="inst-col-sub">(BF16/FP16 Linear, D=4096)</tspan></text>
      <text x="812" y="54" class="inst-col-no">02</text><text x="832" y="54" class="inst-col-title">实算瓶颈诊断 <tspan class="inst-col-sub">(${g.name})</tspan></text>

      <!-- Shaded regions (labels anchored cleanly above top border to avoid GPU roof collisions) -->
      <rect x="${px}" y="${py}" width="${(rx - px).toFixed(1)}" height="${ph}" fill="var(--accent-warm)" opacity="0.045" />
      <rect x="${rx.toFixed(1)}" y="${py}" width="${(px + pw - rx).toFixed(1)}" height="${ph}" fill="var(--accent-ok)" opacity="0.045" />
      <text x="${px + 6}" y="${py - 9}" class="inst-micro-warm" style="font-size:8.2px;font-weight:700">← 访存带宽受限区 (Memory-Bound)</text>
      <text x="${px + pw - 6}" y="${py - 9}" text-anchor="end" class="inst-micro-ok" style="font-size:8.2px;font-weight:700">算力受限区 (Compute-Bound) →</text>

      ${gridLines}
      <line x1="${px}" y1="${py}" x2="${px}" y2="${py + ph}" stroke="var(--ink)" stroke-width="1.2" />
      <line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="var(--ink)" stroke-width="1.2" />
      ${ghostLines}
      <path d="${areaD}" fill="url(#${uid}-area-accent)" />
      <path d="${roofD}" fill="none" stroke="var(--accent)" stroke-width="2.4" data-pulse="accent" data-p-speed="0.32" data-p-r="2.6" />

      <!-- Ridge vertical marker -->
      <line x1="${rx.toFixed(1)}" y1="${ry.toFixed(1)}" x2="${rx.toFixed(1)}" y2="${py + ph}" stroke="var(--accent)" stroke-dasharray="4 3" opacity="0.7" />
      <circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="4" fill="var(--accent)" />
      <text x="${rx.toFixed(1)}" y="${(ry - 10).toFixed(1)}" text-anchor="middle" class="inst-micro-accent" style="font-size:8.5px;font-weight:700">拐点 I* = ${ridge.toFixed(0)}</text>

      <!-- Decode marker -->
      <line x1="${dx.toFixed(1)}" y1="${dy.toFixed(1)}" x2="${dx.toFixed(1)}" y2="${py + ph}" stroke="var(--accent-warm)" stroke-dasharray="2 2" />
      <circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="6.5" fill="var(--accent-warm)" stroke="var(--bg)" stroke-width="1.8" />
      <text x="${(dx + (decI > 180 ? -12 : 12)).toFixed(1)}" y="${(dy + (decIsMem ? 18 : 20)).toFixed(1)}" text-anchor="${decI > 180 ? 'end' : 'start'}" class="inst-micro-warm-bold" style="font-size:9px">Decode (B=${batchSize}) · ${decPerf.toFixed(1)} TF</text>

      <!-- Prefill marker -->
      <circle cx="${prx.toFixed(1)}" cy="${pry.toFixed(1)}" r="6.5" fill="var(--accent-ok)" stroke="var(--bg)" stroke-width="1.8" />
      <text x="${(prx - 10).toFixed(1)}" y="${(pry + 20).toFixed(1)}" text-anchor="end" class="inst-micro-ok-bold" style="font-size:9px">Prefill (S=2K) · ${prePerf.toFixed(0)} TF</text>

      <text x="${px + pw / 2}" y="${py + ph + 34}" text-anchor="middle" class="inst-micro-muted" style="font-size:8.8px">算术强度 Arithmetic Intensity  I = FLOPs ÷ Bytes  (对数坐标)</text>
      <text x="42" y="${py + ph / 2}" text-anchor="middle" transform="rotate(-90 42 ${py + ph / 2})" class="inst-micro-muted" style="font-size:8.8px">可达算力 TFLOPS (对数)</text>

      <!-- Right readout cards -->
      <rect x="814" y="88" width="346" height="72" rx="3" class="lp-die-warm" />
      <text x="830" y="109" class="inst-micro-warm-bold" style="font-size:9px">DECODE 阶段（Batch = ${batchSize}）</text>
      <text x="830" y="136" class="inst-col-title" style="font-size:21px;fill:var(--accent-warm)">${decUtil.toFixed(1)}% <tspan style="font-size:10px;fill:var(--muted)">算力利用率</tspan></text>
      <text x="830" y="152" class="inst-micro-muted" style="font-size:8px">I = ${decI.toFixed(1)} FLOP/B · ${decIsMem ? '卡在 HBM 带宽！增大 Batch 几乎免费' : '已越过拐点，进入算力饱和区'}</text>

      <rect x="814" y="172" width="346" height="66" rx="3" class="lp-die-ok" />
      <text x="830" y="193" class="inst-micro-ok-bold" style="font-size:9px">PREFILL 阶段（S = 2,048 tokens）</text>
      <text x="830" y="218" class="inst-col-title" style="font-size:20px;fill:var(--accent-ok)">100% <tspan style="font-size:10px;fill:var(--muted)">理论屋顶 (${prePerf.toFixed(0)} TFLOPS)</tspan></text>
      <text x="830" y="232" class="inst-micro-muted" style="font-size:8px">I ≈ 1,024 FLOP/B &gt;&gt; I* · 读一次权重算 2K 个词</text>

      <rect x="814" y="252" width="346" height="90" rx="3" fill="var(--surface-subtle)" stroke="var(--rule-strong)" />
      <text x="830" y="272" class="inst-micro-accent" style="font-size:8.8px;font-weight:700">${g.name} 关键参数</text>
      <text x="830" y="290" class="inst-micro-muted" style="font-size:8.2px">• 峰值算力：${g.tflops} TFLOPS</text>
      <text x="830" y="306" class="inst-micro-muted" style="font-size:8.2px">• HBM 带宽：${g.bw.toFixed(2)} TB/s</text>
      <text x="830" y="322" class="inst-micro-muted" style="font-size:8.2px">• 拐点：${g.tflops} ÷ ${g.bw.toFixed(2)} = ${ridge.toFixed(1)} FLOP/B</text>
      <text x="830" y="336" class="inst-micro-muted" style="font-size:7.6px">${esc(g.note)}</text>

      <line x1="34" y1="378" x2="1166" y2="378" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="34" y="397" class="inst-micro-muted" style="font-size:8.4px">直觉：B=1 Decode 每吐 1 个字就要把整套权重从 HBM 搬进核里 1 遍，Tensor Core 99% 时间在等快递；Continuous Batching 与投机解码正是为了把 I 往右推。</text>`;

    captionEl.innerHTML = decIsMem
      ? `<strong>${g.name} 拐点 = ${ridge.toFixed(0)} FLOP/B：</strong>当前 <code>B=${batchSize}</code> Decode 仅用掉 <strong>${decUtil.toFixed(1)}%</strong> 算力，属于典型<strong>访存带宽受限</strong>；向右拉大 Batch 可显著提升吞吐！`
      : `<strong>${g.name} 已打满屋顶：</strong><code>B=${batchSize}</code> 越过拐点 <code>I*=${ridge.toFixed(0)}</code>，继续加 Batch 将线性拉长单字延迟（TPOT）。`;
  }

  function draw() {
    seqGroup.hidden = mode !== 'tiling';
    gpuGroup.hidden = mode !== 'roofline';
    tilingCtrl.hidden = mode !== 'tiling';
    roofCtrl.hidden = mode !== 'roofline';
    container.querySelectorAll('[data-fa-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.faMode === mode)));
    container.querySelectorAll('[data-fa-seq]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.faSeq) === seqLen)));
    container.querySelectorAll('[data-fa-gpu]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.faGpu === gpuId)));
    batchVal.textContent = `B = ${batchSize}`;
    playBtn.textContent = playing ? '⏸ 暂停' : '▶ 步进分块';
    if (mode === 'tiling') drawTiling();
    else drawRoofline();
    runner.sync();
  }

  function stopPlay() {
    playing = false;
    cancelAnimationFrame(playRaf);
    playRaf = 0;
  }
  function tickPlay(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.08, (ts - lastTs) / 1000);
    lastTs = ts;
    playFloat = (playFloat + dt * 1.15) % FA_TILES.length;
    const next = Math.floor(playFloat);
    if (next !== tileIdx) {
      tileIdx = next;
      draw();
    }
    playRaf = requestAnimationFrame(tickPlay);
  }

  const onClick = e => {
    const mBtn = e.target.closest('[data-fa-mode]');
    if (mBtn) { stopPlay(); mode = mBtn.dataset.faMode; draw(); return; }
    const sBtn = e.target.closest('[data-fa-seq]');
    if (sBtn) { seqLen = Number(sBtn.dataset.faSeq); draw(); return; }
    const gBtn = e.target.closest('[data-fa-gpu]');
    if (gBtn) { gpuId = gBtn.dataset.faGpu; draw(); return; }
    const pick = e.target.closest('[data-fa-pick]');
    if (pick) { stopPlay(); tileIdx = Number(pick.dataset.faPick); playFloat = tileIdx; draw(); return; }
    const st = e.target.closest('[data-fa-step]');
    if (st) { stopPlay(); tileIdx = (tileIdx + Number(st.dataset.faStep) + FA_TILES.length) % FA_TILES.length; playFloat = tileIdx; draw(); return; }
    if (e.target.closest('[data-fa-play]')) {
      if (playing) { stopPlay(); draw(); }
      else { playing = true; lastTs = 0; playFloat = tileIdx; draw(); playRaf = requestAnimationFrame(tickPlay); }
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
    if (e.target === batchSlider) {
      batchSize = 2 ** Number(batchSlider.value); // 1,2,4,8,16,32,64,128,256
      draw();
    }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  draw();

  return () => {
    stopPlay();
    runner.destroy();
    container.removeEventListener('click', onClick);
    container.removeEventListener('input', onInput);
  };
}

// =========================================================================
// LAB 21 · FIG. L21 — ZeRO / FSDP 与 3D / EP 分布式切分仪
// =========================================================================
const DIST_MODELS = [
  { id: '7b',   label: '7B Dense',    paramsB: 7,   moeRatio: 0 },
  { id: '32b',  label: '32B Dense',   paramsB: 32,  moeRatio: 0 },
  { id: '70b',  label: '70B Dense',   paramsB: 70,  moeRatio: 0 },
  { id: '671b', label: '671B MoE',    paramsB: 671, moeRatio: 0.94 },
];
const DIST_STRATS = [
  { id: 'ddp',   label: 'DDP',          comm: '2Ψ (AllReduce)' },
  { id: 'zero1', label: 'ZeRO-1',       comm: '2Ψ (RS + AG)' },
  { id: 'zero2', label: 'ZeRO-2',       comm: '2Ψ (RS + AG)' },
  { id: 'zero3', label: 'ZeRO-3 / FSDP',comm: '3Ψ (2×AG + RS)' },
  { id: '3d',    label: '3D (TP·PP·DP)',comm: 'TP(NVLink)+PP+DP' },
  { id: 'ep',    label: 'EP (MoE)',     comm: 'All-to-All Dispatch' },
];

export function mountParallel3dLab(container) {
  const uid = nextPlateUid('p3d');
  let modelId = '70b';
  let gpus = 64;
  let strat = 'zero3';
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="parallel-3d">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="并行策略">
        ${DIST_STRATS.map(s => `<button type="button" role="tab" data-p3-strat="${s.id}" aria-selected="${s.id === strat}">${s.label}</button>`).join('')}
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" role="group" aria-label="模型规模">
          ${DIST_MODELS.map(m => `<button type="button" data-p3-model="${m.id}" aria-pressed="${m.id === modelId}">${m.label}</button>`).join('')}
        </div>
        <div class="inst-seg" role="group" aria-label="GPU 数量">
          ${[4, 8, 16, 64].map(n => `<button type="button" data-p3-gpu="${n}" aria-pressed="${n === gpus}">${n} 卡</button>`).join('')}
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="ZeRO 与 3D/EP 分布式训练单卡显存切分与通信拓扑"></svg>`)}
    <div class="inst-console lp-console-row">
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
      <span class="inst-micro-note">基准：80 GiB H100 · BF16 混合精度 AdamW（16 B/参数静态开销）</span>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">静态显存按精确公式 <code>16 B/param = 2B(W) + 2B(G) + 12B(FP32 master/m/v)</code> 换算二进制 GiB（<code>÷ 1024³</code>）；未计入激活值（可用 Selective Recompute 压控）。</span>
      <span class="inst-foot-links"><a href="#/read/c-07-2">§7.2 分布式并行账本 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const captionEl = container.querySelector('[data-caption]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  function calcMem(m, n, st) {
    const psi = m.paramsB * 1e9;
    const toGiB = b => b / (1024 ** 3);
    const Wfull = toGiB(2 * psi);
    const Gfull = toGiB(2 * psi);
    const Ofull = toGiB(12 * psi);
    let w = Wfull, g = Gfull, o = Ofull, meta = '';
    if (st === 'zero1') {
      o = Ofull / n;
      meta = `仅切优化器 1/${n}`;
    } else if (st === 'zero2') {
      g = Gfull / n;
      o = Ofull / n;
      meta = `切梯度+优化器 1/${n}`;
    } else if (st === 'zero3') {
      w = Wfull / n; g = Gfull / n; o = Ofull / n;
      meta = `全量分片 1/${n}（按层 AllGather）`;
    } else if (st === '3d') {
      const tp = Math.min(8, n);
      const pp = n >= 64 ? 4 : (n >= 16 ? 2 : 1);
      const dp = Math.max(1, Math.floor(n / (tp * pp)));
      w = Wfull / (tp * pp);
      g = Gfull / (tp * pp);
      o = Ofull / (tp * pp * dp); // ZeRO-1 across DP
      const bubble = pp > 1 ? ((pp - 1) / (32 + pp - 1)) * 100 : 0;
      meta = `TP=${tp} × PP=${pp} × DP=${dp} · 气泡 ${bubble.toFixed(1)}%`;
    } else if (st === 'ep') {
      const ratio = m.moeRatio > 0 ? m.moeRatio : 0;
      const ep = Math.min(16, n);
      const dp = Math.max(1, n / ep);
      const shared = 1 - ratio;
      // Shared replicated across EP (ZeRO-3 across N); experts sharded across EP (optimizer across DP)
      w = Wfull * (shared + ratio / ep);
      g = Gfull * (shared / n + ratio / ep);
      o = Ofull * (shared / n + ratio / (ep * dp));
      meta = ratio > 0 ? `EP=${ep} × DP=${dp} · 94% 专家权重分片` : '当前为 Dense 模型，退化为 ZeRO-2（切 671B MoE 看 EP！）';
    } else {
      meta = '每卡完整副本（零分片）';
    }
    return { w, g, o, total: w + g + o, Wfull, Gfull, Ofull, meta };
  }

  function draw() {
    const W = 1200, H = 420;
    const m = DIST_MODELS.find(x => x.id === modelId) || DIST_MODELS[2];
    const stObj = DIST_STRATS.find(x => x.id === strat) || DIST_STRATS[3];
    const res = calcMem(m, gpus, strat);
    const fits = res.total <= 80;

    // Left panel: 4 representative GPU dies (x: 42..614)
    const labels = gpus === 4 ? ['GPU 0', 'GPU 1', 'GPU 2', 'GPU 3'] : ['GPU 0', 'GPU 1', 'GPU 2', `GPU ${gpus - 1}`];
    const cardW = 118, cardH = 152, cGap = 24, startX = 46, cardY = 104;
    const cardsSvg = labels.map((lbl, idx) => {
      const x = startX + idx * (cardW + cGap);
      const shardFracW = clamp(res.w / res.Wfull, 0.08, 1);
      const shardFracG = clamp(res.g / res.Gfull, 0.08, 1);
      const shardFracO = clamp(res.o / res.Ofull, 0.08, 1);
      const barW = 92;
      return `<g>
        <rect x="${x}" y="${cardY}" width="${cardW}" height="${cardH}" rx="3" class="${fits ? 'lp-die-muted' : 'lp-die-warm'}" />
        <rect x="${x + 12}" y="${cardY + 11}" width="54" height="16" rx="2" fill="${fits ? 'var(--accent)' : 'var(--accent-warm)'}" />
        <text x="${x + 39}" y="${cardY + 22}" text-anchor="middle" class="lp-badge-ink" style="font-size:7.6px">${lbl}</text>
        <text x="${x + cardW - 12}" y="${cardY + 22}" text-anchor="end" class="inst-micro-muted" style="font-size:7.4px">${res.total.toFixed(0)}G</text>

        <text x="${x + 13}" y="${cardY + 46}" class="inst-micro-accent" style="font-size:7.6px;font-weight:700">权重 W (BF16)</text>
        <rect x="${x + 13}" y="${cardY + 51}" width="${barW}" height="14" rx="1.5" fill="var(--surface)" stroke="var(--rule)" />
        <rect x="${x + 13 + (shardFracW < 0.99 ? (idx / 4) * (barW * (1 - shardFracW)) : 0)}" y="${cardY + 51}" width="${(barW * shardFracW).toFixed(1)}" height="14" rx="1.5" fill="var(--accent)" />

        <text x="${x + 13}" y="${cardY + 82}" class="inst-micro-ok" style="font-size:7.6px;font-weight:700">梯度 G (BF16)</text>
        <rect x="${x + 13}" y="${cardY + 87}" width="${barW}" height="14" rx="1.5" fill="var(--surface)" stroke="var(--rule)" />
        <rect x="${x + 13 + (shardFracG < 0.99 ? (idx / 4) * (barW * (1 - shardFracG)) : 0)}" y="${cardY + 87}" width="${(barW * shardFracG).toFixed(1)}" height="14" rx="1.5" fill="var(--accent-ok)" />

        <text x="${x + 13}" y="${cardY + 118}" class="inst-micro-warm" style="font-size:7.6px;font-weight:700">AdamW O (FP32)</text>
        <rect x="${x + 13}" y="${cardY + 123}" width="${barW}" height="14" rx="1.5" fill="var(--surface)" stroke="var(--rule)" />
        <rect x="${x + 13 + (shardFracO < 0.99 ? (idx / 4) * (barW * (1 - shardFracO)) : 0)}" y="${cardY + 123}" width="${(barW * shardFracO).toFixed(1)}" height="14" rx="1.5" fill="var(--accent-warm)" />
      </g>`;
    }).join('');

    // Ellipsis marker when gpus > 4
    const ellip = gpus > 4
      ? `<text x="${startX + 2 * (cardW + cGap) + cardW + cGap / 2}" y="${cardY + cardH / 2 + 4}" text-anchor="middle" class="inst-col-title" style="font-size:14px;fill:var(--muted)">…</text>`
      : '';

    // Communication topology bus under GPUs
    const busY = 294;
    const busTone = strat === 'ep' ? 'plum' : (strat === '3d' ? 'ok' : 'accent');
    const busColor = strat === 'ep' ? 'var(--accent-plum)' : (strat === '3d' ? 'var(--accent-ok)' : 'var(--accent)');
    const cxs = labels.map((_, i) => startX + i * (cardW + cGap) + cardW / 2);
    let commSvg = `<path d="M ${cxs[0]} ${busY} L ${cxs[3]} ${busY}" fill="none" stroke="${busColor}" stroke-width="2" data-pulse="${busTone}" data-p-speed="0.52" data-p-count="2" data-p-r="2.6" />`;
    if (strat === 'ep') {
      commSvg += `<path d="M ${cxs[0]} ${cardY + cardH} C ${cxs[0]} ${busY + 16}, ${cxs[2]} ${busY + 16}, ${cxs[2]} ${cardY + cardH}" fill="none" stroke="var(--accent-warm)" stroke-width="1.2" stroke-dasharray="3 2" data-pulse="warm" data-p-speed="0.6" data-p-r="2.1" />`;
      commSvg += `<path d="M ${cxs[1]} ${cardY + cardH} C ${cxs[1]} ${busY + 26}, ${cxs[3]} ${busY + 26}, ${cxs[3]} ${cardY + cardH}" fill="none" stroke="var(--accent-ok)" stroke-width="1.2" stroke-dasharray="3 2" data-pulse="ok" data-p-speed="0.54" data-p-r="2.1" />`;
    } else if (strat === 'zero3') {
      commSvg += `<path d="M ${cxs[3]} ${busY + 12} L ${cxs[0]} ${busY + 12}" fill="none" stroke="var(--accent-warm)" stroke-width="1.5" stroke-dasharray="3 2" data-pulse="warm" data-p-speed="0.48" data-p-r="2.2" />`;
    }
    const drops = cxs.map(cx => `<line x1="${cx}" y1="${cardY + cardH}" x2="${cx}" y2="${busY}" stroke="${busColor}" stroke-width="1.2" />`).join('');

    // Right panel: Comparison bars for ALL 6 strategies on same (model, gpus)
    const rx = 678, rw = 460;
    const allRes = DIST_STRATS.map(s => ({ s, r: calcMem(m, gpus, s.id) }));
    const maxScale = Math.max(100, Math.min(2000, Math.max(...allRes.map(x => x.r.total)) * 1.08));
    const x80 = rx + 114 + (80 / maxScale) * (rw - 178);
    const barAreaW = rw - 178;

    const barsSvg = allRes.map(({ s, r }, i) => {
      const y = 102 + i * 40;
      const isCur = s.id === strat;
      const totClamped = Math.min(r.total, maxScale);
      const ww = (r.w / Math.max(r.total, 0.001)) * (totClamped / maxScale) * barAreaW;
      const gw = (r.g / Math.max(r.total, 0.001)) * (totClamped / maxScale) * barAreaW;
      const ow = (r.o / Math.max(r.total, 0.001)) * (totClamped / maxScale) * barAreaW;
      const bx = rx + 114;
      const ok = r.total <= 80;
      return `<g class="inst-clickable" data-p3-strat="${s.id}">
        <rect x="${rx - 8}" y="${y - 6}" width="${rw + 18}" height="32" rx="2.5" fill="${isCur ? 'var(--accent-soft)' : 'transparent'}" stroke="${isCur ? 'var(--accent-border)' : 'none'}" />
        <text x="${rx}" y="${y + 13}" class="${isCur ? 'inst-micro-accent' : 'inst-micro-muted'}" style="font-size:8.8px;font-weight:${isCur ? 700 : 500}">${s.label}</text>
        <rect x="${bx}" y="${y + 2}" width="${barAreaW}" height="16" rx="1.5" fill="var(--surface-subtle)" stroke="var(--rule)" />
        <rect x="${bx}" y="${y + 2}" width="${ww.toFixed(1)}" height="16" fill="var(--accent)" />
        <rect x="${(bx + ww).toFixed(1)}" y="${y + 2}" width="${gw.toFixed(1)}" height="16" fill="var(--accent-ok)" />
        <rect x="${(bx + ww + gw).toFixed(1)}" y="${y + 2}" width="${ow.toFixed(1)}" height="16" fill="var(--accent-warm)" />
        <text x="${bx + barAreaW + 8}" y="${y + 13}" class="${ok ? 'inst-micro-ok-bold' : 'inst-micro-warm-bold'}" style="font-size:8.6px">${r.total >= 1000 ? `${(r.total / 1024).toFixed(1)} TiB` : `${r.total.toFixed(1)} G`}</text>
      </g>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L21', 'ZERO / FSDP & 3D / EP DISTRIBUTED PARALLELISM LEDGER', { dividers: [638], divTop: 64, divBot: 368, rightTag: `${m.label} × ${gpus} GPU · ${fits ? '可装下 80G' : '超出 80G OOM'}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">单卡分片与集合通信拓扑 <tspan class="inst-col-sub">(${stObj.label})</tspan></text>
      <text x="658" y="54" class="inst-col-no">02</text><text x="678" y="54" class="inst-col-title">6 种策略单卡静态显存横评 <tspan class="inst-col-sub">(点击切换)</tspan></text>

      <text x="46" y="88" class="inst-micro-muted" style="font-size:8.4px">${esc(res.meta)} · 通信：${esc(stObj.comm)}</text>
      ${cardsSvg}
      ${ellip}
      ${drops}
      ${commSvg}
      <text x="330" y="336" text-anchor="middle" class="inst-micro-accent" style="font-size:8.4px;font-weight:700">高速互联总线 · ${strat === '3d' ? '机内 NVLink (900 GB/s) + 机间 IB (50 GB/s)' : stObj.comm}</text>
      <text x="330" y="354" text-anchor="middle" class="inst-micro-muted" style="font-size:8px">单卡明账：W ${res.w.toFixed(1)} GiB + G ${res.g.toFixed(1)} GiB + AdamW O ${res.o.toFixed(1)} GiB = ${res.total.toFixed(1)} GiB</text>

      ${barsSvg}
      ${x80 <= rx + 114 + barAreaW ? `<line x1="${x80.toFixed(1)}" y1="90" x2="${x80.toFixed(1)}" y2="338" stroke="var(--accent-warm)" stroke-width="1.5" stroke-dasharray="4 3" />
        <text x="${Math.max(rx + 120, x80 + 4).toFixed(1)}" y="87" class="inst-micro-warm-bold" style="font-size:8px">80 GiB H100</text>` : ''}

      <rect x="678" y="346" width="10" height="10" rx="1.5" fill="var(--accent)" /><text x="694" y="355" class="inst-micro-muted" style="font-size:8.2px">权重 W (2B)</text>
      <rect x="782" y="346" width="10" height="10" rx="1.5" fill="var(--accent-ok)" /><text x="798" y="355" class="inst-micro-muted" style="font-size:8.2px">梯度 G (2B)</text>
      <rect x="886" y="346" width="10" height="10" rx="1.5" fill="var(--accent-warm)" /><text x="902" y="355" class="inst-micro-muted" style="font-size:8.2px">AdamW FP32 (12B)</text>

      <line x1="34" y1="378" x2="1166" y2="378" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="34" y="397" class="inst-micro-muted" style="font-size:8.4px">对比：70B 全量静态显存高达 1,043 GiB；切到 64 卡 ZeRO-3 后单卡仅 16.3 GiB（省 64×），代价是前向/反向各多 1 次 AllGather（总通信 2Ψ → 3Ψ）。</text>`;

    captionEl.innerHTML = fits
      ? `<strong>${m.label} + ${stObj.label}（${gpus} 卡）：</strong>单卡静态显存 <strong>${res.total.toFixed(1)} GiB</strong>（余 <code>${(80 - res.total).toFixed(1)} GiB</code> 留给激活值与 KV/缓冲），可装入 80G H100！`
      : `<strong>⚠ OOM 警报：</strong><code>${m.label}</code> 在 ${gpus} 卡 <code>${stObj.label}</code> 下单卡需 <strong>${res.total.toFixed(1)} GiB</strong>（超 80 GiB），请提高分片级别（ZeRO-3 / 3D / EP）或增加卡数！`;

    container.querySelectorAll('[data-p3-strat]').forEach(b => {
      if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', String(b.dataset.p3Strat === strat));
    });
    container.querySelectorAll('[data-p3-model]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p3Model === modelId)));
    container.querySelectorAll('[data-p3-gpu]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.p3Gpu) === gpus)));
    runner.sync();
  }

  const onClick = e => {
    const s = e.target.closest('[data-p3-strat]');
    if (s) { strat = s.dataset.p3Strat; draw(); return; }
    const m = e.target.closest('[data-p3-model]');
    if (m) { modelId = m.dataset.p3Model; draw(); return; }
    const g = e.target.closest('[data-p3-gpu]');
    if (g) { gpus = Number(g.dataset.p3Gpu); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  container.addEventListener('click', onClick);
  draw();
  return () => { runner.destroy(); container.removeEventListener('click', onClick); };
}

// =========================================================================
// LAB 22 · FIG. L22 — Chinchilla Scaling Law 与数据配比仪
// =========================================================================
const FUNNEL_STAGES = [
  { name: '原始网页抓取 (Common Crawl)', keep: 1.00, tone: 'muted' },
  { name: 'URL 过滤 + 正文抽取',          keep: 0.58, tone: 'muted' },
  { name: '语种识别 + 启发式规则',        keep: 0.31, tone: 'accent' },
  { name: 'MinHash + LSH 模糊去重',       keep: 0.18, tone: 'accent' },
  { name: '质量分类器 (Edu / DCLM)',      keep: 0.075, tone: 'ok' },
  { name: 'PII 脱敏 + 毒性/去污染',       keep: 0.068, tone: 'ok' },
  { name: 'Mid-train 退火精选高密语料',    keep: 0.014, tone: 'warm' },
];

export function mountScalingLawLab(container) {
  const uid = nextPlateUid('scl');
  let logC = 23.0; // 10^23 FLOPs
  let ratioDN = 20; // D / N tokens per param
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="scaling-law">
    <div class="inst-toolbar">
      <div class="inst-seg" role="group" aria-label="D/N 配比预设">
        <button type="button" data-sc-dn="5" aria-pressed="false">欠训 5×</button>
        <button type="button" data-sc-dn="20" aria-pressed="true">Chinchilla 20×</button>
        <button type="button" data-sc-dn="150" aria-pressed="false">过训 150×</button>
        <button type="button" data-sc-dn="1000" aria-pressed="false">端侧 1000×</button>
        <button type="button" data-sc-dn="2000" aria-pressed="false">Llama3 级 2000×</button>
      </div>
      <div class="inst-toolbar-right">
        <span class="inst-meta-pill">C ≈ 6 · N · D</span>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="Chinchilla IsoFLOPs 曲线与 7 级预训练数据清洗漏斗"></svg>`)}
    <div class="inst-console lp-console-row">
      <label class="inst-temp-ctrl">
        <span>算力预算 log₁₀(C)</span>
        <input type="range" min="19" max="25" step="0.2" value="23" data-sc-logc />
        <strong data-sc-c-val>10^23.0</strong>
      </label>
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">损失拟合采用 Hoffmann et al. (2022) Chinchilla 经典参数式 <code>L(N,D) = 1.69 + 406.4/N^0.34 + 410.7/D^0.28</code>；右侧留存率为 FineWeb/DCLM 公开经验量级示意。</span>
      <span class="inst-foot-links"><a href="#/read/c-07-3">§7.3 数据工程与 Scaling Law →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const captionEl = container.querySelector('[data-caption]');
  const logcSlider = container.querySelector('[data-sc-logc]');
  const cValEl = container.querySelector('[data-sc-c-val]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  const chinLoss = (N, D) => 1.69 + 406.4 / (N ** 0.34) + 410.7 / (D ** 0.28);
  const fmtCount = v => {
    if (v >= 1e12) return `${(v / 1e12).toFixed(2)}T`;
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    return `${(v / 1e3).toFixed(0)}K`;
  };

  function draw() {
    const W = 1200, H = 420;
    const C = 10 ** logC;
    const curN = Math.sqrt(C / (6 * ratioDN));
    const curD = ratioDN * curN;
    const curL = chinLoss(curN, curD);

    // Sample IsoFLOPs U-curve across log10(N) around Chinchilla optimal N_20
    const n20 = Math.sqrt(C / (6 * 20));
    const pts = [];
    let bestPt = null;
    for (let k = -24; k <= 24; k += 1) {
      const n = n20 * (10 ** (k * 0.065));
      const d = C / (6 * n);
      if (n < 1e6 || d < 1e6) continue;
      const loss = chinLoss(n, d);
      const p = { n, d, loss };
      pts.push(p);
      if (!bestPt || loss < bestPt.loss) bestPt = p;
    }

    const px = 88, py = 92, pw = 566, ph = 228;
    const minLN = Math.log10(pts[0].n);
    const maxLN = Math.log10(pts[pts.length - 1].n);
    const minL = Math.max(1.65, bestPt.loss - 0.12);
    const maxL = Math.min(bestPt.loss + 1.15, Math.max(curL + 0.18, bestPt.loss + 0.55));
    const toX = n => px + ((clamp(Math.log10(n), minLN, maxLN) - minLN) / (maxLN - minLN)) * pw;
    const toY = l => py + ph - ((clamp(l, minL, maxL) - minL) / (maxL - minL)) * ph;

    const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.n).toFixed(1)} ${toY(p.loss).toFixed(1)}`).join(' ');
    const areaD = `${pathD} L ${toX(pts[pts.length - 1].n).toFixed(1)} ${py + ph} L ${toX(pts[0].n).toFixed(1)} ${py + ph} Z`;

    const bx = toX(bestPt.n), by = toY(bestPt.loss);
    const cx = toX(curN), cy = toY(curL);
    const deltaL = curL - bestPt.loss;
    const h100Days = C / (989e12 * 0.45 * 86400); // @ 45% MFU

    // Right panel: 7-stage data cleaning funnel needed to obtain curD clean pretrain tokens (stage 6 = 6.8%)
    const rawCrawlD = curD / 0.068;
    const fx = 720, fw = 420;
    const funnelSvg = FUNNEL_STAGES.map((st, i) => {
      const y = 100 + i * 36;
      const barW = 166 + Math.sqrt(st.keep) * (fw - 166); // keeps funnel taper while comfortably enclosing labels
      const bx0 = fx + (fw - barW) / 2;
      const fill = st.tone === 'ok' ? 'var(--accent-ok-soft)' : st.tone === 'warm' ? 'var(--accent-warm-soft)' : st.tone === 'accent' ? 'var(--accent-soft)' : 'var(--surface-subtle)';
      const stroke = st.tone === 'ok' ? 'var(--accent-ok)' : st.tone === 'warm' ? 'var(--accent-warm)' : st.tone === 'accent' ? 'var(--accent)' : 'var(--rule-strong)';
      const tok = rawCrawlD * st.keep;
      return `<g>
        <rect x="${bx0.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="26" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1" />
        <text x="${fx + fw / 2}" y="${y + 12}" text-anchor="middle" class="inst-col-title" style="font-size:8.1px">${st.name}</text>
        <text x="${fx + fw / 2}" y="${y + 22}" text-anchor="middle" class="inst-micro-muted" style="font-size:7.3px">留存 ${(st.keep * 100).toFixed(1)}% · ${fmtCount(tok)} tok</text>
      </g>`;
    }).join('');

    // Horizontal Y grid lines
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => minL + f * (maxL - minL));
    const gridSvg = yTicks.map(v => {
      const y = toY(v);
      return `<line x1="${px}" y1="${y.toFixed(1)}" x2="${px + pw}" y2="${y.toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="${px - 10}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="inst-micro-muted" style="font-size:8.2px">${v.toFixed(2)}</text>`;
    }).join('');

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L22', 'CHINCHILLA ISOFLOPS SCALING LAW & DATA CURATION FUNNEL', { dividers: [690], divTop: 64, divBot: 368, rightTag: `C = 10^${logC.toFixed(1)} FLOPs · ~${h100Days >= 1 ? `${h100Days.toFixed(0)} H100·天` : `${(h100Days * 24).toFixed(1)} H100·时`}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">等算力 IsoFLOPs U 型曲线 <tspan class="inst-col-sub">(左=小模型过训 · 右=大模型欠训)</tspan></text>
      <text x="710" y="54" class="inst-col-no">02</text><text x="730" y="54" class="inst-col-title">7 级数据清洗漏斗 <tspan class="inst-col-sub">(反推原始抓取量 ${fmtCount(rawCrawlD)})</tspan></text>

      ${gridSvg}
      <line x1="${px}" y1="${py}" x2="${px}" y2="${py + ph}" stroke="var(--ink)" stroke-width="1.2" />
      <line x1="${px}" y1="${py + ph}" x2="${px + pw}" y2="${py + ph}" stroke="var(--ink)" stroke-width="1.2" />
      <path d="${areaD}" fill="url(#${uid}-area-ok)" />
      <path d="${pathD}" fill="none" stroke="var(--accent-ok)" stroke-width="2.2" data-pulse="ok" data-p-speed="0.34" data-p-r="2.4" />

      <!-- Optimal point -->
      <line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${py + ph}" stroke="var(--accent-ok)" stroke-dasharray="3 3" />
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="4.5" fill="var(--accent-ok)" />
      <text x="${bx.toFixed(1)}" y="${(py + ph + 15).toFixed(1)}" text-anchor="middle" class="inst-micro-ok-bold" style="font-size:8px">最优 N=${fmtCount(bestPt.n)}</text>

      <!-- Current selected point -->
      <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${py + ph}" stroke="var(--accent-warm)" stroke-dasharray="2 2" />
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.5" fill="var(--accent-warm)" stroke="var(--bg)" stroke-width="1.8" />
      <text x="${clamp(cx, px + 88, px + pw - 88).toFixed(1)}" y="${Math.max(py + 16, cy - 12).toFixed(1)}" text-anchor="middle" class="inst-micro-warm-bold" style="font-size:8.6px">当前 ${ratioDN}× · N=${fmtCount(curN)} / D=${fmtCount(curD)}</text>

      <text x="${px}" y="${py + ph + 15}" class="inst-micro-muted" style="font-size:7.8px">← 推理便宜 (小N大D)</text>
      <text x="${px + pw}" y="${py + ph + 15}" text-anchor="end" class="inst-micro-muted" style="font-size:7.8px">欠训练 (大N小D) →</text>
      <text x="38" y="${py + ph / 2}" text-anchor="middle" transform="rotate(-90 38 ${py + ph / 2})" class="inst-micro-muted" style="font-size:8.6px">预测预训练 Loss</text>

      <!-- Bottom metrics pills under curve -->
      <rect x="88" y="343" width="180" height="22" rx="2" fill="var(--accent-soft)" stroke="var(--accent-border)" />
      <text x="178" y="357" text-anchor="middle" class="inst-micro-accent" style="font-size:8.1px;font-weight:700">参数 N = ${fmtCount(curN)}</text>
      <rect x="280" y="343" width="180" height="22" rx="2" fill="var(--accent-ok-soft)" stroke="var(--accent-ok-border)" />
      <text x="370" y="357" text-anchor="middle" class="inst-micro-ok-bold" style="font-size:8.1px">清洗语料 D = ${fmtCount(curD)}</text>
      <rect x="472" y="343" width="182" height="22" rx="2" fill="var(--accent-warm-soft)" stroke="var(--accent-warm-border)" />
      <text x="563" y="357" text-anchor="middle" class="inst-micro-warm-bold" style="font-size:8.1px">Loss ${curL.toFixed(3)} (Δ+${deltaL.toFixed(3)})</text>

      ${funnelSvg}
      <path d="M ${fx + fw / 2} 96 L ${fx + fw / 2} 348" fill="none" stroke="var(--accent)" stroke-width="0.6" opacity="0.2" data-pulse="accent" data-p-speed="0.45" data-p-r="2.2" />

      <line x1="34" y1="378" x2="1166" y2="378" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="34" y="397" class="inst-micro-muted" style="font-size:8.4px">洞见：为了得到 ${fmtCount(curD)} 高质量去重 Token，工业界通常要抓取 ~${fmtCount(rawCrawlD)} 原始网页（淘汰 &gt;93%）；现代小模型故意把 D/N 拉到 1000×+，用训练算力换海量推理降本。</text>`;

    cValEl.textContent = `10^${logC.toFixed(1)}`;
    captionEl.innerHTML = ratioDN > 20
      ? `<strong>推理友好 Over-training（${ratioDN}×）：</strong>模型缩小至 <strong>${fmtCount(curN)}</strong>（比最优小 <code>${(bestPt.n / curN).toFixed(1)}×</code>），线上推理显存/成本大降，仅牺牲 <code>+${deltaL.toFixed(3)}</code> Loss。`
      : ratioDN === 20
        ? `<strong>Chinchilla 算力最优（20 tok/param）：</strong>相同 FLOPs 下预训练 Loss 触底（<code>${curL.toFixed(3)}</code>），适合研究基线，但推理部署时参数偏大。`
        : `<strong>欠训练区（${ratioDN}×）：</strong>参数过大（<code>${fmtCount(curN)}</code>）但语料不足（<code>${fmtCount(curD)}</code>），既浪费训练算力又拖慢线上推理。`;
    container.querySelectorAll('[data-sc-dn]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.scDn) === ratioDN)));
    runner.sync();
  }

  const onClick = e => {
    const b = e.target.closest('[data-sc-dn]');
    if (b) { ratioDN = Number(b.dataset.scDn); draw(); return; }
    if (e.target.closest('[data-pulse-toggle]')) {
      pausedPulse = !pausedPulse;
      pulseBtn.setAttribute('aria-pressed', String(pausedPulse));
      pulseBtn.textContent = pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲';
      runner.refreshPause();
    }
  };
  const onInput = e => {
    if (e.target === logcSlider) { logC = Number(logcSlider.value); draw(); }
  };
  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  draw();
  return () => { runner.destroy(); container.removeEventListener('click', onClick); container.removeEventListener('input', onInput); };
}

// =========================================================================
// LAB 23 · FIG. L23 — 投机解码（Draft+Verify）与 PD 分离调度仪
// =========================================================================
const SAMPLE_DRAFT_WORDS = ['注意', '力', '机制', '通过', '点积', '计算', '权重'];
const SAMPLE_FIX_WORDS   = ['缓存', '矩阵', '张量', '分块', '缩放', '路由', '偏置'];

export function mountSpecDecodeLab(container) {
  const uid = nextPlateUid('spd');
  let mode = 'spec'; // 'spec' | 'sched'
  let gamma = 5;
  let alpha = 0.75;
  let schedKind = 'pd'; // 'static' | 'cont' | 'pd'
  let acceptedLen = 3; // simulated first-reject index (0..gamma)
  let roundNo = 1;
  let pausedPulse = reduceMotion();

  container.innerHTML = `<div class="inst-shell lp-shell" data-experiment="spec-decode">
    <div class="inst-toolbar">
      <div class="inst-tabs" role="tablist" aria-label="推理加速视图">
        <button type="button" role="tab" data-sp-mode="spec" aria-selected="true">投机解码 (Draft+Verify)</button>
        <button type="button" role="tab" data-sp-mode="sched" aria-selected="false">Continuous Batching &amp; PD 分离</button>
      </div>
      <div class="inst-toolbar-right">
        <div class="inst-seg" data-sp-gamma-grp role="group" aria-label="草稿步数 γ">
          ${[3, 4, 5, 6, 7].map(g => `<button type="button" data-sp-gamma="${g}" aria-pressed="${g === gamma}">γ=${g}</button>`).join('')}
        </div>
        <div class="inst-seg" data-sp-sched-grp role="group" aria-label="调度策略" hidden>
          <button type="button" data-sp-sched="static" aria-pressed="false">Static Batch</button>
          <button type="button" data-sp-sched="cont" aria-pressed="false">Continuous</button>
          <button type="button" data-sp-sched="pd" aria-pressed="true">Chunked + PD 分离</button>
        </div>
        <button type="button" class="inst-icon-toggle" data-pulse-toggle aria-pressed="${pausedPulse}">${pausedPulse ? '▷ 脉冲' : 'Ⅱ 脉冲'}</button>
      </div>
    </div>
    ${plateWrap(`<svg class="inst-svg" viewBox="0 0 1200 420" data-plate-svg role="img" aria-label="投机解码与 Continuous Batching / PD 分离调度仪"></svg>`)}
    <div class="inst-console lp-console-row">
      <div class="lp-play-group" data-sp-spec-ctrl>
        <button type="button" class="lp-btn is-primary" data-sp-roll>🎲 模拟一轮校验</button>
        <label class="inst-temp-ctrl">
          <span>接受率 α</span>
          <input type="range" min="0.25" max="0.95" step="0.05" value="0.75" data-sp-alpha />
          <strong data-sp-alpha-val>0.75</strong>
        </label>
      </div>
      <p class="lp-console-caption" data-caption aria-live="polite"></p>
    </div>
    <div class="inst-foot">
      <span class="inst-honesty">投机解码期望产出 <code>E = (1 − α^(γ+1)) / (1 − α)</code> 与加速比 <code>E / (1 + γ·c)</code>（取 <code>c = 0.08</code>）为 Leviathan et al. (2023) 精确公式；PD 调度时间线为教学校准示意。</span>
      <span class="inst-foot-links"><a href="#/read/c-07-4">§7.4 前沿架构与推理加速 →</a></span>
    </div>
  </div>`;

  const svg = container.querySelector('[data-plate-svg]');
  const captionEl = container.querySelector('[data-caption]');
  const pulseBtn = container.querySelector('[data-pulse-toggle]');
  const gammaGrp = container.querySelector('[data-sp-gamma-grp]');
  const schedGrp = container.querySelector('[data-sp-sched-grp]');
  const specCtrl = container.querySelector('[data-sp-spec-ctrl]');
  const alphaSlider = container.querySelector('[data-sp-alpha]');
  const alphaVal = container.querySelector('[data-sp-alpha-val]');
  const runner = createPulseRunner(() => svg, () => pausedPulse);

  const expectedTokens = (a, g) => (Math.abs(1 - a) < 1e-6 ? g + 1 : (1 - (a ** (g + 1))) / (1 - a));

  function drawSpec() {
    const W = 1200, H = 420;
    const costRatio = 0.08;
    const expTok = expectedTokens(alpha, gamma);
    const speedup = expTok / (1 + gamma * costRatio);
    const acc = Math.min(acceptedLen, gamma);
    const produced = acc + 1;

    // Top-left: Draft (small) -> Target (large) verification lanes
    const slotW = Math.min(78, Math.floor(470 / (gamma + 1)));
    const sGap = 8;
    const laneX = 160;
    const draftY = 104, verifyY = 200;

    let slotsSvg = '';
    for (let k = 0; k < gamma; k += 1) {
      const x = laneX + k * (slotW + sGap);
      const word = SAMPLE_DRAFT_WORDS[k % SAMPLE_DRAFT_WORDS.length];
      const isOk = k < acc;
      const isRej = k === acc;
      const isDrop = k > acc;
      slotsSvg += `<rect x="${x}" y="${draftY}" width="${slotW}" height="44" rx="2.5" class="lp-die-accent" />
        <text x="${x + slotW / 2}" y="${draftY + 19}" text-anchor="middle" class="inst-col-title" style="font-size:10px">${word}</text>
        <text x="${x + slotW / 2}" y="${draftY + 34}" text-anchor="middle" class="inst-micro-muted" style="font-size:7.6px">q_${k + 1} 草稿</text>
        <path d="M ${x + slotW / 2} ${draftY + 44} L ${x + slotW / 2} ${verifyY}" fill="none" stroke="${isOk ? 'var(--accent-ok)' : (isRej ? 'var(--accent-warm)' : 'var(--rule-strong)')}" stroke-width="${isDrop ? 0.9 : 1.5}" stroke-dasharray="${isDrop ? '2 2' : 'none'}" marker-end="url(#${uid}-arr-${isOk ? 'ok' : (isRej ? 'warm' : 'muted')})" ${isOk ? `data-pulse="ok" data-p-speed="0.6" data-p-r="2.1"` : ''} />`;

      if (isOk) {
        slotsSvg += `<rect x="${x}" y="${verifyY}" width="${slotW}" height="48" rx="2.5" class="lp-die-ok" />
          <text x="${x + slotW / 2}" y="${verifyY + 20}" text-anchor="middle" class="inst-micro-ok-bold" style="font-size:10px">✓ ${word}</text>
          <text x="${x + slotW / 2}" y="${verifyY + 36}" text-anchor="middle" class="inst-micro-ok" style="font-size:7.4px">接收</text>`;
      } else if (isRej) {
        const fix = SAMPLE_FIX_WORDS[(k + roundNo) % SAMPLE_FIX_WORDS.length];
        slotsSvg += `<rect x="${x}" y="${verifyY}" width="${slotW}" height="48" rx="2.5" class="lp-die-warm" />
          <text x="${x + slotW / 2}" y="${verifyY + 20}" text-anchor="middle" class="inst-micro-warm-bold" style="font-size:9.8px">✗→${fix}</text>
          <text x="${x + slotW / 2}" y="${verifyY + 36}" text-anchor="middle" class="inst-micro-warm" style="font-size:7.2px">残差重采样</text>`;
      } else {
        slotsSvg += `<rect x="${x}" y="${verifyY}" width="${slotW}" height="48" rx="2.5" fill="url(#${uid}-hatch)" stroke="var(--rule)" />
          <text x="${x + slotW / 2}" y="${verifyY + 27}" text-anchor="middle" class="inst-micro-muted" style="font-size:8px">丢弃</text>`;
      }
    }
    // Bonus +1 slot when all gamma accepted
    const bx = laneX + gamma * (slotW + sGap);
    const allOk = acc === gamma;
    slotsSvg += `<rect x="${bx}" y="${verifyY}" width="${slotW}" height="48" rx="2.5" class="${allOk ? 'lp-die-ok lp-is-active-ok' : 'lp-die-muted'}" opacity="${allOk ? 1 : 0.4}" />
      <text x="${bx + slotW / 2}" y="${verifyY + 20}" text-anchor="middle" class="${allOk ? 'inst-micro-ok-bold' : 'inst-micro-muted'}" style="font-size:9.2px">${allOk ? '★ +1词' : 'Bonus'}</text>
      <text x="${bx + slotW / 2}" y="${verifyY + 36}" text-anchor="middle" class="inst-micro-muted" style="font-size:7.2px">${allOk ? '全中附赠' : '全对解锁'}</text>`;

    // Right chart: Expected Speedup vs alpha (0.2..0.95)
    const cx0 = 782, cy0 = 96, cw = 368, ch = 212;
    const maxY = 5.5;
    const toX = a => cx0 + ((a - 0.2) / 0.75) * cw;
    const toY = s => cy0 + ch - (clamp(s, 0, maxY) / maxY) * ch;
    const curvePts = [];
    for (let a = 0.2; a <= 0.951; a += 0.025) {
      const sp = expectedTokens(a, gamma) / (1 + gamma * costRatio);
      curvePts.push(`${curvePts.length ? 'L' : 'M'} ${toX(a).toFixed(1)} ${toY(sp).toFixed(1)}`);
    }
    const y1 = toY(1);
    const ptX = toX(alpha), ptY = toY(speedup);

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L23A', 'SPECULATIVE DECODING · LOSSLESS DRAFT-THEN-VERIFY', { dividers: [730], divTop: 64, divBot: 368, rightTag: `第 ${roundNo} 轮 · 产出 ${produced} tok / 1 次大模型前向` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">小模型连猜 γ=${gamma} 步 → 大模型并行验 1 次</text>
      <text x="750" y="54" class="inst-col-no">02</text><text x="770" y="54" class="inst-col-title">净加速比曲线 <tspan class="inst-col-sub">(c = 0.08)</tspan></text>

      <rect x="34" y="104" width="110" height="44" rx="2.5" class="lp-die-accent" />
      <text x="89" y="123" text-anchor="middle" class="inst-micro-accent" style="font-size:8.8px;font-weight:700">Draft 小模型</text>
      <text x="89" y="137" text-anchor="middle" class="inst-micro-muted" style="font-size:7.6px">串行猜 ${gamma} 次 (极快)</text>

      <rect x="34" y="200" width="110" height="48" rx="2.5" class="lp-die-ok" />
      <text x="89" y="220" text-anchor="middle" class="inst-micro-ok-bold" style="font-size:8.8px">Target 大模型</text>
      <text x="89" y="234" text-anchor="middle" class="inst-micro-muted" style="font-size:7.6px">并行前向 1 次！</text>

      ${slotsSvg}

      <rect x="34" y="278" width="668" height="72" rx="3" fill="var(--surface-subtle)" stroke="var(--rule-strong)" />
      <text x="52" y="300" class="inst-micro-accent" style="font-size:8.8px;font-weight:700">为什么 100% 数学无损（与大模型单独采样同分布）？</text>
      <text x="52" y="318" class="inst-micro-muted" style="font-size:8.2px">• 若 p(x) ≥ q(x)：直接接受；若 p(x) &lt; q(x)：以概率 p(x)/q(x) 接受，否则拒绝并从 norm(max(0, p − q)) 重采样。</text>
      <text x="52" y="336" class="inst-micro-ok" style="font-size:8.2px">• 本轮结果：接受 ${acc} 个草稿 + 1 个大模型${allOk ? '附赠词' : '修正词'} = 一次吐出 ${produced} 个 Token（保底 ≥ 1 个）。</text>

      <!-- Speedup chart -->
      ${[1, 2, 3, 4, 5].map(v => `<line x1="${cx0}" y1="${toY(v).toFixed(1)}" x2="${cx0 + cw}" y2="${toY(v).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="2 3" />
        <text x="${cx0 - 8}" y="${(toY(v) + 3).toFixed(1)}" text-anchor="end" class="inst-micro-muted" style="font-size:8px">${v}×</text>`).join('')}
      ${[0.2, 0.4, 0.6, 0.8, 0.95].map(a => `<text x="${toX(a).toFixed(1)}" y="${cy0 + ch + 15}" text-anchor="middle" class="inst-micro-muted" style="font-size:8px">${a.toFixed(2)}</text>`).join('')}
      <line x1="${cx0}" y1="${cy0}" x2="${cx0}" y2="${cy0 + ch}" stroke="var(--ink)" stroke-width="1.2" />
      <line x1="${cx0}" y1="${cy0 + ch}" x2="${cx0 + cw}" y2="${cy0 + ch}" stroke="var(--ink)" stroke-width="1.2" />
      <line x1="${cx0}" y1="${y1.toFixed(1)}" x2="${cx0 + cw}" y2="${y1.toFixed(1)}" stroke="var(--accent-warm)" stroke-dasharray="4 3" />
      <text x="${cx0 + cw - 4}" y="${(y1 - 4).toFixed(1)}" text-anchor="end" class="inst-micro-warm" style="font-size:7.4px">1.0× 盈亏线</text>
      <path d="${curvePts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.2" data-pulse="accent" data-p-speed="0.38" data-p-r="2.3" />
      <circle cx="${ptX.toFixed(1)}" cy="${ptY.toFixed(1)}" r="6" fill="${speedup >= 1 ? 'var(--accent-ok)' : 'var(--accent-warm)'}" stroke="var(--bg)" stroke-width="1.6" />
      <text x="${clamp(ptX, cx0 + 58, cx0 + cw - 58).toFixed(1)}" y="${(ptY - 12).toFixed(1)}" text-anchor="middle" class="${speedup >= 1 ? 'inst-micro-ok-bold' : 'inst-micro-warm-bold'}" style="font-size:8.6px">期望 ${speedup.toFixed(2)}×</text>
      <text x="${cx0 + cw / 2}" y="${cy0 + ch + 32}" text-anchor="middle" class="inst-micro-muted" style="font-size:8.2px">草稿单步接受率 α · 期望产出 ${expTok.toFixed(2)} tok/轮</text>

      <line x1="34" y1="378" x2="1166" y2="378" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="34" y="397" class="inst-micro-muted" style="font-size:8.4px">本质：把 Decode 的「串行多次搬运权重」变成 1 次「小 Batch 并行验算」（在 Roofline 带宽区几乎不增加单步耗时）。MTP/EAGLE 则去掉独立小模型。</text>`;

    captionEl.innerHTML = `<strong>α = ${alpha.toFixed(2)}, γ = ${gamma}：</strong>理论期望每轮吐 <strong>${expTok.toFixed(2)}</strong> 个词，扣除 Draft 开销后净加速 <strong>${speedup.toFixed(2)}×</strong>（本轮实抽：${produced} 词）。`;
  }

  function drawSched() {
    const W = 1200, H = 420;
    const tx = 136, tw = 990;
    const u = tw / 20; // 20 time slots
    const drawSeg = (x0, len, y, h, cls, lbl, hatch = false) => `<rect x="${(tx + x0 * u).toFixed(1)}" y="${y}" width="${(len * u - 2).toFixed(1)}" height="${h}" rx="2" ${hatch ? `fill="url(#${uid}-hatch)" stroke="var(--rule)"` : `class="${cls}"`} />
      ${len * u >= 36 ? `<text x="${(tx + (x0 + len / 2) * u - 1).toFixed(1)}" y="${y + h / 2 + 3.5}" text-anchor="middle" class="inst-micro-muted" style="font-size:8px;font-weight:700">${lbl}</text>` : ''}`;

    let body = '';
    let statUtil = '52%', statTtft = '1.8s (队头阻塞)', statTpot = '38 ms (尖刺)';

    if (schedKind === 'static') {
      statUtil = '51%'; statTtft = '长尾排队'; statTpot = '稳定但吞吐低';
      const rows = [
        { name: 'R1 (短答)', pre: 2, dec: 4, pad: 10 },
        { name: 'R2 (中答)', pre: 2, dec: 9, pad: 5 },
        { name: 'R3 (长答)', pre: 2, dec: 14, pad: 0 },
        { name: 'R4 (新到)', wait: 16, pre: 2, dec: 2, pad: 0 },
      ];
      body = rows.map((r, i) => {
        const y = 104 + i * 54;
        return `<text x="122" y="${y + 23}" text-anchor="end" class="inst-col-title" style="font-size:9.8px">${r.name}</text>`
          + (r.wait ? drawSeg(0, r.wait, y, 36, '', '排队干等 R3 结束', true) : '')
          + drawSeg(r.wait || 0, r.pre, y, 36, 'lp-die-warm', 'P')
          + drawSeg((r.wait || 0) + r.pre, r.dec, y, 36, 'lp-die-ok', 'Decode')
          + (r.pad ? drawSeg((r.wait || 0) + r.pre + r.dec, r.pad, y, 36, '', 'Padding 气泡', true) : '');
      }).join('');
    } else if (schedKind === 'cont') {
      statUtil = '86%'; statTtft = '快 (插队即算)'; statTpot = '有 P 尖刺';
      body = `
        <text x="122" y="127" text-anchor="end" class="inst-col-title" style="font-size:9.8px">槽位 1</text>
        ${drawSeg(0, 2, 104, 36, 'lp-die-warm', 'R1 P')}${drawSeg(2, 4, 104, 36, 'lp-die-ok', 'R1 D')}${drawSeg(6, 3, 104, 36, 'lp-die-warm', 'R4 长P')}${drawSeg(9, 6, 104, 36, 'lp-die-accent', 'R4 D')}${drawSeg(15, 1, 104, 36, 'lp-die-warm', 'R5')}${drawSeg(16, 4, 104, 36, 'lp-die-ok', 'R5 D')}
        <text x="122" y="181" text-anchor="end" class="inst-col-title" style="font-size:9.8px">槽位 2</text>
        ${drawSeg(0, 2, 158, 36, 'lp-die-warm', 'R2 P')}${drawSeg(2, 4, 158, 36, 'lp-die-ok', 'R2 D')}${drawSeg(6, 3, 158, 36, '', '被 R4 P 卡顿', true)}${drawSeg(9, 5, 158, 36, 'lp-die-ok', 'R2 D')}${drawSeg(14, 2, 158, 36, 'lp-die-warm', 'R6 P')}${drawSeg(16, 4, 158, 36, 'lp-die-accent', 'R6 D')}
        <text x="122" y="235" text-anchor="end" class="inst-col-title" style="font-size:9.8px">槽位 3</text>
        ${drawSeg(0, 2, 212, 36, 'lp-die-warm', 'R3 P')}${drawSeg(2, 4, 212, 36, 'lp-die-ok', 'R3 D')}${drawSeg(6, 3, 212, 36, '', '被 R4 P 卡顿', true)}${drawSeg(9, 10, 212, 36, 'lp-die-ok', 'R3 D')}
        <rect x="${(tx + 6 * u).toFixed(1)}" y="96" width="${(3 * u).toFixed(1)}" height="162" fill="none" stroke="var(--accent-warm)" stroke-width="1.5" stroke-dasharray="4 2" />
        <text x="${(tx + 7.5 * u).toFixed(1)}" y="274" text-anchor="middle" class="inst-micro-warm-bold" style="font-size:8.2px">↑ 长 Prefill 插入引发同批 ITL 尖刺</text>`;
    } else {
      statUtil = '94%'; statTtft = '独立 SLO (极稳)'; statTpot = '零尖刺 (丝滑)';
      body = `
        <text x="122" y="128" text-anchor="end" class="inst-micro-warm-bold" style="font-size:9.4px">P 节点 (算力型)</text>
        ${drawSeg(0, 2, 104, 38, 'lp-die-warm', 'R1 Chunk')}${drawSeg(2, 2, 104, 38, 'lp-die-warm', 'R2 Chunk')}${drawSeg(4, 2, 104, 38, 'lp-die-warm', 'R3 Chunk')}${drawSeg(6, 2.5, 104, 38, 'lp-die-warm', 'R4 P1')}${drawSeg(8.5, 2.5, 104, 38, 'lp-die-warm', 'R4 P2')}${drawSeg(11, 2, 104, 38, 'lp-die-warm', 'R5 P')}${drawSeg(13, 2, 104, 38, 'lp-die-warm', 'R6 P')}
        <path d="M ${(tx + 2 * u).toFixed(1)} 142 L ${(tx + 2.6 * u).toFixed(1)} 192" fill="none" stroke="var(--accent)" stroke-width="1.5" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.65" data-p-r="2.2" />
        <path d="M ${(tx + 6 * u).toFixed(1)} 142 L ${(tx + 6.6 * u).toFixed(1)} 234" fill="none" stroke="var(--accent)" stroke-width="1.5" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.58" data-p-r="2.2" />
        <path d="M ${(tx + 11 * u).toFixed(1)} 142 L ${(tx + 11.6 * u).toFixed(1)} 192" fill="none" stroke="var(--accent)" stroke-width="1.5" marker-end="url(#${uid}-arr-accent)" data-pulse="accent" data-p-speed="0.62" data-p-r="2.2" />
        <text x="${(tx + 9 * u).toFixed(1)}" y="171" class="inst-micro-accent" style="font-size:8.2px;font-weight:700">RDMA / NVLink 异步传输 KV Cache →</text>
        <text x="122" y="214" text-anchor="end" class="inst-micro-ok-bold" style="font-size:9.4px">D 节点 槽1</text>
        ${drawSeg(2.6, 4.4, 194, 30, 'lp-die-ok', 'R1 Decode')}${drawSeg(7.0, 4.4, 194, 30, 'lp-die-accent', 'R2 Decode')}${drawSeg(11.6, 7.6, 194, 30, 'lp-die-ok', 'R4 Decode (无中断)')}
        <text x="122" y="254" text-anchor="end" class="inst-micro-ok-bold" style="font-size:9.4px">D 节点 槽2</text>
        ${drawSeg(6.6, 12.6, 234, 30, 'lp-die-ok', 'R3 Decode (全程零 Prefill 干扰 · TPOT 丝滑)')}`;
    }

    svg.innerHTML = `${plateDefs(uid)}
      ${plateChrome(uid, W, H, 'FIG. L23B', 'ITERATION-LEVEL SCHEDULING & PREFILL-DECODE DISAGGREGATION', { rightTag: `GPU 有效利用率 ≈ ${statUtil}` })}
      <text x="34" y="54" class="inst-col-no">01</text><text x="54" y="54" class="inst-col-title">时间轴调度甘特图 <tspan class="inst-col-sub">(左 → 右为推理步 Step 0..20)</tspan></text>

      ${body}
      <line x1="${tx}" y1="296" x2="${tx + tw}" y2="296" stroke="var(--rule-strong)" />
      <rect x="136" y="314" width="310" height="42" rx="2.5" class="lp-die-accent" />
      <text x="152" y="339" class="inst-micro-accent" style="font-size:9px;font-weight:700">GPU 有效利用率：${statUtil}</text>
      <rect x="468" y="314" width="310" height="42" rx="2.5" class="lp-die-warm" />
      <text x="484" y="339" class="inst-micro-warm-bold" style="font-size:9px">首字延迟 TTFT：${statTtft}</text>
      <rect x="800" y="314" width="326" height="42" rx="2.5" class="lp-die-ok" />
      <text x="816" y="339" class="inst-micro-ok-bold" style="font-size:9px">字间延迟 TPOT：${statTpot}</text>

      <line x1="34" y1="378" x2="1166" y2="378" stroke="var(--rule)" stroke-dasharray="2 3" />
      <text x="34" y="397" class="inst-micro-muted" style="font-size:8.4px">演进脉络：Static Batch（等最慢） → Continuous Batching（完成即退、新来即补，vLLM/nano-vllm 标配） → Chunked Prefill + PD 分离（消除长输入卡顿）。</text>`;

    captionEl.innerHTML = schedKind === 'pd'
      ? `<strong>PD 分离（Prefill-Decode Disaggregation）：</strong>P 节点专注吃满算力、D 节点专注吃满显存带宽，两者互不阻塞且可按业务输入/输出长度比例独立扩缩容。`
      : schedKind === 'cont'
        ? `<strong>Continuous Batching：</strong><code>R1</code> 结束立刻腾出槽位给 <code>R4</code>，大幅消灭 Padding 气泡；但长 Prompt 插入仍会让正在 Decode 的 <code>R2/R3</code> 出现瞬间卡顿。`
        : `<strong>Static Batching：</strong>整批必须等最长的 <code>R3</code> 吐完才能释放，短请求 <code>R1/R2</code> 产生大量斜纹空闲气泡，新请求 <code>R4</code> 干等。`;
  }

  function draw() {
    gammaGrp.hidden = mode !== 'spec';
    schedGrp.hidden = mode !== 'sched';
    specCtrl.hidden = mode !== 'spec';
    alphaVal.textContent = alpha.toFixed(2);
    container.querySelectorAll('[data-sp-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.spMode === mode)));
    container.querySelectorAll('[data-sp-gamma]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.spGamma) === gamma)));
    container.querySelectorAll('[data-sp-sched]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.spSched === schedKind)));
    if (mode === 'spec') drawSpec();
    else drawSched();
    runner.sync();
  }

  const onClick = e => {
    const m = e.target.closest('[data-sp-mode]');
    if (m) { mode = m.dataset.spMode; draw(); return; }
    const g = e.target.closest('[data-sp-gamma]');
    if (g) { gamma = Number(g.dataset.spGamma); acceptedLen = Math.min(acceptedLen, gamma); draw(); return; }
    const sc = e.target.closest('[data-sp-sched]');
    if (sc) { schedKind = sc.dataset.spSched; draw(); return; }
    if (e.target.closest('[data-sp-roll]')) {
      let ok = 0;
      while (ok < gamma && Math.random() < alpha) ok += 1;
      acceptedLen = ok;
      roundNo += 1;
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
    if (e.target === alphaSlider) { alpha = Number(alphaSlider.value); draw(); }
  };
  container.addEventListener('click', onClick);
  container.addEventListener('input', onInput);
  draw();
  return () => { runner.destroy(); container.removeEventListener('click', onClick); container.removeEventListener('input', onInput); };
}
