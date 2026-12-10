// MiniMind Learning Site V7.0 — Editorial Technical Publication Architecture
// 严格 CSP 兼容（零内联事件 / 零 eval），纯离线本地资源，历史 61 条 n-* 链接全量自动重定向。
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';
import content from './content.json';
import { experiments, labStages, mountLab } from './labs.js';
import { neuralSceneMarkup, mountNeuralScene } from './neural-scene.js';
import { mountPageMotion } from './page-motion.js';
import { themeControlsMarkup, mountThemeControls, currentTheme } from './theme.js';
import { mountInterfaceMotion } from './interface-motion.js';
import {
  parseSourceRoute,
  sourceIndexMarkup,
  mountSourceIndex,
  sourceFileMarkup,
  mountSourceFile,
} from './source-view.js';
import { trainingPageMarkup, mountTrainingView, loadTrainingRun } from './training-view.js';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/reader.css';
import './styles/interactive.css';

const base = import.meta.env.BASE_URL;
const esc = s => String(s ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const redirects = content.legacyRedirects || {};
const lessonMap = new Map(content.lessons.map(l => [l.id, l]));
const groupMap = new Map(content.groups.map(g => [g.id, g]));
const sourceSet = new Set((content.sources || []).map(s => s.path));
const orderedLessons = content.groups.flatMap(g => content.lessons.filter(l => l.group === g.id));
const firstLessonId = orderedLessons[0]?.id || 'c-01-1';
const navTo = id => `#/read/${id}`;

const icons = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  book: 'M4 4h7a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H4zm16 0h-3a3 3 0 0 0-3 3v14a4 4 0 0 1 4-2h2z',
  type: 'M4 5h16M12 5v15M8 20h8',
  layers: 'm12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5',
  chat: 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2zm2 5h10M7 13h6',
  orbit: 'M12 4v1m0 14v1M4 12h1m14 0h1M7 7l1 1m8 8 1 1M7 17l1-1m8-8 1-1M8 12a4 4 0 1 0 8 0 4 4 0 0 0-8 0',
  flask: 'M9 3h6m-5 0v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 6 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6 6 18',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
  external: 'M14 3h7v7m0-7L10 14M10 3H4v17h17v-6',
  check: 'm5 12 4 4L19 6',
  chevron: 'm8 5 7 7-7 7',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3 2',
  spark: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z',
  trend: 'M3 17l5-9 5 4 8-7M3 20h18',
  gpu: 'M4 7h16v10H4zM8 10h8v4H8zM7 4v3m5-3v3m5-3v3M7 17v3m5-3v3m5-3v3',
  server: 'M3 5h18v5H3zm0 9h18v5H3zM7 7.5h.01M7 16.5h.01',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  zoom: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 4 4M11 8v6M8 11h6',
  star: 'm12 2.5 2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95z',
  heart: 'M12 20.4s-7.5-4.6-9.5-9.1C1 7.9 3.2 4.5 6.8 4.5c2.1 0 3.7 1.1 5.2 2.9 1.5-1.8 3.1-2.9 5.2-2.9 3.6 0 5.8 3.4 4.3 6.8-2 4.5-9.5 9.1-9.5 9.1z',
};
const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name] || icons.book}"/></svg>`;
const githubMark = (cls = '') =>
  `<svg class="icon icon-gh ${cls}" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.01-.02-1.99-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11.05 11.05 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.54-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>`;
const OSS_REPO_URL = 'https://github.com/carljings/minimind-site';
const OSS_AUTHOR_URL = 'https://github.com/carljings';
const UPSTREAM_REPO_URL = 'https://github.com/jingyaogong/minimind';
const NANOVLLM_SITE_URL = 'https://carljings.top/nanovllm/';
const GOV_LLM_SITE_URL = 'https://carljings.top/gov-llm/';

function twinStarBannerMarkup() {
  return `<aside class="twinstar-banner has-reg-marks" aria-label="双子星姊妹站 Nano-vLLM">
    <div class="twinstar-copy">
      <span class="twinstar-kicker"><i></i>TWIN-STAR COMPANION · 训练 × 推理开源双子星</span>
      <h3>学完模型训练，想 1,450 行手撕 vLLM 推理引擎源码？去姊妹站 Nano-vLLM</h3>
      <p><strong>MiniMind</strong> 专注<strong>训练全链路</strong>；姊妹站 <strong>Nano-vLLM 推理手册</strong> 基于 <code>GeeeekExplorer/nano-vllm</code>（MIT）逐行拆解 21 个 Python 文件，覆盖 PagedAttention 前缀缓存、Continuous Batching、SHM 多卡 IPC、Triton KV Kernel、逆序 CUDA Graph 与 8 道 LLM Infra 手撕题。</p>
    </div>
    <div class="twinstar-meta">
      <div><span>教程规模</span><strong>16 章 · ~151k 字</strong></div>
      <div><span>交互仪器</span><strong>9 台 SVG</strong></div>
    </div>
    <div class="twinstar-actions">
      <a class="button primary" href="${NANOVLLM_SITE_URL}" target="_blank" rel="noopener noreferrer">前往 Nano-vLLM 推理站 ${icon('external')}</a>
    </div>
  </aside>`;
}

function govDeployBannerMarkup() {
  return `<aside class="twinstar-banner is-gov has-reg-marks" aria-label="配套实战站 政务私有化大模型部署方案">
    <div class="twinstar-copy">
      <span class="twinstar-kicker"><i></i>PRODUCTION COMPANION · 机房私有化 × 合规部署实战</span>
      <h3>要落地政企 / 政务机房私有化？去配套站「政务大模型部署方案」</h3>
      <p><strong>MiniMind</strong> 讲透底层原理与个人 PC 折腾；<strong>政务私有化大模型部署方案（v5.4）</strong> 聚焦断网离线入库、昇腾 / 国产 GPU 显存与 DDR4 算账、单机与双机专池实操（<code>§3.4–§3.5</code>）、试验栈隔离与等保 / 密评 / <code>TC260-004</code> 治理。</p>
    </div>
    <div class="twinstar-meta">
      <div><span>方案规模</span><strong>18 章 · v5.4</strong></div>
      <div><span>配套工具</span><strong>9 个算账/演示</strong></div>
    </div>
    <div class="twinstar-actions">
      <a class="button" href="${GOV_LLM_SITE_URL}" target="_blank" rel="noopener noreferrer">前往政务部署方案 ${icon('external')}</a>
    </div>
  </aside>`;
}

function ossSupportCardMarkup(variant = 'home') {
  const isReader = variant === 'reader';
  return `<aside class="oss-card has-reg-marks ${isReader ? 'is-reader' : 'is-home'}" aria-label="开源仓库与支持">
    <div class="oss-card-copy">
      <span class="oss-kicker">${githubMark()}OPEN SOURCE · APACHE-2.0 · <code>github.com/carljings/minimind-site</code></span>
      <h3>${isReader ? '读完这一节有收获？欢迎到 GitHub 点亮 Star ⭐ 支持开源' : `本站全部 ${content.lessons.length} 篇教程与 ${labCount} 台交互仪器已完整开源`}</h3>
      <p>如果这份学习手册帮你把大模型原理真正看透，欢迎前往 <a href="${OSS_REPO_URL}" target="_blank" rel="noopener noreferrer">carljings/minimind-site</a> 点亮 <strong>Star ⭐ / 爱心 ❤️</strong> 支持，并关注作者 <a href="${OSS_AUTHOR_URL}" target="_blank" rel="noopener noreferrer">@carljings</a> 获取后续更新。致谢上游 <a href="${UPSTREAM_REPO_URL}" target="_blank" rel="noopener noreferrer">jingyaogong/minimind</a>（Apache-2.0）。</p>
    </div>
    <div class="oss-card-actions">
      <a class="button primary oss-star-btn" href="${OSS_REPO_URL}" target="_blank" rel="noopener noreferrer">${icon('star')}点亮 Star ⭐</a>
      <a class="button ghost oss-follow-btn" href="${OSS_AUTHOR_URL}" target="_blank" rel="noopener noreferrer">${icon('heart')}关注 @carljings</a>
    </div>
  </aside>`;
}

// 迁移 V6 旧版 localStorage 阅读进度（n-* → c-XX-Y）
let completed = new Set();
let lastLesson = firstLessonId;
try {
  const rawCompleted = JSON.parse(localStorage.getItem('minimind-completed') || '[]');
  let migrated = false;
  for (const id of rawCompleted) {
    if (lessonMap.has(id)) {
      completed.add(id);
    } else if (redirects[id] && lessonMap.has(redirects[id])) {
      completed.add(redirects[id]);
      migrated = true;
    }
  }
  const savedLast = localStorage.getItem('minimind-last') || '';
  if (lessonMap.has(savedLast)) {
    lastLesson = savedLast;
  } else if (redirects[savedLast] && lessonMap.has(redirects[savedLast])) {
    lastLesson = redirects[savedLast];
    migrated = true;
  }
  if (migrated) {
    localStorage.setItem('minimind-completed', JSON.stringify([...completed]));
    localStorage.setItem('minimind-last', lastLesson);
  }
} catch { /* 隐私模式仍可正常阅读 */ }

function persistCompleted() {
  try {
    localStorage.setItem('minimind-completed', JSON.stringify([...completed]));
  } catch {}
}

let cleanup = () => {};
let mermaidCounter = 0;
let renderVersion = 0;
let diagramRequest = 0;
let searchItems = [];
let searchActiveIdx = 0;

const labCount = experiments.length;
const srcCount = (content.sources || []).length;
const totalCharsK = Math.round(content.lessons.reduce((s, l) => s + (l.chars || 0), 0) / 1000);
const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');

const root = document.querySelector('#app');
root.innerHTML = `<div class="app-shell">
  <div id="read-meter" aria-hidden="true"><i></i></div>
  <header class="masthead">
    <div class="masthead-inner">
      <div class="masthead-left">
        <button type="button" id="drawer-toggle" class="icon-button drawer-toggle" aria-label="打开章节目录" aria-expanded="false">${icon('menu')}</button>
        <a class="brand-mark" href="#/">
          <img src="${base}favicon.svg" alt="" width="28" height="28" />
          <span class="brand-title">MiniMind</span>
          <span class="brand-sep" aria-hidden="true"></span>
          <span class="brand-edition">学习手册 · V10</span>
        </a>
      </div>
      <nav class="masthead-nav" id="masthead-nav" aria-label="主导航">
        <a href="#/" data-nav="home">目录</a>
        <a href="#/labs" data-nav="labs">实验室 <span class="nav-pill-count">${labCount}</span></a>
        <a href="#/training" data-nav="training">GPU 实训 <span class="nav-pill-count is-live">T4</span></a>
        <a href="#/source" data-nav="source">源码 <span class="nav-pill-count">${srcCount}</span></a>
        <a class="masthead-sister" href="${NANOVLLM_SITE_URL}" target="_blank" rel="noopener noreferrer" title="训练 × 推理双子星姊妹站：Nano-vLLM 1,450 行推理引擎源码精讲">↗ Nano-vLLM</a>
        <a class="masthead-sister is-gov" href="${GOV_LLM_SITE_URL}" target="_blank" rel="noopener noreferrer" title="配套实战站：政务私有化大模型部署方案 v5.4（18 章 · 含离线单机/双机部署与合规划账）">↗ 政务部署</a>
      </nav>
      <div class="masthead-right" id="masthead-right">
        <button type="button" class="search-trigger" id="search-trigger" aria-label="全文搜索（${isMac ? '⌘K' : 'Ctrl+K'}）" aria-haspopup="dialog">
          ${icon('search')}<span>搜索章节、源码…</span><kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <a class="masthead-github" href="${OSS_REPO_URL}" target="_blank" rel="noopener noreferrer" aria-label="前往 GitHub 开源仓库点亮 Star" title="GitHub 开源：carljings/minimind-site">${githubMark()}<span>开源 · Star</span></a>
      </div>
    </div>
  </header>
  <nav class="mobile-nav-bar" id="mobile-nav-bar" aria-label="移动端主导航">
    <a href="#/" data-nav="home">目录</a>
    <a href="${navTo(lastLesson)}" data-nav="read">阅读</a>
    <a href="#/labs" data-nav="labs">实验室 (${labCount})</a>
    <a href="#/training" data-nav="training">GPU 实训</a>
    <a href="#/source" data-nav="source">源码 (${srcCount})</a>
    <a href="${NANOVLLM_SITE_URL}" target="_blank" rel="noopener noreferrer">↗ Nano-vLLM</a>
    <a href="${GOV_LLM_SITE_URL}" target="_blank" rel="noopener noreferrer">↗ 政务部署</a>
    <a class="mobile-nav-oss" href="${OSS_REPO_URL}" target="_blank" rel="noopener noreferrer">★ 开源</a>
  </nav>
  <main id="content" tabindex="-1"></main>
  <footer class="site-footer">
    <div class="site-footer-inner">
      <span class="site-footer-meta">MINIMIND EDITION 10.0 · APACHE-2.0 · UPSTREAM ${esc(content.upstream?.commit || '96de892')} · ${content.groups.length} PARTS / ${content.lessons.length} CHAPTERS</span>
      <div class="site-footer-links">
        <a href="${OSS_REPO_URL}" target="_blank" rel="noopener noreferrer" class="footer-oss-link">${githubMark()}开源 · Star</a>
        <a href="${OSS_AUTHOR_URL}" target="_blank" rel="noopener noreferrer">@carljings</a>
        <a href="${UPSTREAM_REPO_URL}" target="_blank" rel="noopener noreferrer">上游 MiniMind</a>
        <a href="${NANOVLLM_SITE_URL}" target="_blank" rel="noopener noreferrer">Nano-vLLM 推理站 ${icon('external')}</a>
        <a href="${GOV_LLM_SITE_URL}" target="_blank" rel="noopener noreferrer">政务部署方案 ${icon('external')}</a>
        <a href="#/read/c-07-6">同类开源项目</a>
        <a href="${base}learning-notes.md" download="MiniMind学习笔记.md">下载原始笔记</a>
        <a href="#/source">源码浏览器</a>
        <a href="https://carljings.top/nav/">carljings.top ${icon('external')}</a>
      </div>
    </div>
  </footer>
</div>

<div class="search-modal" id="search-modal" role="dialog" aria-modal="true" aria-label="站内全文搜索" hidden>
  <div class="search-dialog">
    <div class="search-head">
      ${icon('search')}
      <input id="search-input" type="search" autocomplete="off" spellcheck="false" placeholder="搜索章节、概念、公式、实验或源码（如 PagedAttention、DPO、§22.1）…" />
      <button type="button" class="search-esc" id="search-close" aria-label="关闭搜索">ESC</button>
    </div>
    <div class="search-results" id="search-results" role="listbox"></div>
    <div class="search-foot">
      <span><kbd>↑</kbd> <kbd>↓</kbd> 选择 · <kbd>↵</kbd> 跳转 · <kbd>ESC</kbd> 关闭</span>
      <span id="search-stat"></span>
    </div>
  </div>
</div>

<div class="lightbox-modal" id="lightbox-modal" role="dialog" aria-modal="true" aria-label="图片放大预览" hidden>
  <div class="lightbox-toolbar">
    <span id="lightbox-caption"></span>
    <div class="lightbox-actions">
      <a class="lightbox-btn" id="lightbox-open-raw" href="#" target="_blank" rel="noopener noreferrer">新窗口打开 ${icon('external')}</a>
      <button type="button" class="lightbox-btn" id="lightbox-close" aria-label="关闭预览">${icon('close')} 关闭</button>
    </div>
  </div>
  <div class="lightbox-frame" id="lightbox-frame">
    <img id="lightbox-img" src="" alt="" />
  </div>
</div>`;

