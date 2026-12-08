// 共享瑞士科学铜版 SVG 基板与 rAF 沿路径脉冲驱动器（V8.1 实验室套件）
// 零内联事件（严格 CSP 兼容），自动遵循 prefers-reduced-motion 与 document.hidden。

const SVG_NS = 'http://www.w3.org/2000/svg';
let uidSeq = 0;

export const nextPlateUid = (prefix = 'lp') => `${prefix}${++uidSeq}`;

export const esc = s => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function crosshair(x, y, size = 5) {
  return `<g class="inst-reg" aria-hidden="true">
    <line x1="${(x - size).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + size).toFixed(1)}" y2="${y.toFixed(1)}" />
    <line x1="${x.toFixed(1)}" y1="${(y - size).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + size).toFixed(1)}" />
  </g>`;
}

export function plateDefs(uid) {
  return `<defs>
    <pattern id="${uid}-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="7" class="inst-hatch-line" />
    </pattern>
    <pattern id="${uid}-hatch-warm" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <line x1="0" y1="0" x2="0" y2="6" class="inst-hatch-warm-line" />
    </pattern>
    <pattern id="${uid}-hatch-ok" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="7" class="lp-hatch-ok-line" />
    </pattern>
    <pattern id="${uid}-dots" width="18" height="18" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r="0.7" class="inst-dot-grid" />
    </pattern>
    <linearGradient id="${uid}-flow" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="var(--accent)" />
      <stop offset="55%" stop-color="var(--accent-ok)" />
      <stop offset="100%" stop-color="var(--accent-warm)" />
    </linearGradient>
    <linearGradient id="${uid}-return" x1="100%" y1="0%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="var(--accent-ok)" stop-opacity="0.92" />
      <stop offset="50%" stop-color="var(--accent)" stop-opacity="0.72" />
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.95" />
    </linearGradient>
    <linearGradient id="${uid}-area-accent" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />
      <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />
    </linearGradient>
    <linearGradient id="${uid}-area-ok" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent-ok)" stop-opacity="0.24" />
      <stop offset="100%" stop-color="var(--accent-ok)" stop-opacity="0.01" />
    </linearGradient>
    <linearGradient id="${uid}-area-warm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent-warm)" stop-opacity="0.20" />
      <stop offset="100%" stop-color="var(--accent-warm)" stop-opacity="0.01" />
    </linearGradient>
    <linearGradient id="${uid}-area-plum" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--accent-plum)" stop-opacity="0.20" />
      <stop offset="100%" stop-color="var(--accent-plum)" stop-opacity="0.01" />
    </linearGradient>
    <marker id="${uid}-arr-accent" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="${uid}-arr-ok" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent-ok)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="${uid}-arr-warm" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent-warm)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="${uid}-arr-plum" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--accent-plum)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <marker id="${uid}-arr-muted" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
      <path d="M1 1.5 L6.5 4 L1 6.5" fill="none" stroke="var(--muted-soft)" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
  </defs>`;
}