// 挂载主题切换器到 masthead-right（位于搜索与 GitHub 图标之间）
const mastheadRight = document.querySelector('#masthead-right');
const githubBtn = mastheadRight.querySelector('.masthead-github');
githubBtn.insertAdjacentHTML('beforebegin', themeControlsMarkup());
mountThemeControls(mastheadRight);

function parseRoute() {
  const clean = location.hash.replace(/^#\/?/, '');
  const [head, ...rest] = clean.split('/');
  const type = head || 'home';
  const id = decodeURIComponent((rest[0] || '').split('?')[0]);
  return { type, id, raw: clean };
}

function updateActiveNav(type) {
  const key = type === 'lab' ? 'labs' : type;
  document.querySelectorAll('[data-nav]').forEach(a => {
    const active = a.dataset.nav === key;
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const mobileRead = document.querySelector('#mobile-nav-bar a[data-nav="read"]');
  if (mobileRead) mobileRead.href = navTo(lastLesson);
}

// ---- Miniature Copperplate Topological Flow Emblems (shared FIG. 01 SVG language) ----
function partSketch(id) {
  switch (id) {
    case 'foundations':
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <rect x="14" y="13" width="38" height="28" rx="2" class="em-box-ink" />
          <text x="33" y="32" text-anchor="middle" class="em-serif">川</text>
          <path d="M52 27 C80 27, 86 18, 114 18" class="em-line-ac" />
          <path d="M52 27 C80 27, 86 36, 114 36" class="em-line-warm" />
          <rect x="114" y="9" width="54" height="18" rx="2" class="em-box-ac" />
          <text x="141" y="21" text-anchor="middle" class="em-mono-ac">e5 b7</text>
          <rect x="114" y="27" width="54" height="18" rx="2" class="em-box-warm" />
          <text x="141" y="39" text-anchor="middle" class="em-mono-warm">9d</text>
          <path d="M168 18 L204 18 M168 36 L204 36" class="em-line-muted" stroke-dasharray="2 2" />
          <text x="236" y="21" text-anchor="middle" class="em-mono-ac">#427</text>
          <text x="236" y="39" text-anchor="middle" class="em-mono-warm">#287</text>
        </svg>
      </div>`;
    case 'pretrain':
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <path d="M22 25 C100 24, 180 20, 246 17 L246 37 C180 34, 100 30, 22 29 Z" class="em-fill-ok" />
          <line x1="22" y1="27" x2="246" y2="27" class="em-line-ok" />
          ${Array.from({ length: 8 }, (_, i) => {
            const x = 36 + i * 28;
            return `<line x1="${x}" y1="12" x2="${x}" y2="42" class="em-line-muted" />
              <circle cx="${x}" cy="27" r="2.6" class="em-dot-ok" />`;
          }).join('')}
          <path d="M246 27 Q266 27, 266 12 Q266 5, 140 5 Q18 5, 18 22" class="em-line-ac" stroke-dasharray="3 2.5" opacity="0.65" />
        </svg>
      </div>`;
    case 'sft':
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <rect x="14" y="10" width="128" height="34" rx="2" class="em-box-hatch" />
          <rect x="148" y="10" width="118" height="34" rx="2" class="em-box-ok" />
          <line x1="145" y1="6" x2="145" y2="48" class="em-line-warm" stroke-width="2" />
          <line x1="22" y1="20" x2="256" y2="20" class="em-line-ac" />
          <line x1="256" y1="35" x2="152" y2="35" class="em-line-warm" stroke-width="1.8" />
          <circle cx="149" cy="35" r="3.5" class="em-dot-warm" />
          <text x="78" y="37" text-anchor="middle" class="em-mono-muted">−100 · grad=0</text>
          <text x="206" y="31" text-anchor="middle" class="em-mono-ok">LOSS</text>
        </svg>
      </div>`;
    case 'rlhf':
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <path d="M30 27 C86 27, 108 11, 188 11" class="em-line-ok" stroke-width="2.6" />
          <path d="M30 27 C86 27, 108 18, 188 18" class="em-line-ok" stroke-width="1.6" opacity="0.8" />
          <path d="M30 27 C86 27, 108 24, 188 24" class="em-line-ok" stroke-width="1" opacity="0.55" />
          <path d="M30 27 C86 27, 108 32, 188 32" class="em-line-warm" stroke-width="0.9" opacity="0.55" />
          <path d="M30 27 C86 27, 108 38, 188 38" class="em-line-warm" stroke-width="0.8" opacity="0.4" />
          <path d="M30 27 C86 27, 108 44, 188 44" class="em-line-warm" stroke-width="0.7" opacity="0.3" />
          <line x1="114" y1="27.5" x2="262" y2="27.5" class="em-line-muted" stroke-dasharray="3 2.5" />
          <path d="M30 20 Q135 2, 232 10" class="em-line-plum" stroke-dasharray="4 3" />
          <circle cx="30" cy="27" r="3.5" class="em-dot-plum" />
          <text x="228" y="19" text-anchor="middle" class="em-mono-ok">↑ A&gt;0</text>
          <text x="228" y="42" text-anchor="middle" class="em-mono-warm">↓ A&lt;0</text>
        </svg>
      </div>`;
    case 'inference':
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <rect x="18" y="15" width="54" height="24" rx="2" class="em-box-ac" />
          <text x="45" y="30" text-anchor="middle" class="em-mono-ac">P1 共享</text>
          <path d="M72 22 C102 22, 108 15, 134 15" class="em-line-ac" />
          <path d="M72 32 C102 32, 108 39, 134 39" class="em-line-ok" />
          <rect x="134" y="7" width="34" height="16" rx="2" class="em-box-muted" /><text x="151" y="18" text-anchor="middle" class="em-mono-muted">P5</text>
          <rect x="176" y="7" width="34" height="16" rx="2" class="em-box-muted" /><text x="193" y="18" text-anchor="middle" class="em-mono-muted">P2</text>
          <rect x="134" y="31" width="34" height="16" rx="2" class="em-box-ok" /><text x="151" y="42" text-anchor="middle" class="em-mono-ok">P4</text>
          <rect x="176" y="31" width="34" height="16" rx="2" class="em-box-ok" /><text x="193" y="42" text-anchor="middle" class="em-mono-ok">P9</text>
          <text x="242" y="30" text-anchor="middle" class="em-mono-muted">64 tok</text>
        </svg>
      </div>`;
    case 'industrial':
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <path d="M16 44 L76 14 L142 14" class="em-line-ac" stroke-width="1.6" />
          <circle cx="48" cy="28" r="2.8" class="em-dot-warm" />
          <circle cx="112" cy="14" r="2.8" class="em-dot-ok" />
          <line x1="76" y1="14" x2="76" y2="44" class="em-line-muted" stroke-dasharray="2 2" />
          <rect x="164" y="10" width="22" height="14" rx="1.5" class="em-box-ac" />
          <rect x="192" y="10" width="22" height="14" rx="1.5" class="em-box-ok" />
          <rect x="220" y="10" width="22" height="14" rx="1.5" class="em-box-warm" />
          <rect x="248" y="10" width="18" height="14" rx="1.5" class="em-box-muted" />
          <path d="M175 24 L175 36 L257 36 L257 24 M203 24 L203 36 M231 24 L231 36" class="em-line-ok" />
          <text x="76" y="51" text-anchor="middle" class="em-mono-muted">Roofline</text>
          <text x="216" y="48" text-anchor="middle" class="em-mono-ok">ZeRO / 3D / EP</text>
        </svg>
      </div>`;
    default:
      return `<div class="course-art" aria-hidden="true">
        <svg viewBox="0 0 280 54" width="280" height="54">
          <line x1="20" y1="36" x2="210" y2="36" class="em-line-ac" />
          <path d="M68 32 Q100 10, 132 32" class="em-line-warm" />
          <path d="M132 32 Q164 10, 196 32" class="em-line-warm" />
          <path d="M68 31 Q132 2, 196 31" class="em-line-warm" stroke-dasharray="2.5 2.5" opacity="0.65" />
          ${Array.from({ length: 12 }, (_, i) => {
            const x = 20 + i * 16;
            const isQ = (i + 1) % 4 === 0;
            return isQ
              ? `<polygon points="${x},30 ${x + 4},36 ${x},42 ${x - 4},36" class="em-dot-warm" />`
              : `<line x1="${x}" y1="31" x2="${x}" y2="41" class="em-line-ac" />`;
          }).join('')}
          <text x="244" y="31" text-anchor="middle" class="em-mono-warm">3 : 1</text>
          <text x="244" y="43" text-anchor="middle" class="em-mono-muted">256→8</text>
        </svg>
      </div>`;
  }
}

// ---- Home View ----
function homeMarkup() {
  const resumeLesson = lessonMap.get(lastLesson) || orderedLessons[0];
  const hasResume = completed.size > 0 || (resumeLesson && resumeLesson.id !== firstLessonId);
  const compactLabs = experiments.filter(x => !['rl-algo', 'qwen4', 'frontier'].includes(x.id));

  return `<section class="hero-broadsheet">
    <div class="hero-masthead-row">
      <div class="hero-copy">
        <span class="hero-issue"><i aria-hidden="true"></i>EDITION 10.0 · ${content.groups.length} PARTS · ${content.lessons.length} CHAPTERS · ${labCount} LABS · UPSTREAM ${esc(content.upstream?.commit || '96de892')}</span>
        <h1>从 <span class="token-type" tabindex="0" title="MiniMind-3 真实 BPE 切分：To #1671 · k #110 · en #327"><span class="tt-piece"><b>To</b><sub>1671</sub></span><span class="tt-piece"><b>k</b><sub>110</sub></span><span class="tt-piece"><b>en</b><sub>327</sub></span></span> 到推理引擎，<br/>把大模型彻底读透。</h1>
      </div>
      <div class="hero-aside">
        <p class="hero-lead">以 64M MiniMind-3 真实 PyTorch 源码为骨架，融合直觉类比、手算账本与 ${labCount} 台正文直嵌铜版交互仪器，一气贯通分词、Transformer、SFT、LoRA、RLHF、vLLM 分页、FlashAttention、3D 并行与 10 道大厂高频手撕题。</p>
        <div class="hero-actions">
          <a class="button primary" href="${navTo(resumeLesson.id)}">${icon('book')}${hasResume ? `继续阅读 §${esc(resumeLesson.number)}` : '开始阅读 §1.1'} ${icon('arrow')}</a>
          <a class="button ghost" href="#/labs">${icon('flask')}${labCount} 个实验室</a>
          <a class="button ghost" href="#/training">${icon('gpu')}GPU 实录</a>
        </div>
        <div class="hero-metrics-inline" aria-label="手册规模概览">
          <span><strong>${content.lessons.length}</strong> 精编章节 (~${totalCharsK}k 字)</span>
          <i>·</i>
          <span><strong>${labCount}</strong> 交互实验</span>
          <i>·</i>
          <span><strong>${srcCount}</strong> Python 源码</span>
          <i>·</i>
          <span><strong>${completed.size}/${content.lessons.length}</strong> 已读</span>
        </div>
      </div>
    </div>

    <div class="hero-instrument" id="neural-hero">${neuralSceneMarkup()}</div>
  </section>

  <nav class="pipeline-ribbon" aria-label="七篇全链路快速导航">
    ${content.groups.map(g => {
      const first = content.lessons.find(l => l.group === g.id);
      return `<a class="pipe-node" href="${navTo(first.id)}">
        <span>${esc(g.number)}</span>
        <div><strong>${esc(g.short)}</strong><small>Part ${esc(g.roman)} · ${content.lessons.filter(l => l.group === g.id).length} 节</small></div>
      </a>`;
    }).join('')}
  </nav>

  <section class="home-section">
    <div class="section-heading">
      <div class="section-heading-left">
        <span class="eyebrow">CURRICULUM SPECIMENS · FIG. 02 – 08</span>
        <h2>六大核心篇 + 工业进阶与面试</h2>
        <p>由浅入深编排为 ${content.groups.length} 篇 ${content.lessons.length} 节均衡长文，所有历史 61 条 <code>#/read/n-*</code> 书签自动重定向。</p>
      </div>
      <a class="text-button" href="${navTo(firstLessonId)}">从 §1.1 开始 ${icon('arrow')}</a>
    </div>
    <div class="course-grid">
      ${content.groups.map((g, gIdx) => {
        const ls = content.lessons.filter(l => l.group === g.id);
        const doneCount = ls.filter(l => completed.has(l.id)).length;
        const pct = ls.length ? Math.round((doneCount / ls.length) * 100) : 0;
        const totalMin = ls.reduce((s, l) => s + (l.minutes || 5), 0);
        const figNo = `FIG. ${String(gIdx + 2).padStart(2, '0')}`;
        const isWide = g.id === 'industrial';
        if (isWide) {
          return `<article class="course-card course-${esc(g.id)} is-wide">
            <div class="course-top-row">
              <span class="course-number">${figNo} · PART ${esc(g.roman)} · NEW IN V10</span>
              <span class="course-count-chip ${doneCount === ls.length && ls.length ? 'is-done' : ''}">${doneCount > 0 ? `${doneCount}/${ls.length} 已读` : `${ls.length} 节 · ~${totalMin}m · 含 10 道手撕题与开源地图`}</span>
            </div>
            <div class="course-wide-body">
              <div class="course-wide-lead">
                <div class="course-title-band">
                  <span class="course-numeral" aria-hidden="true">${esc(g.number)}</span>
                  <div class="course-info">
                    <h3><a href="${navTo(ls[0].id)}">${esc(g.title)}</a></h3>
                    <p>${esc(g.description)}</p>
                  </div>
                </div>
                ${partSketch(g.id)}
                <div class="course-progress-track" aria-hidden="true"><i style="width:${pct}%"></i></div>
                <a class="course-bottom" href="${navTo(ls[0].id)}"><span>进入第 ${esc(g.number)} 篇（工业进阶与面试）</span>${icon('arrow')}</a>
              </div>
              <ul class="course-chapters is-wide-list">
                ${ls.map(l => {
                  const pLab = l.lab ? experiments.find(x => x.id === l.lab) : null;
                  return `<li><a class="ch-main-link" href="${navTo(l.id)}"><span class="ch-num">§${esc(l.number)}</span><span class="ch-title">${esc(l.title)}</span><i class="ch-dot ${completed.has(l.id) ? 'is-done' : ''}" aria-hidden="true"></i></a>${pLab ? `<a class="ch-lab-pill" href="#/lab/${pLab.id}" title="直达配套实验：Lab ${esc(pLab.no)} · ${esc(pLab.short)}">L${esc(pLab.no)}</a>` : ''}</li>`;
                }).join('')}
              </ul>
            </div>
          </article>`;
        }
        return `<article class="course-card course-${esc(g.id)}">
          <div class="course-top-row">
            <span class="course-number">${figNo} · PART ${esc(g.roman)}</span>
            <span class="course-count-chip ${doneCount === ls.length && ls.length ? 'is-done' : ''}">${doneCount > 0 ? `${doneCount}/${ls.length} 已读` : `${ls.length} 节 · ~${totalMin}m`}</span>
          </div>
          <div class="course-title-band">
            <span class="course-numeral" aria-hidden="true">${esc(g.number)}</span>
            <div class="course-info">
              <h3><a href="${navTo(ls[0].id)}">${esc(g.title)}</a></h3>
              <p>${esc(g.description)}</p>
            </div>
          </div>
          ${partSketch(g.id)}
          <ul class="course-chapters">
            ${ls.map(l => {
              const pLab = l.lab ? experiments.find(x => x.id === l.lab) : null;
              return `<li><a class="ch-main-link" href="${navTo(l.id)}"><span class="ch-num">§${esc(l.number)}</span><span class="ch-title">${esc(l.title)}</span><i class="ch-dot ${completed.has(l.id) ? 'is-done' : ''}" aria-hidden="true"></i></a>${pLab ? `<a class="ch-lab-pill" href="#/lab/${pLab.id}" title="直达配套实验：Lab ${esc(pLab.no)} · ${esc(pLab.short)}">L${esc(pLab.no)}</a>` : ''}</li>`;
            }).join('')}
          </ul>
          <div class="course-progress-track" aria-hidden="true"><i style="width:${pct}%"></i></div>
          <a class="course-bottom" href="${navTo(ls[0].id)}"><span>进入第 ${esc(g.number)} 篇</span>${icon('arrow')}</a>
        </article>`;
      }).join('')}
    </div>
  </section>

  <section class="home-section">
    <div class="section-heading">
      <div class="section-heading-left">
        <span class="eyebrow">INTERACTIVE WORKBENCHES · ${labCount} LABS</span>
        <h2>让公式与架构真正动起来</h2>
        <p>全部在浏览器本地实时计算，参数与词表 ID 严格对照 MiniMind-3 源码与公开论文。</p>
      </div>
      <a class="text-button" href="#/labs">全部 ${labCount} 个实验 ${icon('arrow')}</a>
    </div>
    <div class="spotlight-grid">
      <a href="#/lab/rl-algo" class="spotlight-lab">
        <div class="spotlight-head"><span>${icon('spark')}LAB 13 · RLHF 对照</span>${icon('arrow')}</div>
        <div class="spot-visual spot-rl" aria-hidden="true">
          ${[86, 66, 40, 30, 18, 12].map((h, i) => `<i class="${i < 3 ? 'pos' : 'neg'}" style="--h:${h}%"></i>`).join('')}
          <b class="spot-line">GSPO sᵢ ≈ 1.000</b>
        </div>
        <h3>PPO · GRPO · CISPO · GSPO</h3>
        <p>拖动 G=6 组内奖励，直观观察 Token 级裁剪如何截断反思梯度，以及序列级 GSPO 如何稳住 MoE。</p>
        <span class="spot-cta">打开 RL 稳定性工作台 ${icon('arrow')}</span>
      </a>
      <a href="#/lab/qwen4" class="spotlight-lab">
        <div class="spotlight-head"><span>${icon('orbit')}LAB 18 · QWEN4-35B-A3B</span>${icon('arrow')}</div>
        <div class="spot-visual spot-q4" aria-hidden="true">
          ${Array.from({ length: 32 }, (_, i) => `<i class="${[2, 7, 11, 15, 19, 22, 27, 30].includes(i) ? 'on' : (i % 4 === 3 ? 'qsa' : '')}"></i>`).join('')}
        </div>
        <h3>3:1 混合注意力 &amp; 256 专家</h3>
        <p>点开 40 层 GatedDeltaNet + QSA 堆叠与 Layer-2 Engram 查表，测算 1M 上下文显存缩放。</p>
        <span class="spot-cta">打开 Qwen4 架构工作台 ${icon('arrow')}</span>
      </a>
      <a href="#/lab/frontier" class="spotlight-lab">
        <div class="spotlight-head"><span>${icon('trend')}LAB 19 · AA INDEX v5.0.2</span>${icon('arrow')}</div>
        <div class="spot-visual spot-fr" aria-hidden="true">
          <svg viewBox="0 0 220 52">
            <line x1="8" y1="10" x2="212" y2="10" stroke="currentColor" stroke-dasharray="3 3" opacity="0.3" />
            <circle cx="188" cy="18" r="8" class="sf-res" />
            <circle cx="142" cy="25" r="6" class="sf-res" />
            <circle cx="128" cy="28" r="5.5" class="sf-open" />
            <circle cx="96" cy="31" r="5" class="sf-open" />
            <circle cx="72" cy="34" r="4.5" class="sf-open" />
            <circle cx="34" cy="36" r="5.5" class="sf-hi" />
          </svg>
          <b class="spot-line">2026-12 TOP 19</b>
        </div>
        <h3>全球开源模型前沿图谱</h3>
        <p>实时对照 Kimi K3.1 Pro、DeepSeek V4.1、GLM-5.3、Hy4 与 Qwen4 稀疏度、智能度与单价。</p>
        <span class="spot-cta">打开 2026-12 榜单图谱 ${icon('arrow')}</span>
      </a>
    </div>
    <div class="quick-labs-grid">
      ${compactLabs.map(e => `<a class="quick-lab-card" href="#/lab/${e.id}">
        <span class="quick-lab-no">${esc(e.no)}</span>
        <div>
          <h4>${esc(e.short)}</h4>
          <p>${esc(e.description)}</p>
        </div>
        <span class="quick-lab-arrow">${icon('arrow')}</span>
      </a>`).join('')}
    </div>
  </section>

  <section class="home-section">
    <div class="colab-banner has-reg-marks" id="home-colab-banner">
      <div class="colab-banner-main">
        <span class="colab-badge" data-banner-badge>FIG. 09 · GOOGLE COLAB GPU FLIGHT RECORDER</span>
        <h3>四阶段真实训练实录：Pretrain → SFT → DPO → RLVR</h3>
        <p data-banner-desc>基于本仓库真实 PyTorch 源码与 HuggingFace MiniMind 数据集，100% 读取自实测 JSON 日志，同步对比 Token-level 与 GSPO 序列级比率偏离。</p>
      </div>
      <div class="colab-banner-stats" data-banner-stats>
        <div><span>实训卡型</span><strong>Tesla T4</strong></div>
        <div><span>训练阶段</span><strong>4 Stages</strong></div>
        <div><span>数据来源</span><strong>100% 实测</strong></div>
      </div>
      <a class="button primary" href="#/training">打开飞行记录仪 ${icon('arrow')}</a>
    </div>
  </section>

  <section class="home-section">
    <div class="archive-strip">
      <div class="archive-strip-copy">
        ${icon('book')}
        <div>
          <h3>精编教程、源码浏览器与原始归档，三者一体对照</h3>
          <p>已同步 <code>jingyaogong/minimind @ ${esc(content.upstream?.commit || '96de892')}</code>（${esc(content.upstream?.date || '')}）。仓库根目录原始 <code>学习笔记.md</code> 与 153 行分词器中文注释均保持只读零改动，可随时下载归档。</p>
        </div>
      </div>
      <div class="archive-actions">
        <a class="button ghost" href="#/read/c-07-6">${icon('orbit')}同类开源项目地图</a>
        <a class="button ghost" href="#/source">${icon('code')}浏览 ${srcCount} 个源码</a>
        <a class="button ghost" href="${base}learning-notes.md" download="MiniMind学习笔记.md">下载历史原始笔记 ${icon('arrow')}</a>
      </div>
    </div>
  </section>

  <section class="home-section">
    <div class="companion-stack">
      ${twinStarBannerMarkup()}
      ${govDeployBannerMarkup()}
    </div>
  </section>

  <section class="home-section home-oss-section">
    ${ossSupportCardMarkup('home')}
  </section>`;
}

async function hydrateHomeBanner(isAlive) {
  const banner = document.querySelector('#home-colab-banner');
  if (!banner) return;
  const data = await loadTrainingRun();
  if (!isAlive() || !banner.isConnected || data.status !== 'completed') return;
  const pt = data.stages?.pretrain;
  const dpo = data.stages?.dpo;
  const rl = data.stages?.rlvr;
  const badge = banner.querySelector('[data-banner-badge]');
  const desc = banner.querySelector('[data-banner-desc]');
  const stats = banner.querySelector('[data-banner-stats]');
  if (badge) badge.textContent = `✓ 已实训 · ${data.hardware?.gpu || 'Colab GPU'}`;
  if (desc) desc.textContent = `总耗时 ${(data.total_elapsed_s / 60).toFixed(1)} 分钟（${data.hardware?.dtype || 'bf16'}）· 全部曲线、显存与生成对话对比来自真实 GPU 日志。`;
  if (stats) {
    stats.innerHTML = `
      ${pt ? `<div><span>Pretrain Loss</span><strong>${pt.loss_start.toFixed(2)}→${pt.loss_end.toFixed(2)}</strong></div>` : ''}
      ${dpo ? `<div><span>DPO 胜率</span><strong>${(dpo.chosen_acc_end * 100).toFixed(0)}%</strong></div>` : ''}
      ${rl ? `<div><span>RLVR 样本</span><strong>${rl.total_rollouts} 条</strong></div>` : ''}
    `;
  }
}

// ---- Labs Views (V8.1 Swiss Copperplate Specimen Plates) ----
function labEmblem(id) {
  switch (id) {
    case 'tokens':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="2" y="7" width="16" height="16" rx="1.5" class="em-box" />
        <path d="M18 15 C26 15,28 8,36 8 M18 15 C26 15,28 15,36 15 M18 15 C26 15,28 22,36 22" class="em-line" fill="none" />
        <rect x="36" y="5" width="12" height="5" rx="1" class="em-fill-a" />
        <rect x="36" y="12.5" width="12" height="5" rx="1" class="em-fill-w" />
        <rect x="36" y="20" width="12" height="5" rx="1" class="em-fill-w" />
        <path d="M48 7.5 C55 7.5,58 10,66 10 M48 15 C55 15,58 20,66 20 M48 22.5 C55 22.5,58 20,66 20" class="em-line-ok" fill="none" />
        <rect x="66" y="6" width="19" height="8" rx="1.5" class="em-fill-ok" />
        <rect x="66" y="16" width="19" height="8" rx="1.5" class="em-box-w" />
      </svg>`;
    case 'training':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <line x1="6" y1="10" x2="78" y2="10" class="em-line" />
        <rect x="6" y="6" width="12" height="8" rx="1" class="em-fill-a" />
        <rect x="25" y="6" width="12" height="8" rx="1" class="em-fill-a" />
        <rect x="44" y="6" width="12" height="8" rx="1" class="em-fill-ok" />
        <rect x="63" y="6" width="14" height="8" rx="1" class="em-box-w" />
        <path d="M77 10 C84 10,84 22,76 22 L12 22 C4 22,4 14,6 11" class="em-line-w" stroke-dasharray="3 2" fill="none" />
        <circle cx="44" cy="22" r="2.2" class="em-dot-w" />
      </svg>`;
    case 'attention':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="4" y="4" width="6" height="6" class="em-fill-a" />
        <rect x="4" y="12" width="6" height="6" class="em-fill-a" opacity="0.45" />
        <rect x="12" y="12" width="6" height="6" class="em-fill-a" />
        <rect x="4" y="20" width="6" height="6" class="em-fill-a" opacity="0.7" />
        <rect x="12" y="20" width="6" height="6" class="em-fill-a" opacity="0.3" />
        <rect x="20" y="20" width="6" height="6" class="em-fill-w" />
        <rect x="12" y="4" width="14" height="6" class="em-muted" opacity="0.3" />
        <line x1="42" y1="5" x2="42" y2="25" class="em-line" />
        <path d="M42 6 C68 6,68 24,42 24 M42 13 C58 13,58 24,42 24" class="em-line" fill="none" />
        <circle cx="42" cy="24" r="2.5" class="em-dot-w" />
        <circle cx="42" cy="6" r="1.8" class="em-dot-a" />
      </svg>`;
    case 'labels':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="4" y="4" width="38" height="7" rx="1" class="em-box" />
        <rect x="46" y="4" width="36" height="7" rx="1" class="em-fill-ok" opacity="0.5" />
        <line x1="20" y1="11" x2="28" y2="19" class="em-muted" stroke-dasharray="2 2" />
        <line x1="40" y1="11" x2="49" y2="19" class="em-line-ok" />
        <line x1="56" y1="11" x2="64" y2="19" class="em-line-ok" />
        <rect x="4" y="19" width="38" height="7" rx="1" class="em-box-w" opacity="0.4" />
        <rect x="46" y="19" width="36" height="7" rx="1" class="em-fill-ok" />
        <line x1="44" y1="16" x2="44" y2="29" class="em-line-w" stroke-width="2" />
      </svg>`;
    case 'cache':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        ${[0, 1, 2, 3].map(i => `<rect x="${4 + i * 11}" y="6" width="8" height="11" rx="1" class="em-box" />`).join('')}
        <rect x="48" y="6" width="8" height="11" rx="1" class="em-fill-ok" />
        <path d="M8 17 C8 25,52 25,52 17 M19 17 C19 23,52 23,52 17 M30 17 C30 21,52 21,52 17" class="em-line-ok" fill="none" opacity="0.7" />
        <polyline points="62,24 72,18 84,6" class="em-line-w" fill="none" stroke-dasharray="2 2" />
        <polyline points="62,24 72,22 84,19" class="em-line-ok" fill="none" />
      </svg>`;
    case 'sampling':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <path d="M4 7 L24 7 M4 15 C14 15,14 23,24 23 M4 23 C14 23,14 15,24 15" class="em-line" fill="none" />
        <line x1="28" y1="19" x2="46" y2="19" class="em-line-w" stroke-dasharray="2 1.5" />
        <rect x="30" y="5" width="12" height="5" rx="1" class="em-fill-ok" />
        <rect x="30" y="12" width="12" height="5" rx="1" class="em-fill-a" />
        <rect x="52" y="5" width="32" height="5" rx="1" class="em-fill-ok" />
        <rect x="52" y="12" width="18" height="5" rx="1" class="em-fill-a" />
        <rect x="52" y="19" width="7" height="5" rx="1" class="em-muted" opacity="0.4" />
      </svg>`;
    case 'lr':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="4" y="6" width="12" height="18" class="em-fill-w" opacity="0.2" />
        <path d="M4 24 L16 6 C30 6,38 22,58 22" class="em-line" fill="none" stroke-width="1.6" />
        <line x1="4" y1="22" x2="58" y2="22" class="em-line-w" stroke-dasharray="2 2" />
        <path d="M64 21 A10 10 0 0 1 84 21" class="em-box" />
        <line x1="74" y1="21" x2="80" y2="13" class="em-line-ok" />
        <circle cx="80" cy="13" r="1.8" class="em-dot-ok" />
      </svg>`;
    case 'dpo':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <line x1="6" y1="15" x2="42" y2="15" class="em-muted" stroke-dasharray="2 2" />
        <path d="M6 15 C18 15,24 6,40 6" class="em-line-ok" fill="none" stroke-width="1.8" />
        <path d="M6 15 C18 15,24 24,40 24" class="em-line-w" fill="none" stroke-width="1.6" />
        <path d="M50 5 C60 14,68 22,84 24" class="em-line" fill="none" stroke-width="1.6" />
        <circle cx="67" cy="18" r="2.3" class="em-dot-a" />
      </svg>`;
    case 'rl-algo':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <path d="M4 15 C14 15,16 6,28 6 M4 15 C14 15,16 12,28 12" class="em-line-ok" fill="none" />
        <path d="M4 15 C14 15,16 20,28 20 M4 15 C14 15,16 25,28 25" class="em-line-w" fill="none" />
        <rect x="36" y="12" width="48" height="7" class="em-fill-a" opacity="0.16" />
        <polyline points="36,16 44,14 50,5 56,17 64,25 72,15 78,8 84,16" class="em-line" fill="none" />
        <line x1="36" y1="15.5" x2="84" y2="15.5" class="em-line-ok" stroke-width="1.7" />
        <circle cx="50" cy="5" r="2" class="em-dot-w" />
      </svg>`;
    case 'qwen4':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <line x1="4" y1="16" x2="54" y2="16" class="em-line" />
        ${[8, 14, 20, 32, 38, 44].map(x => `<line x1="${x}" y1="11" x2="${x}" y2="21" class="em-line" />`).join('')}
        <polygon points="26,11 30,16 26,21 22,16" class="em-dot-w" />
        <polygon points="50,11 54,16 50,21 46,16" class="em-dot-w" />
        <path d="M26 11 Q38 2 50 11" class="em-line-w" fill="none" />
        ${[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => `<rect x="${60 + c * 6}" y="${6 + r * 5}" width="4" height="3.5" class="${(r + c) === 2 || (r === 2 && c === 3) ? 'em-fill-ok' : 'em-muted'}" opacity="${(r + c) === 2 || (r === 2 && c === 3) ? 1 : 0.35}" />`).join('')).join('')}
      </svg>`;
    case 'colab-run':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <polyline points="4,7 16,13 30,17 44,19 56,21 70,22 84,23" class="em-line" fill="none" stroke-width="1.6" />
        <polyline points="4,23 22,20 40,15 58,10 84,7" class="em-line-ok" fill="none" stroke-dasharray="3 2" />
        <line x1="56" y1="4" x2="56" y2="26" class="em-line-w" stroke-dasharray="2 2" />
        <circle cx="56" cy="21" r="2.2" class="em-dot-a" />
      </svg>`;
    case 'transformer':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <line x1="4" y1="8" x2="84" y2="8" class="em-line-ok" stroke-width="1.6" />
        <path d="M12 8 C12 22,14 22,20 22 L42 22 C46 22,46 14,46 8" class="em-line" fill="none" />
        <rect x="20" y="17" width="18" height="9" rx="1" class="em-fill-a" />
        <circle cx="46" cy="8" r="2.6" class="em-dot-ok" />
        <path d="M54 8 C54 22,56 22,60 22 L76 22 C78 22,78 14,78 8" class="em-line-w" fill="none" />
        <rect x="60" y="17" width="14" height="9" rx="1" class="em-fill-w" />
        <circle cx="78" cy="8" r="2.6" class="em-dot-ok" />
      </svg>`;
    case 'qkv':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="3" y="10" width="9" height="10" rx="1" class="em-box" />
        <path d="M12 15 L22 6 M12 15 L22 15 M12 15 L22 24" class="em-muted" fill="none" />
        <rect x="22" y="3" width="13" height="6" rx="1" class="em-fill-a" />
        <rect x="22" y="12" width="13" height="6" rx="1" class="em-fill-w" />
        <rect x="22" y="21" width="13" height="6" rx="1" class="em-fill-ok" />
        <path d="M35 6 C46 6,46 14,56 14 M35 15 L56 14" class="em-line" fill="none" />
        <rect x="56" y="10" width="11" height="8" rx="1" class="em-box-w" />
        <path d="M67 14 L75 15 M35 24 C56 24,62 15,75 15" class="em-line-ok" fill="none" />
        <rect x="75" y="9" width="10" height="12" rx="1.5" class="em-fill-ok" />
      </svg>`;
    case 'mha-gqa':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        ${[0, 1, 2, 3].map(i => `<rect x="4" y="${3 + i * 6.5}" width="11" height="4.5" rx="0.8" class="${i < 2 ? 'em-fill-ok' : 'em-fill-a'}" />`).join('')}
        <path d="M15 5.2 C24 5.2,24 9,34 9 M15 11.7 C24 11.7,24 9,34 9 M15 18.2 C24 18.2,24 21,34 21 M15 24.7 C24 24.7,24 21,34 21" class="em-line-ok" fill="none" />
        <rect x="34" y="5" width="12" height="8" rx="1" class="em-box" />
        <rect x="34" y="17" width="12" height="8" rx="1" class="em-box" />
        <line x1="46" y1="9" x2="68" y2="21" class="em-line" opacity="0.6" />
        <line x1="46" y1="21" x2="68" y2="9" class="em-line-w" opacity="0.6" />
        <line x1="46" y1="9" x2="68" y2="9" class="em-line-ok" />
        <line x1="46" y1="21" x2="68" y2="21" class="em-line" />
        <rect x="68" y="5" width="15" height="20" rx="1.5" class="em-box" />
      </svg>`;
    case 'chat-template':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="3" y="4" width="22" height="6" rx="1" class="em-box" />
        <rect x="3" y="12" width="22" height="6" rx="1" class="em-box-w" />
        <rect x="3" y="20" width="22" height="6" rx="1" class="em-fill-ok" opacity="0.55" />
        <path d="M25 7 L38 7 M25 15 L38 15 M25 23 L38 23" class="em-line" fill="none" />
        <rect x="38" y="4" width="12" height="6" rx="1" class="em-fill-a" />
        <rect x="52" y="4" width="32" height="6" rx="1" class="em-muted" opacity="0.35" />
        <rect x="38" y="12" width="14" height="6" rx="1" class="em-fill-w" />
        <rect x="54" y="12" width="30" height="6" rx="1" class="em-box-w" />
        <rect x="38" y="20" width="32" height="6" rx="1" class="em-fill-ok" />
        <rect x="72" y="20" width="12" height="6" rx="1" class="em-fill-a" />
      </svg>`;
    case 'lora':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="24" y="3" width="36" height="10" rx="1" class="em-muted" opacity="0.35" />
        <line x1="4" y1="8" x2="84" y2="8" class="em-line" />
        <path d="M12 8 C12 22,16 22,22 22 M62 22 C70 22,72 14,72 8" class="em-line-ok" fill="none" />
        <polygon points="22,16 39,20 39,24 22,28" class="em-fill-ok" />
        <polygon points="45,20 62,16 62,28 45,24" class="em-fill-ok" />
        <circle cx="72" cy="8" r="2.4" class="em-dot-ok" />
      </svg>`;
    case 'paged-attn':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="3" y="5" width="16" height="7" rx="1" class="em-fill-a" />
        <rect x="3" y="18" width="16" height="7" rx="1" class="em-fill-w" />
        <path d="M19 8.5 C32 8.5,34 6,46 6 M19 21.5 C32 21.5,34 6,46 6 M19 8.5 C32 8.5,34 15,46 15 M19 21.5 C32 21.5,34 24,46 24" class="em-line-ok" fill="none" />
        ${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${46 + c * 13}" y="${3 + r * 9}" width="10" height="6.5" rx="1" class="${r === 0 && c === 0 ? 'em-fill-ok' : (r === 1 && c === 0) ? 'em-fill-a' : (r === 2 && c === 0) ? 'em-fill-w' : 'em-box'}" />`).join('')).join('')}
      </svg>`;
    case 'vram-budget':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <rect x="10" y="6" width="16" height="20" class="em-muted" opacity="0.3" />
        <rect x="36" y="18" width="16" height="8" class="em-fill-a" />
        <rect x="36" y="12" width="16" height="6" class="em-fill-ok" />
        <line x1="4" y1="10" x2="62" y2="10" class="em-line-w" stroke-dasharray="3 1.5" />
        <rect x="66" y="8" width="18" height="4" rx="0.8" class="em-fill-a" />
        <rect x="66" y="14.5" width="12" height="4" rx="0.8" class="em-fill-ok" />
        <rect x="66" y="21" width="7" height="4" rx="0.8" class="em-fill-w" />
      </svg>`;
    case 'flash-attn':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        ${[0, 1, 2].map(r => [0, 1, 2].map(c => c <= r ? `<rect x="${4 + c * 9}" y="${4 + r * 8}" width="7" height="6" rx="0.8" class="${r === 2 && c === 1 ? 'em-fill-a' : 'em-fill-ok'}" />` : `<rect x="${4 + c * 9}" y="${4 + r * 8}" width="7" height="6" rx="0.8" class="em-muted" opacity="0.22" />`).join('')).join('')}
        <path d="M36 25 L56 8 L84 8" class="em-line" fill="none" stroke-width="1.5" />
        <circle cx="46" cy="16.5" r="2.2" class="em-dot-w" />
        <circle cx="72" cy="8" r="2.2" class="em-dot-ok" />
      </svg>`;
    case 'parallel-3d':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        ${[0, 1, 2, 3].map(i => `<rect x="${5 + i * 20}" y="4" width="15" height="16" rx="1.2" class="em-box" /><rect x="${7 + i * 20}" y="7" width="11" height="3.2" class="em-fill-a" /><rect x="${7 + i * 20}" y="11.5" width="11" height="3.2" class="em-fill-ok" /><line x1="${12.5 + i * 20}" y1="20" x2="${12.5 + i * 20}" y2="25" class="em-line-ok" />`).join('')}
        <line x1="12.5" y1="25" x2="72.5" y2="25" class="em-line-ok" stroke-width="1.6" />
        <circle cx="42.5" cy="25" r="2.2" class="em-dot-w" />
      </svg>`;
    case 'scaling-law':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <path d="M6 6 Q26 28, 48 10" class="em-line-ok" fill="none" stroke-width="1.6" />
        <circle cx="27" cy="18" r="2.4" class="em-dot-ok" />
        <circle cx="15" cy="13" r="2.4" class="em-dot-w" />
        <rect x="56" y="4" width="28" height="4.5" rx="0.8" class="em-muted" opacity="0.35" />
        <rect x="61" y="10.5" width="18" height="4.5" rx="0.8" class="em-fill-a" />
        <rect x="65" y="17" width="10" height="4.5" rx="0.8" class="em-fill-ok" />
        <rect x="67.5" y="23.5" width="5" height="3.5" rx="0.6" class="em-fill-w" />
      </svg>`;
    case 'spec-decode':
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        ${[0, 1, 2, 3].map(i => `<rect x="${4 + i * 20}" y="4" width="16" height="7" rx="1" class="em-box" /><rect x="${4 + i * 20}" y="18" width="16" height="8" rx="1" class="${i < 2 ? 'em-fill-ok' : (i === 2 ? 'em-fill-w' : 'em-muted')}" opacity="${i === 3 ? 0.3 : 0.9}" /><line x1="${12 + i * 20}" y1="11" x2="${12 + i * 20}" y2="18" class="${i < 2 ? 'em-line-ok' : 'em-line-w'}" />`).join('')}
      </svg>`;
    default:
      return `<svg class="lab-emblem" viewBox="0 0 88 30" aria-hidden="true">
        <path d="M12 22 L28 16 L46 12 L76 6" class="em-line-ok" stroke-dasharray="3 2" fill="none" />
        <circle cx="12" cy="22" r="3" class="em-dot-ok" />
        <circle cx="28" cy="16" r="2.6" class="em-dot-a" />
        <circle cx="46" cy="12" r="3.4" class="em-dot-a" />
        <circle cx="54" cy="20" r="2.5" class="em-dot-a" opacity="0.5" />
        <circle cx="76" cy="6" r="4.2" class="em-dot-w" />
      </svg>`;
  }
}

function labIndexMarkup() {
  return `<div class="page-wrap">
    <div class="page-intro lp-page-intro">
      <span class="eyebrow">INTERACTIVE LABS / ${labCount} COPPERPLATE INSTRUMENTS · ${labStages.length} STAGES</span>
      <h1>交互<span class="accent-text">实验室。</span></h1>
      <p>${labCount} 台无边框瑞士铜版全景 SVG 交互仪器，已按<strong>真实教学先后顺序</strong>归为 ${labStages.length} 大阶段（同时原位直嵌于对应章节正文）：从 UTF-8 / BPE、Transformer &amp; QKV，到预训练显存、ChatML、LoRA、DPO/RL、PagedAttention，再到 FlashAttention、3D 并行、Scaling Law 与投机解码。</p>
      <div class="lab-stage-filters" role="group" aria-label="按教学阶段筛选">
        <button type="button" data-stage-filter="all" aria-pressed="true">全部 ${labCount} 台</button>
        ${labStages.map(st => {
          const cnt = experiments.filter(e => e.stage === st.id).length;
          return `<button type="button" data-stage-filter="${st.id}" aria-pressed="false">${st.roman} · ${esc(st.title)} (${cnt})</button>`;
        }).join('')}
      </div>
    </div>
    ${labStages.map(st => {
      const list = experiments.filter(e => e.stage === st.id);
      const gridCls = (list.length === 2 || list.length === 4) ? 'lab-catalog is-cols-2' : 'lab-catalog';
      return `<section class="lab-stage-block" data-stage-block="${st.id}">
        <div class="lab-stage-head">
          <span class="lab-stage-roman">STAGE ${st.roman}</span>
          <h2>${esc(st.title)}</h2>
          <small>${esc(st.sub)} · ${list.length} 台</small>
        </div>
        <div class="${gridCls}">
          ${list.map(e => `<a href="#/lab/${e.id}" class="lab-catalog-card has-reg-marks">
            <div class="lab-card-top">
              <span class="lab-fig-tag">FIG. L${esc(e.no)}${e.isNew ? '<i class="lab-new-pill">NEW</i>' : ''}</span>
              ${labEmblem(e.id)}
            </div>
            <div class="lab-card-body">
              <span class="lab-serif-no">${esc(e.no)}</span>
              <div>
                <h3>${esc(e.title)}</h3>
                <p>${esc(e.description)}</p>
              </div>
            </div>
            <div class="lab-card-foot">
              <span class="lab-tech">${esc(e.tag)}</span>
              <span class="lab-open-link">进入仪器 ${icon('arrow')}</span>
            </div>
          </a>`).join('')}
        </div>
      </section>`;
    }).join('')}
    <p class="page-footnote">所有实验均在浏览器本地运行。全部 23 台仪器已按课程教学顺序连续编号（<code>01–23</code> / <code>FIG. L01–L23</code>），语义路径 <code>#/lab/&lt;id&gt;</code> 保持不变；教学示意值均已明确标注。</p>
  </div>`;
}

function labPageMarkup(id) {
  const e = experiments.find(x => x.id === id);
  if (!e) return notFoundMarkup();
  const idx = experiments.indexOf(e);
  const prevExp = experiments[(idx - 1 + experiments.length) % experiments.length];
  const nextExp = experiments[(idx + 1) % experiments.length];
  const targetLesson = lessonMap.get(e.lesson);
  return `<div class="page-wrap">
    <div class="lp-single-head">
      <div class="lp-head-top">
        <a href="#/labs" class="back-link">← 全部 ${labCount} 台实验仪器</a>
        <span class="lp-fig-pill">FIG. L${esc(e.no)} · ${esc(e.tag)}</span>
      </div>
      <div class="lp-head-title-row">
        <span class="lp-head-numeral">${esc(e.no)}</span>
        <div>
          <h1>${esc(e.title)}</h1>
          <p>${esc(e.description)}</p>
        </div>
      </div>
      <nav class="lp-switcher" aria-label="切换实验室">
        ${experiments.map(item => `<a href="#/lab/${item.id}" class="${item.id === id ? 'is-active' : ''}" ${item.id === id ? 'aria-current="page"' : ''}><span>${esc(item.no)}</span>${esc(item.short)}</a>`).join('')}
      </nav>
    </div>
    <div id="active-lab"></div>
    <div class="lab-bottom-links">
      <a class="text-button" href="#/lab/${prevExp.id}">← 上一个：${esc(prevExp.short)}</a>
      <a class="button ghost" href="${navTo(e.lesson)}">${icon('book')}阅读对应章节${targetLesson ? ` §${esc(targetLesson.number)}` : ''}</a>
      <a class="text-button" href="#/lab/${nextExp.id}">下一个：${esc(nextExp.short)} ${icon('arrow')}</a>
    </div>
  </div>`;
}

// ---- Reader View (Distill 3-column + Inline Copperplate Lab Embeds) ----
function markdownToHTML(md) {
  const fixed = md
    .split('\n')
    .map(line => {
      const m = line.match(/^:::lab\s+([a-z0-9-]+)(?:\s*\|\s*(.+))?\s*$/i);
      if (m) {
        const lid = esc(m[1].trim());
        const cap = esc((m[2] || '').trim());
        return `\n<div class="inline-lab-slot" data-inline-lab="${lid}" data-inline-caption="${cap}"></div>\n`;
      }
      return line.startsWith('|') ? line.replace(/`[^`]+`/g, s => s.replace(/(?<!\\)\|/g, '\\|')) : line;
    })
    .join('\n');
  return DOMPurify.sanitize(marked.parse(fixed), {
    ADD_ATTR: ['target', 'rel', 'data-inline-lab', 'data-inline-caption'],
    FORBID_TAGS: ['style', 'iframe', 'script'],
  });
}

function renderSidebarNavMarkup(activeId) {
  const pct = content.lessons.length ? (completed.size / content.lessons.length) * 100 : 0;
  return `<div class="reader-sidebar-head">
      <span>课程目录 · ${content.lessons.length} 节</span>
      <button type="button" class="icon-button drawer-close" id="drawer-close" aria-label="关闭目录">${icon('close')}</button>
    </div>
    <nav class="reader-nav-scroll" id="reader-nav" aria-label="六篇章节目录">
      ${content.groups.map(g => {
        const ls = content.lessons.filter(l => l.group === g.id);
        const isOpen = ls.some(l => l.id === activeId);
        return `<details class="nav-group" ${isOpen ? 'open' : ''}>
          <summary>
            <span class="group-number">${esc(g.number)}</span>
            <span>${esc(g.short)}</span>
            ${icon('chevron', 'group-chevron')}
          </summary>
          <div class="nav-lessons">
            ${ls.map(l => {
              const pLab = l.lab ? experiments.find(x => x.id === l.lab) : null;
              return `<div class="nav-lesson-row ${l.id === activeId ? 'active' : ''}">
                <a class="nav-lesson ${l.id === activeId ? 'active' : ''}" href="${navTo(l.id)}" ${l.id === activeId ? 'aria-current="page"' : ''}>
                  <span class="nav-lesson-num">${esc(l.number)}</span>
                  <span>${esc(l.title)}</span>
                  <span class="lesson-dot ${completed.has(l.id) ? 'complete' : ''}" aria-hidden="true"></span>
                </a>
                ${pLab ? `<a class="nav-lab-pill" href="#/lab/${pLab.id}" title="打开 Lab ${esc(pLab.no)} · ${esc(pLab.short)}">L${esc(pLab.no)}</a>` : ''}
              </div>`;
            }).join('')}
          </div>
        </details>`;
      }).join('')}
    </nav>
    <div class="reader-sidebar-foot">
      <div class="reading-progress"><i id="sidebar-progress-bar" style="width:${pct}%"></i></div>
      <span class="progress-caption" id="sidebar-progress-caption">${completed.size} / ${content.lessons.length} 节已读 · 保存在本机</span>
    </div>`;
}

function readerMarkup(id, redirectedFrom = '') {
  const lesson = lessonMap.get(id);
  if (!lesson) return notFoundMarkup();
  lastLesson = id;
  try { localStorage.setItem('minimind-last', id); } catch {}

  const pos = orderedLessons.findIndex(l => l.id === id);
  const prev = pos > 0 ? orderedLessons[pos - 1] : null;
  const next = pos < orderedLessons.length - 1 ? orderedLessons[pos + 1] : null;
  const group = groupMap.get(lesson.group);
  const labIds = Array.isArray(lesson.labs) && lesson.labs.length ? lesson.labs : (lesson.lab ? [lesson.lab] : []);
  const lessonLabs = labIds.map(lid => experiments.find(x => x.id === lid)).filter(Boolean);
  const validSources = (lesson.sources || []).filter(s => sourceSet.has(s.split(':')[0]));

  const prevLabel = prev
    ? (prev.group === lesson.group ? `← 上一节 · §${prev.number}` : `← 上一篇 · ${groupMap.get(prev.group)?.short || ''} §${prev.number}`)
    : '';
  const nextLabel = next
    ? (next.group === lesson.group ? `下一节 · §${next.number} →` : `下一篇 · ${groupMap.get(next.group)?.short || ''} §${next.number} →`)
    : '';

  return `<div class="drawer-scrim" id="drawer-scrim"></div>
  <div class="reader-layout">
    <aside class="reader-sidebar" id="reader-sidebar" aria-label="章节导航">
      ${renderSidebarNavMarkup(id)}
    </aside>

    <article class="reader">
      <nav class="reader-breadcrumb" aria-label="面包屑导航">
        <a href="#/">目录</a>
        <span class="sep">/</span>
        <a href="${navTo(content.lessons.find(l => l.group === group.id).id)}">第 ${esc(group.number)} 篇 · ${esc(group.title)}</a>
        <span class="sep">/</span>
        <span>§${esc(lesson.number)}</span>
      </nav>

      ${redirectedFrom ? `<div class="redirect-notice" role="status"><span>已从历史链接 <code>#/read/${esc(redirectedFrom)}</code> 自动跳转至 V7 精编章节 <code>§${esc(lesson.number)}</code>。</span></div>` : ''}

      <header class="reader-heading">
        <div class="reader-head-top">
          <div>
            <span class="reader-kicker">PART ${esc(group.number)} · ${esc(group.roman)} / SECTION ${esc(lesson.number)}</span>
            <span class="reader-kicker-sub">${esc(group.subtitle || group.title)}</span>
          </div>
          <span class="reader-sec-numeral" aria-hidden="true">§${esc(lesson.number)}</span>
        </div>
        <h1>${esc(lesson.title)}</h1>
        ${lesson.subtitle ? `<p class="reader-subtitle">${esc(lesson.subtitle)}</p>` : ''}
        <div class="reader-meta-row">
          <span class="meta-chip is-level">${esc(lesson.level || '核心')}</span>
          <span class="meta-chip">${icon('clock')}约 ${lesson.minutes} 分钟</span>
          ${validSources.slice(0, 4).map(s => {
            const [file, line] = s.split(':');
            const shortName = file.split('/').pop();
            return `<a class="meta-chip is-src" href="#/source/${encodeURI(file)}${line ? `?line=${line}` : ''}" title="在站内查看 ${esc(file)}">${icon('code')}${esc(shortName)}</a>`;
          }).join('')}
        </div>
      </header>

      ${lesson.takeaways?.length ? `<section class="takeaways-card has-reg-marks" aria-label="本节核心要点">
        <div class="takeaways-title">${icon('bookmark')}<span>本节要点 · KEY TAKEAWAYS</span></div>
        <ul>${lesson.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </section>` : ''}

      ${lessonLabs.length ? `<div class="inline-labs-row ${lessonLabs.length > 1 ? `is-multi cols-${Math.min(3, lessonLabs.length)}` : ''}">
        ${lessonLabs.map(ex => `<a class="inline-lab" href="#/lab/${ex.id}">
          <span class="inline-lab-icon">${icon('flask')}</span>
          <div>
            <small>LAB ${esc(ex.no)} · 动手验证本节概念</small>
            <strong>${esc(lessonLabs.length > 1 ? ex.short : ex.title)}</strong>
          </div>
          ${icon('arrow')}
        </a>`).join('')}
      </div>` : ''}

      <div class="prose-rail-wrap">
        <div class="prose-conductor" id="prose-conductor" aria-hidden="true"><i></i></div>
        <div class="prose">${markdownToHTML(lesson.markdown)}</div>
      </div>

      <div class="lesson-complete">
        <div>
          <strong>把这一节的收获记下来</strong>
          <p>阅读状态仅保存在当前浏览器本地。</p>
        </div>
        <button type="button" class="button ${completed.has(id) ? '' : 'primary'}" data-complete="${esc(id)}">
          ${icon('check')}${completed.has(id) ? '已读 · 点击取消' : '标记本节已读'}
        </button>
      </div>

      ${ossSupportCardMarkup('reader')}

      <nav class="lesson-pagination" aria-label="上下节导航">
        ${prev ? `<a href="${navTo(prev.id)}"><small>${esc(prevLabel)}</small><strong>${esc(prev.title)}</strong></a>` : '<span></span>'}
        ${next ? `<a class="is-next" href="${navTo(next.id)}"><small>${esc(nextLabel)}</small><strong>${esc(next.title)}</strong></a>` : `<a class="is-next" href="#/training"><small>继续实训 →</small><strong>打开 Colab GPU 飞行记录仪</strong></a>`}
      </nav>
    </article>

    <aside class="toc" aria-label="本节目录">
      <span class="eyebrow">ON THIS PAGE</span>
      <nav id="toc-links"></nav>
      <div class="toc-links-foot">
        <a class="toc-labs" href="#/labs">${icon('flask')}交互实验室 (${labCount})</a>
        <a class="toc-labs" href="#/training">${icon('gpu')}Colab GPU 实训</a>
        <a class="toc-labs" href="#/source">${icon('code')}源码浏览器 (${srcCount})</a>
        <a class="toc-labs" href="${NANOVLLM_SITE_URL}" target="_blank" rel="noopener noreferrer">${icon('external')}Nano-vLLM 推理站</a>
        <a class="toc-labs" href="${GOV_LLM_SITE_URL}" target="_blank" rel="noopener noreferrer">${icon('external')}政务部署方案</a>
      </div>
    </aside>
  </div>`;
}

function notFoundMarkup() {
  return `<div class="page-wrap">
    <div class="page-intro">
      <span class="eyebrow">404 / PAGE NOT FOUND</span>
      <h1>这页内容还不存在。</h1>
      <p>你可以返回目录，或按 <code>${isMac ? '⌘K' : 'Ctrl+K'}</code> 搜索章节与源码。</p>
    </div>
    <a class="button primary" href="#/">返回目录 ${icon('arrow')}</a>
  </div>`;
}

// ---- Theme-aware SVG figures & Mermaid ----
function normalizeNoteImage(rawSrc) {
  return rawSrc.replace(/^\.\//, '');
}
function isThemedSvg(canonical) {
  return /learn-(training-loop|label-mask|kv-cache)\.svg$/.test(canonical);
}
function themedImage(source) {
  const canonical = normalizeNoteImage(source).replace(/\.light\.svg$/, '.svg');
  return currentTheme() === 'light' && isThemedSvg(canonical)
    ? canonical.replace(/\.svg$/, '.light.svg')
    : canonical;
}
function updateReadingImages() {
  document.querySelectorAll('.prose img[data-source]').forEach(img => {
    img.src = base + themedImage(img.dataset.source);
  });
}

async function refreshDiagrams(version = renderVersion) {
  const wrappers = [...document.querySelectorAll('.mermaid-diagram[data-source]')];
  if (!wrappers.length) return;
  const request = ++diagramRequest;
  const theme = currentTheme();
  const { default: mermaid } = await import('mermaid');
  if (version !== renderVersion || request !== diagramRequest) return;

  const themeVariables = theme === 'dark'
    ? {
        darkMode: true,
        background: '#181b1f',
        primaryColor: '#1b2f30',
        primaryTextColor: '#edeae3',
        primaryBorderColor: '#4c8e8a',
        secondaryColor: '#29221c',
        secondaryTextColor: '#edeae3',
        secondaryBorderColor: '#a66544',
        tertiaryColor: '#1f2329',
        tertiaryTextColor: '#edeae3',
        tertiaryBorderColor: '#3d444d',
        lineColor: '#7eb6b1',
        textColor: '#edeae3',
        mainBkg: '#1b2f30',
        nodeBorder: '#4c8e8a',
        clusterBkg: '#14171b',
        clusterBorder: '#3d444d',
        edgeLabelBackground: '#181b1f',
        actorBkg: '#1b2f30',
        actorBorder: '#5ec4be',
        actorTextColor: '#edeae3',
        signalColor: '#edeae3',
        signalTextColor: '#edeae3',
        noteBkgColor: '#2e2019',
        noteBorderColor: '#a66544',
        noteTextColor: '#edeae3',
      }
    : {
        darkMode: false,
        background: '#ffffff',
        primaryColor: '#e6f1f1',
        primaryTextColor: '#191c1e',
        primaryBorderColor: '#5c9a9d',
        secondaryColor: '#f7eae3',
        secondaryTextColor: '#191c1e',
        secondaryBorderColor: '#cf8b6b',
        tertiaryColor: '#f2eee6',
        tertiaryTextColor: '#191c1e',
        tertiaryBorderColor: '#c7bfb0',
        lineColor: '#3a7175',
        textColor: '#191c1e',
        mainBkg: '#e6f1f1',
        nodeBorder: '#5c9a9d',
        clusterBkg: '#faf8f4',
        clusterBorder: '#c7bfb0',
        edgeLabelBackground: '#ffffff',
        actorBkg: '#e6f1f1',
        actorBorder: '#155e63',
        actorTextColor: '#191c1e',
        signalColor: '#191c1e',
        signalTextColor: '#191c1e',
        noteBkgColor: '#f7eae3',
        noteBorderColor: '#b5542d',
        noteTextColor: '#191c1e',
      };

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: '"DM Sans", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    themeVariables,
    flowchart: { htmlLabels: true, useMaxWidth: true, curve: 'basis' },
    sequence: { useMaxWidth: true, wrap: true },
    suppressErrorRendering: true,
  });

  for (const wrapper of wrappers) {
    if (version !== renderVersion || request !== diagramRequest) return;
    try {
      const { svg } = await mermaid.render(`mermaid-${++mermaidCounter}`, wrapper.dataset.source);
      if (!wrapper.isConnected || request !== diagramRequest) return;
      wrapper.innerHTML = svg;
      wrapper.dataset.diagramTheme = theme;
    } catch {
      if (!wrapper.isConnected) return;
      wrapper.innerHTML = `<pre class="diagram-source"><code>${esc(wrapper.dataset.source)}</code></pre>`;
    }
  }
}

window.addEventListener('minimind:themechange', () => {
  updateReadingImages();
  refreshDiagrams().catch(err => console.error('图表换肤失败', err));
});

// ---- Semantic Callout Transformer ----
const CALLOUT_LABELS = {
  INTUITION: '直觉类比',
  NOTE: '补充说明',
  TIP: '工程建议',
  WARNING: '避坑提示',
  CHECK: '自测检查',
};

function transformCallouts(prose) {
  prose.querySelectorAll('blockquote').forEach(bq => {
    const firstP = bq.firstElementChild;
    if (!firstP || firstP.tagName !== 'P') return;
    const firstNode = firstP.firstChild;
    if (!firstNode || firstNode.nodeType !== Node.TEXT_NODE) return;

    const text = firstNode.textContent;
    const match = text.match(/^\s*\[!(INTUITION|NOTE|TIP|WARNING|CHECK)\](?:[ \t]*([^\n]*))?(?:\n([\s\S]*))?$/i);
    if (!match) return;

    const kind = match[1].toUpperCase();
    const customTitle = (match[2] || '').trim();
    const restText = match[3] ?? '';

    const defaultLabel = CALLOUT_LABELS[kind] || kind;
    const headingText = customTitle
      ? (customTitle.startsWith(defaultLabel) ? customTitle : `${defaultLabel} · ${customTitle}`)
      : defaultLabel;

    // Update or remove the leading text node / marker paragraph
    if (restText) {
      firstNode.textContent = restText;
    } else {
      firstNode.remove();
      if (firstP.firstChild?.nodeName === 'BR') firstP.firstChild.remove();
      if (!firstP.textContent.trim() && !firstP.children.length) firstP.remove();
    }

    const aside = document.createElement('aside');
    aside.className = `callout callout-${kind.toLowerCase()}`;

    const head = document.createElement('div');
    head.className = 'callout-head';
    head.textContent = headingText;

    const body = document.createElement('div');
    body.className = 'callout-body';
    while (bq.firstChild) body.append(bq.firstChild);

    aside.append(head, body);
    bq.replaceWith(aside);
  });
}

// ---- Lightbox ----
const lightboxModal = document.querySelector('#lightbox-modal');
const lightboxImg = document.querySelector('#lightbox-img');
const lightboxFrame = document.querySelector('#lightbox-frame');
const lightboxCaption = document.querySelector('#lightbox-caption');
const lightboxOpenRaw = document.querySelector('#lightbox-open-raw');

function openLightbox(src, alt, isDarkThemedSvg = false) {
  lightboxImg.src = src;
  lightboxImg.alt = alt || '';
  lightboxCaption.textContent = alt || '图片预览';
  lightboxOpenRaw.href = src;
  lightboxFrame.classList.toggle('is-dark-svg', isDarkThemedSvg && currentTheme() === 'dark');
  lightboxModal.hidden = false;
  document.body.classList.add('modal-open');
  document.querySelector('#lightbox-close').focus();
}

function closeLightbox() {
  if (lightboxModal.hidden) return;
  lightboxModal.hidden = true;
  lightboxImg.src = '';
  if (searchModal.hidden) document.body.classList.remove('modal-open');
}

document.querySelector('#lightbox-close').addEventListener('click', closeLightbox);
lightboxModal.addEventListener('click', e => {
  if (e.target === lightboxModal) closeLightbox();
});

// ---- Decorate Reader Prose ----
async function decorateReader(version, lesson) {
  const prose = document.querySelector('.prose');
  if (!prose) return () => {};

  transformCallouts(prose);

  // Build sticky On-This-Page TOC (h2 & h3)
  const headings = [...prose.querySelectorAll('h2, h3')];
  headings.forEach((h, i) => { h.id = `sec-${i}`; });
  const tocNav = document.querySelector('#toc-links');
  if (tocNav) {
    tocNav.innerHTML = headings
      .map(h => `<a class="${h.tagName === 'H3' ? 'toc-h3' : 'toc-h2'}" href="#${h.id}" data-scroll="${h.id}">${esc(h.textContent)}</a>`)
      .join('');
  }

  const meterBar = document.querySelector('#read-meter > i');
  const conductorBar = document.querySelector('#prose-conductor > i');
  const tocLinks = tocNav ? [...tocNav.querySelectorAll('a')] : [];
  const setActiveToc = idx => tocLinks.forEach((a, i) => a.classList.toggle('active', i === idx));
  if (tocLinks.length) setActiveToc(0);

  const onScroll = () => {
    const total = document.documentElement.scrollHeight - innerHeight;
    const pct = total > 0 ? Math.min(100, Math.max(0, (scrollY / total) * 100)) : 0;
    if (meterBar) meterBar.style.width = `${pct}%`;
    if (conductorBar) conductorBar.style.height = `${pct}%`;
    if (headings.length) {
      let active = 0;
      for (let i = 0; i < headings.length; i += 1) {
        if (headings[i].getBoundingClientRect().top <= 116) active = i;
        else break;
      }
      setActiveToc(active);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Gallery frames for images + lightbox
  prose.querySelectorAll('img').forEach(img => {
    const raw = img.getAttribute('src') || '';
    const norm = normalizeNoteImage(raw);
    const themed = norm.startsWith('notes_images/') && isThemedSvg(norm);
    if (norm.startsWith('notes_images/')) {
      img.dataset.source = norm;
      img.src = base + themedImage(norm);
    }
    img.loading = 'lazy';
    const alt = img.getAttribute('alt') || '';
    const parent = img.parentElement;

    // 检测是否为独立插图段落（允许同行/下一行附带 <em>/<i> 图注或 <br>）
    const isStandaloneFigureP = parent && parent.tagName === 'P' && [...parent.childNodes].every(n => {
      if (n === img) return true;
      if (n.nodeType === Node.TEXT_NODE) return !n.textContent.trim();
      if (n.nodeType === Node.ELEMENT_NODE) return n.tagName === 'BR' || n.tagName === 'EM' || n.tagName === 'I';
      return false;
    });

    if (isStandaloneFigureP) {
      const inlineCaptionEl = parent.querySelector('em, i');
      const captionText = inlineCaptionEl?.textContent?.trim() || alt;
      const triggerLightbox = () => openLightbox(img.src, captionText, themed);
      const fig = document.createElement('figure');
      fig.className = 'reader-figure';
      const mat = document.createElement('button');
      mat.type = 'button';
      mat.className = `reader-figure-mat${themed ? ' is-themed-svg' : ''}`;
      mat.setAttribute('aria-label', `放大查看：${captionText || '插图'}`);
      mat.style.width = '100%';
      mat.addEventListener('click', triggerLightbox);
      parent.replaceWith(fig);
      mat.append(img);
      fig.append(mat);
      if (captionText) {
        const cap = document.createElement('figcaption');
        const span = document.createElement('span');
        span.textContent = captionText;
        const hint = document.createElement('small');
        hint.textContent = '点击放大';
        cap.append(span, hint);
        fig.append(cap);
      }
    } else {
      img.style.cursor = 'zoom-in';
      img.addEventListener('click', () => openLightbox(img.src, alt, themed));
    }
  });

  // Normalize internal/external/source links
  prose.querySelectorAll('a').forEach(a => {
    const href = a.getAttribute('href') || '';
    if (href.startsWith('https://carljings.top/minimind/#/')) {
      a.href = href.slice(href.indexOf('#'));
    } else if (/^https?:/.test(href)) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    } else if (/^(?:(?:scripts|trainer|model|dataset)\/)?[\w./-]+\.py(?::\d+)?$/.test(href)) {
      const [file, line] = href.split(':');
      if (sourceSet.has(file)) a.href = `#/source/${encodeURI(file)}${line ? `?line=${line}` : ''}`;
      else { a.href = base + 'source/' + file; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    } else if (href.startsWith('notes_images/') || href.startsWith('./notes_images/')) {
      a.href = base + normalizeNoteImage(href);
      a.target = '_blank';
      a.rel = 'noopener';
    } else if (href.endsWith('.md')) {
      a.href = base + 'learning-notes.md';
      a.setAttribute('download', 'MiniMind学习笔记.md');
    }
  });

  // Auto-link inline backticked Python repo files
  prose.querySelectorAll(':not(pre):not(a) > code').forEach(code => {
    const txt = code.textContent.trim();
    const m = txt.match(/^((?:scripts|trainer|model|dataset)\/[\w./-]+\.py|eval_llm\.py)(?::(\d+))?$/);
    if (!m || !sourceSet.has(m[1])) return;
    const link = document.createElement('a');
    link.className = 'inline-src';
    link.href = `#/source/${encodeURI(m[1])}${m[2] ? `?line=${m[2]}` : ''}`;
    link.title = `在站内查看 ${m[1]}`;
    code.replaceWith(link);
    link.append(code);
  });

  // Booktabs table scroll wrappers
  prose.querySelectorAll('table').forEach(table => {
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    table.before(wrap);
    wrap.append(table);
  });

  // Code blocks with language bar & copy button; collect Mermaid diagrams
  const diagrams = [];
  prose.querySelectorAll('pre code').forEach(code => {
    const lang = [...code.classList].find(c => c.startsWith('language-'))?.slice(9) || 'text';
    if (lang === 'mermaid') {
      diagrams.push(code);
      return;
    }
    const rawCode = code.textContent;
    if (lang !== 'text' && hljs.getLanguage(lang)) {
      code.innerHTML = hljs.highlight(rawCode, { language: lang }).value;
      code.classList.add('hljs');
    }
    const pre = code.parentElement;
    const shell = document.createElement('div');
    shell.className = 'code-block';

    const head = document.createElement('div');
    head.className = 'code-block-head';

    const label = document.createElement('span');
    label.className = 'code-lang';
    label.textContent = lang === 'text' ? 'TEXT / FORMULA' : lang.toUpperCase();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-code';
    btn.textContent = '复制';
    btn.setAttribute('aria-label', '复制代码');
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(rawCode);
        btn.textContent = '已复制';
        setTimeout(() => { if (btn.isConnected) btn.textContent = '复制'; }, 1400);
      } catch {
        btn.textContent = '请手动复制';
      }
    });

    head.append(label, btn);
    pre.before(shell);
    shell.append(head, pre);
  });

  diagrams.forEach((code, mIdx) => {
    const plate = document.createElement('figure');
    plate.className = 'mermaid-plate has-reg-marks';
    const head = document.createElement('figcaption');
    head.className = 'mermaid-plate-head';
    head.innerHTML = `<span class="mermaid-fig-no">FIG. ${esc(lesson?.number || '0')}.${mIdx + 1}</span><span class="mermaid-fig-tag">MERMAID TOPOLOGY · 矢量流程图</span>`;
    const wrap = document.createElement('div');
    wrap.className = 'mermaid-diagram';
    wrap.dataset.source = code.textContent;
    const hint = document.createElement('p');
    hint.className = 'diagram-loading';
    hint.textContent = '正在绘制结构图…';
    wrap.append(hint);
    plate.append(head, wrap);
    code.parentElement.replaceWith(plate);
  });
  if (diagrams.length) await refreshDiagrams(version);

  // Lazy-mount inline Distill-style interactive copperplate SVG labs (:::lab <id> | <caption>)
  const labCleanups = [];
  const slots = [...prose.querySelectorAll('.inline-lab-slot[data-inline-lab]')];
  let labObserver = null;
  if (slots.length) {
    const hydrateSlot = slot => {
      if (slot.dataset.mounted === '1') return;
      const lid = slot.dataset.inlineLab;
      const ex = experiments.find(x => x.id === lid);
      if (!ex) { slot.remove(); return; }
      slot.dataset.mounted = '1';
      const cap = slot.dataset.inlineCaption || ex.description;
      const fig = document.createElement('figure');
      fig.className = 'inline-lab-figure has-reg-marks';
      fig.innerHTML = `
        <figcaption class="inline-lab-fighead">
          <div class="inline-lab-figmeta">
            <span class="inline-lab-figcode">INTERACTIVE · LAB ${esc(ex.no)}</span>
            <strong>${esc(ex.title)}</strong>
            ${cap ? `<small>${esc(cap)}</small>` : ''}
          </div>
          <div class="inline-lab-figactions">
            <button type="button" class="inline-lab-toggle" aria-expanded="true">收起</button>
            <a class="inline-lab-pop" href="#/lab/${esc(ex.id)}">宽屏独立打开 ↗</a>
          </div>
        </figcaption>
        <div class="inline-lab-body"></div>`;
      slot.replaceWith(fig);
      const body = fig.querySelector('.inline-lab-body');
      const toggleBtn = fig.querySelector('.inline-lab-toggle');
      toggleBtn.addEventListener('click', () => {
        const collapsed = fig.classList.toggle('is-collapsed');
        toggleBtn.setAttribute('aria-expanded', String(!collapsed));
        toggleBtn.textContent = collapsed ? '展开仪器' : '收起';
      });
      const stop = mountLab(body, lid);
      if (typeof stop === 'function') labCleanups.push(stop);
    };

    if ('IntersectionObserver' in window) {
      labObserver = new IntersectionObserver(entries => {
        for (const en of entries) {
          if (en.isIntersecting) {
            labObserver.unobserve(en.target);
            if (version === renderVersion) hydrateSlot(en.target);
          }
        }
      }, { rootMargin: '320px 0px' });
      slots.forEach(s => {
        const rect = s.getBoundingClientRect();
        if (rect.top < window.innerHeight + 320) hydrateSlot(s);
        else labObserver.observe(s);
      });
    } else {
      slots.forEach(hydrateSlot);
    }
  }

  return () => {
    window.removeEventListener('scroll', onScroll);
    if (labObserver) labObserver.disconnect();
    labCleanups.forEach(fn => { try { fn(); } catch {} });
    if (meterBar) meterBar.style.width = '0%';
  };
}

// ---- ⌘K Command Palette Search ----
const searchModal = document.querySelector('#search-modal');
const searchInput = document.querySelector('#search-input');
const searchResultsEl = document.querySelector('#search-results');
const searchStatEl = document.querySelector('#search-stat');

function highlightMatch(text, query) {
  const safe = esc(text);
  if (!query) return safe;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return safe;
  return `${esc(text.slice(0, idx))}<mark>${esc(text.slice(idx, idx + query.length))}</mark>${esc(text.slice(idx + query.length))}`;
}

function makeSnippet(haystack, query) {
  const idx = haystack.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return haystack.slice(0, 96);
  const start = Math.max(0, idx - 26);
  const end = Math.min(haystack.length, idx + query.length + 66);
  return `${start > 0 ? '…' : ''}${haystack.slice(start, end)}${end < haystack.length ? '…' : ''}`;
}

function renderSearchResults(rawQuery) {
  const q = rawQuery.trim();
  const ql = q.toLowerCase();
  const groups = [];
  searchItems = [];

  if (!q) {
    const quickLessons = content.groups.map(g => content.lessons.find(l => l.group === g.id)).filter(Boolean);
    groups.push({
      label: '六大篇起点',
      items: quickLessons.map(l => ({
        badge: `§${l.number}`,
        title: l.title,
        desc: l.summary,
        href: navTo(l.id),
      })),
    });
    groups.push({
      label: '热门交互实验室',
      items: ['transformer', 'qkv', 'mha-gqa', 'tokens', 'cache', 'qwen4']
        .map(id => experiments.find(x => x.id === id))
        .filter(Boolean)
        .map(e => ({
          badge: `LAB ${e.no}`,
          title: e.title,
          desc: e.description,
          href: `#/lab/${e.id}`,
        })),
    });
    searchStatEl.textContent = `${content.lessons.length} 章节 · ${labCount} 实验 · ${srcCount} 源码`;
  } else {
    // Support searching old "§22.1" or "n-22-1"
    const normalizedLegacy = ql.replace(/^§/, 'n-').replaceAll('.', '-');
    const matchedLessons = content.lessons
      .map(l => {
        let score = 0;
        if (l.title.toLowerCase().includes(ql)) score += 100;
        if (l.number === q.replace(/^§/, '') || l.id === ql) score += 120;
        if ((l.legacyIds || []).some(old => old === ql || old === normalizedLegacy)) score += 110;
        if ((l.subtitle || '').toLowerCase().includes(ql)) score += 60;
        if ((l.summary || '').toLowerCase().includes(ql)) score += 45;
        if ((l.searchText || '').toLowerCase().includes(ql)) score += 15;
        return score > 0 ? { l, score } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    if (matchedLessons.length) {
      groups.push({
        label: `精编章节 (${matchedLessons.length})`,
        items: matchedLessons.map(({ l }) => ({
          badge: `§${l.number}`,
          title: l.title,
          desc: (l.summary || '').toLowerCase().includes(ql)
            ? l.summary
            : makeSnippet(l.searchText || l.summary || '', q),
          href: navTo(l.id),
        })),
      });
    }

    const matchedLabs = experiments
      .filter(e => `${e.no} ${e.title} ${e.short} ${e.tag} ${e.description}`.toLowerCase().includes(ql))
      .slice(0, 6);
    if (matchedLabs.length) {
      groups.push({
        label: `交互实验室 (${matchedLabs.length})`,
        items: matchedLabs.map(e => ({
          badge: `LAB ${e.no}`,
          title: e.title,
          desc: e.description,
          href: `#/lab/${e.id}`,
        })),
      });
    }

    const matchedSrc = (content.sources || [])
      .filter(s => `${s.path} ${s.summary} ${s.tag}`.toLowerCase().includes(ql))
      .slice(0, 6);
    if (matchedSrc.length) {
      groups.push({
        label: `Python 源码 (${matchedSrc.length})`,
        items: matchedSrc.map(s => ({
          badge: 'PY',
          title: s.path,
          desc: s.summary,
          href: `#/source/${encodeURI(s.path)}`,
        })),
      });
    }

    const total = matchedLessons.length + matchedLabs.length + matchedSrc.length;
    searchStatEl.textContent = total ? `找到 ${total} 条结果` : '无匹配结果';
  }

  if (!groups.length) {
    searchResultsEl.innerHTML = `<div class="search-empty-state">没有找到与「${esc(q)}」相关的内容，试试 <strong>KV Cache</strong>、<strong>DPO</strong>、<strong>GSPO</strong>、<strong>PagedAttention</strong> 或 <strong>train_pretrain.py</strong>。</div>`;
    searchActiveIdx = -1;
    return;
  }

  let idx = 0;
  searchResultsEl.innerHTML = groups.map(grp => `
    <div class="search-group-title">${esc(grp.label)}</div>
    ${grp.items.map(item => {
      const i = idx++;
      searchItems.push(item);
      return `<a class="search-item ${i === 0 ? 'is-active' : ''}" role="option" aria-selected="${i === 0}" data-search-idx="${i}" href="${item.href}">
        <div class="search-item-top">
          <span class="search-item-badge">${esc(item.badge)}</span>
          <strong>${highlightMatch(item.title, q)}</strong>
        </div>
        <p>${highlightMatch(item.desc, q)}</p>
      </a>`;
    }).join('')}
  `).join('');
  searchActiveIdx = 0;
}

function setSearchActive(nextIdx) {
  if (!searchItems.length) return;
  searchActiveIdx = (nextIdx + searchItems.length) % searchItems.length;
  searchResultsEl.querySelectorAll('.search-item').forEach((el, i) => {
    const active = i === searchActiveIdx;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-selected', String(active));
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function openSearch() {
  closeLightbox();
  closeDrawer();
  searchModal.hidden = false;
  document.body.classList.add('modal-open');
  renderSearchResults(searchInput.value);
  requestAnimationFrame(() => {
    searchInput.focus();
    searchInput.select();
  });
}

function closeSearch() {
  if (searchModal.hidden) return;
  searchModal.hidden = true;
  if (lightboxModal.hidden) document.body.classList.remove('modal-open');
}

document.querySelector('#search-trigger').addEventListener('click', openSearch);
document.querySelector('#search-close').addEventListener('click', closeSearch);
searchModal.addEventListener('click', e => {
  if (e.target === searchModal) closeSearch();
});
searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));
searchInput.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    setSearchActive(searchActiveIdx + 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    setSearchActive(searchActiveIdx - 1);
  } else if (e.key === 'Enter' && searchActiveIdx >= 0 && searchItems[searchActiveIdx]) {
    e.preventDefault();
    const targetHref = searchItems[searchActiveIdx].href;
    closeSearch();
    location.hash = targetHref;
  }
});
searchResultsEl.addEventListener('click', e => {
  if (e.target.closest('.search-item')) closeSearch();
});

// ---- Mobile Reader Sidebar Drawer ----
const drawerToggle = document.querySelector('#drawer-toggle');
function openDrawer() {
  document.body.classList.add('drawer-open');
  drawerToggle.setAttribute('aria-expanded', 'true');
}
function closeDrawer() {
  document.body.classList.remove('drawer-open');
  drawerToggle.setAttribute('aria-expanded', 'false');
}
drawerToggle.addEventListener('click', () => {
  if (document.body.classList.contains('drawer-open')) closeDrawer();
  else openDrawer();
});

// ---- Global Keyboard Shortcuts ----
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (searchModal.hidden) openSearch();
    else closeSearch();
    return;
  }
  if (e.key === 'Escape') {
    if (!lightboxModal.hidden) { closeLightbox(); return; }
    if (!searchModal.hidden) { closeSearch(); return; }
    if (document.body.classList.contains('drawer-open')) { closeDrawer(); return; }
  }
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
    e.preventDefault();
    openSearch();
  }
});