export function plateChrome(uid, W, H, figCode, subLabel, opts = {}) {
  const { dividers = [], divTop = 68, divBot = H - 24, rightTag = '' } = opts;
  const codeX = 32;
  const subX = codeX + Math.max(66, figCode.length * 7.6 + 10);
  return `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#${uid}-dots)" opacity="0.55" />
    <rect x="12" y="10" width="${W - 24}" height="${H - 20}" fill="none" class="inst-frame-outer" />
    <rect x="15" y="13" width="${W - 30}" height="${H - 26}" fill="none" class="inst-frame-inner" />
    ${crosshair(12, 10, 6)}${crosshair(W - 12, 10, 6)}${crosshair(12, H - 10, 6)}${crosshair(W - 12, H - 10, 6)}
    <polygon points="15,13 38,13 15,36" fill="url(#${uid}-hatch)" opacity="0.55" />
    <polygon points="${W - 15},${H - 13} ${W - 38},${H - 13} ${W - 15},${H - 36}" fill="url(#${uid}-hatch)" opacity="0.55" />
    ${dividers.map(d => {
      const x = typeof d === 'number' ? d : d.x;
      const y1 = typeof d === 'number' ? divTop : (d.y1 ?? divTop);
      const y2 = typeof d === 'number' ? divBot : (d.y2 ?? divBot);
      return `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" class="inst-col-div" />${crosshair(x, y1, 3.5)}`;
    }).join('')}
    <text x="${codeX}" y="30" class="inst-fig-code">${esc(figCode)}</text>
    <text x="${subX.toFixed(0)}" y="30" class="inst-fig-sub">${esc(subLabel)}</text>
    ${rightTag ? `<text x="${W - 28}" y="30" text-anchor="end" class="inst-fig-sub">${esc(rightTag)}</text>` : ''}`;
}

export function plateWrap(svgMarkup, hint = '← 左右滑动浏览完整铜版全景图 →') {
  return `<div class="inst-scroll-wrap">
    <div class="inst-scroll-frame">${svgMarkup}</div>
    <p class="inst-mobile-hint">${esc(hint)}</p>
  </div>`;
}

const TONE_COLOR = {
  accent: 'var(--accent)',
  ok: 'var(--accent-ok)',
  warm: 'var(--accent-warm)',
  plum: 'var(--accent-plum)',
  muted: 'var(--muted-soft)',
};

export function createPulseRunner(getSvg, isPaused) {
  let rafId = 0;
  let lastTs = 0;
  let clock = 0;
  let tracks = [];
  let impacts = [];
  let alive = true;

  function sync() {
    tracks = [];
    impacts = [];
    const svg = getSvg();
    if (!svg) return;
    svg.querySelector('[data-pulse-layer]')?.remove();
    const paths = svg.querySelectorAll('path[data-pulse]');
    if (!paths.length) return;

    const layer = document.createElementNS(SVG_NS, 'g');
    layer.setAttribute('data-pulse-layer', '1');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.pointerEvents = 'none';

    paths.forEach((path, idx) => {
      let len = 0;
      try { len = path.getTotalLength(); } catch { len = 0; }
      if (!(len > 4)) return;
      const tone = path.dataset.pulse || 'accent';
      const color = TONE_COLOR[tone] || TONE_COLOR.accent;
      const count = Math.max(1, Math.min(4, Number(path.dataset.pCount) || 1));
      const speed = Math.max(0.08, Number(path.dataset.pSpeed) || 0.34);
      const dir = Number(path.dataset.pDir) === -1 ? -1 : 1;
      const r = Number(path.dataset.pR) || 2.9;
      const basePhase = path.dataset.pPhase !== undefined ? Number(path.dataset.pPhase) : ((idx * 0.19) % 1);
      const key = path.dataset.pKey || '';

      const dots = [];
      for (let k = 0; k < count; k += 1) {
        const halo = document.createElementNS(SVG_NS, 'circle');
        halo.setAttribute('r', (r * 2.05).toFixed(1));
        halo.setAttribute('fill', color);
        halo.setAttribute('opacity', '0.18');
        halo.setAttribute('class', 'inst-pulse-dot');
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('r', r.toFixed(1));
        dot.setAttribute('fill', color);
        dot.setAttribute('stroke', 'var(--bg)');
        dot.setAttribute('stroke-width', '0.9');
        dot.setAttribute('class', 'inst-pulse-dot');
        layer.append(halo, dot);
        dots.push({ halo, dot, offset: (basePhase + k / count) % 1 });
      }
      tracks.push({ path, len, speed, dir, dots, key });
    });

    svg.querySelectorAll('[data-impact-key]').forEach(el => {
      impacts.push({ el, ring: el.querySelector('.inst-impact-ring'), key: el.dataset.impactKey });
    });

    svg.appendChild(layer);
    paint(isPaused() || reduceMotion());
  }

  function paint(frozen) {
    const impactMax = new Map();
    for (const tr of tracks) {
      for (const d of tr.dots) {
        const raw = ((clock * tr.speed) + d.offset) % 1;
        const u = tr.dir === 1 ? raw : 1 - raw;
        const dist = clamp(u, 0, 1) * tr.len;
        let pt;
        try { pt = tr.path.getPointAtLength(dist); } catch { continue; }
        const fade = Math.min(raw * 8, (1 - raw) * 8, 1);
        const op = frozen ? 0.36 : clamp(fade * 0.96, 0, 0.96);
        d.halo.setAttribute('cx', pt.x.toFixed(1));
        d.halo.setAttribute('cy', pt.y.toFixed(1));
        d.halo.setAttribute('opacity', (op * 0.24).toFixed(2));
        d.dot.setAttribute('cx', pt.x.toFixed(1));
        d.dot.setAttribute('cy', pt.y.toFixed(1));
        d.dot.setAttribute('opacity', op.toFixed(2));
        if (tr.key && raw > 0.80) {
          const s = 1 - (raw - 0.80) / 0.20;
          const prev = impactMax.get(tr.key) || 0;
          if (s > prev) impactMax.set(tr.key, s);
        }
      }
    }
    for (const imp of impacts) {
      const s = frozen ? 0 : (impactMax.get(imp.key) || 0);
      imp.el.setAttribute('opacity', s > 0.03 ? (s * 0.92).toFixed(2) : '0');
      if (imp.ring) imp.ring.setAttribute('r', (4 + (1 - s) * 11).toFixed(1));
    }
  }

  function tick(ts) {
    if (!alive) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const frozen = Boolean(isPaused() || reduceMotion() || document.hidden);
    if (!frozen && tracks.length) {
      clock += dt;
      paint(false);
    } else if (frozen && tracks.length) {
      paint(true);
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);
  return {
    sync,
    refreshPause() { paint(Boolean(isPaused() || reduceMotion())); },
    destroy() {
      alive = false;
      cancelAnimationFrame(rafId);
      tracks = [];
      impacts = [];
    },
  };
}