// ---- Delegated Clicks ----
document.querySelector('.skip-link')?.addEventListener('click', e => {
  e.preventDefault();
  const main = document.querySelector('#content');
  main.focus();
  main.scrollIntoView({ block: 'start' });
});

root.addEventListener('click', e => {
  if (e.target.closest('#drawer-scrim') || e.target.closest('#drawer-close')) {
    closeDrawer();
    return;
  }
  if (e.target.closest('#reader-nav a')) {
    closeDrawer();
    return;
  }
  if (e.target.closest('[data-start-inference]')) {
    document.querySelector('[data-neural-run]')?.click();
    return;
  }
  const scrollTrigger = e.target.closest('[data-scroll]');
  if (scrollTrigger) {
    e.preventDefault();
    const targetEl = document.getElementById(scrollTrigger.dataset.scroll);
    targetEl?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start',
    });
    return;
  }
  const completeBtn = e.target.closest('[data-complete]');
  if (completeBtn) {
    const id = completeBtn.dataset.complete;
    if (completed.has(id)) completed.delete(id);
    else completed.add(id);
    persistCompleted();
    const done = completed.has(id);
    completeBtn.classList.toggle('primary', !done);
    completeBtn.innerHTML = icon('check') + (done ? '已读 · 点击取消' : '标记本节已读');
    const sidebar = document.querySelector('#reader-sidebar');
    if (sidebar) sidebar.innerHTML = renderSidebarNavMarkup(id);
  }
});

// ---- Router & Main Render ----
async function render() {
  cleanup();
  cleanup = () => {};
  closeDrawer();
  closeLightbox();

  const version = ++renderVersion;
  const r = parseRoute();
  let viewType = r.type;
  let activeId = r.id;
  let redirectedFrom = '';

  // Legacy #/read/n-* auto-redirect (replaceState preserves back button UX)
  if (viewType === 'read' && !lessonMap.has(activeId) && redirects[activeId]) {
    redirectedFrom = activeId;
    activeId = redirects[activeId];
    history.replaceState(null, '', navTo(activeId));
  }

  document.body.dataset.view = viewType;
  updateActiveNav(viewType);

  const lesson = lessonMap.get(activeId);
  const experiment = experiments.find(x => x.id === activeId);
  const srcRoute = viewType === 'source' ? parseSourceRoute(location.hash) : null;

  document.title = (
    viewType === 'read' && lesson ? `§${lesson.number} ${lesson.title}`
      : viewType === 'lab' && experiment ? `Lab ${experiment.no} · ${experiment.title}`
      : viewType === 'labs' ? '交互实验室'
      : viewType === 'training' ? 'Colab GPU 实训实录'
      : viewType === 'source' ? (srcRoute.filePath || '源码浏览器')
      : '从 Token 到推理引擎'
  ) + ' · MiniMind 学习手册';

  const target = document.querySelector('#content');
  if (viewType === 'home') {
    target.innerHTML = homeMarkup();
  } else if (viewType === 'read') {
    target.innerHTML = readerMarkup(activeId, redirectedFrom);
  } else if (viewType === 'labs') {
    target.innerHTML = labIndexMarkup();
  } else if (viewType === 'lab') {
    target.innerHTML = labPageMarkup(activeId);
  } else if (viewType === 'training') {
    target.innerHTML = `<div class="page-wrap">${trainingPageMarkup()}</div>`;
  } else if (viewType === 'source') {
    target.innerHTML = `<div class="page-wrap">${srcRoute.filePath ? sourceFileMarkup(srcRoute.filePath, icon) : sourceIndexMarkup(icon)}</div>`;
  } else {
    target.innerHTML = notFoundMarkup();
  }

  window.scrollTo(0, 0);

  if (viewType === 'home') {
    const stopScene = mountNeuralScene(document.querySelector('#neural-hero'));
    const stopPage = mountPageMotion(target);
    hydrateHomeBanner(() => version === renderVersion);
    cleanup = () => { stopScene(); stopPage(); };
  } else if (viewType === 'labs') {
    const onStageFilter = e => {
      const btn = e.target.closest('[data-stage-filter]');
      if (!btn) return;
      const sel = btn.dataset.stageFilter;
      target.querySelectorAll('[data-stage-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      target.querySelectorAll('[data-stage-block]').forEach(sec => {
        sec.hidden = sel !== 'all' && sec.dataset.stageBlock !== sel;
      });
    };
    target.addEventListener('click', onStageFilter);
    cleanup = () => target.removeEventListener('click', onStageFilter);
  } else if (viewType === 'lab' && experiment) {
    cleanup = mountLab(document.querySelector('#active-lab'), activeId);
  } else if (viewType === 'source' && !srcRoute.filePath) {
    cleanup = mountSourceIndex(target);
  }

  const stopContent = cleanup;
  const stopEntrance = mountInterfaceMotion(target, viewType);
  cleanup = () => { stopEntrance(); stopContent(); };

  if (viewType === 'training') {
    const stopTr = await mountTrainingView(target, () => version === renderVersion);
    if (version === renderVersion) {
      const prev = cleanup;
      cleanup = () => { stopTr(); prev(); };
    } else stopTr();
  } else if (viewType === 'read' && lesson) {
    const stopRead = await decorateReader(version, lesson);
    if (version === renderVersion) {
      const prev = cleanup;
      cleanup = () => { stopRead(); prev(); };
    } else stopRead();
  } else if (viewType === 'source' && srcRoute.filePath) {
    const stopFile = await mountSourceFile(target, srcRoute.filePath, srcRoute.line, () => version === renderVersion);
    if (version === renderVersion) {
      const prev = cleanup;
      cleanup = () => { stopFile(); prev(); };
    } else stopFile();
  }
}

window.addEventListener('hashchange', () => render().catch(showError));

function showError(error) {
  console.error(error);
  document.querySelector('#content').innerHTML = `<div class="page-wrap">
    <div class="page-intro">
      <span class="eyebrow">ERROR</span>
      <h1>这一页暂时没能打开。</h1>
      <p>可以刷新重试，或直接下载历史原始笔记继续阅读。</p>
    </div>
    <a class="button primary" href="#/">返回目录</a>
    <a class="button ghost" href="${base}learning-notes.md" download="MiniMind学习笔记.md">下载原始笔记</a>
  </div>`;
}

render().catch(showError);
