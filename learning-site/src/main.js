import { marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/common';
import content from './content.json';
import { experiments, mountLab } from './labs.js';
import { neuralSceneMarkup, mountNeuralScene } from './neural-scene.js';
import { mountPageMotion } from './page-motion.js';
import { themeControlsMarkup, mountThemeControls, currentTheme } from './theme.js';
import { mountInterfaceMotion } from './interface-motion.js';
import { parseSourceRoute, sourceIndexMarkup, mountSourceIndex, sourceFileMarkup, mountSourceFile } from './source-view.js';
import { trainingPageMarkup, mountTrainingView, loadTrainingRun } from './training-view.js';
import './style.css';
import './labs-v2.css';
import './motion-v3.css';
import './light-theme.css';
import './theme-controls.css';
import './v5-extras.css';
import './v6-redesign.css';

const base = import.meta.env.BASE_URL;
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const sourceSet = new Set((content.sources || []).map(s => s.path));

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
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',
  external: 'M14 3h7v7m0-7L10 14M10 3H4v17h17v-6',
  check: 'm5 12 4 4L19 6',
  chevron: 'm8 5 7 7-7 7',
  home: 'm3 11 9-8 9 8M5 9v12h5v-7h4v7h5V9',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3 2',
  sliders: 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M11 16v4',
  trend: 'M3 17l5-9 5 4 8-7M3 20h18',
  spark: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z',
  scale: 'M12 3v18M5 7h14M6 7l-3 7h6zm12 0l-3 7h6z',
  gpu: 'M4 7h16v10H4zM8 10h8v4H8zM7 4v3m5-3v3m5-3v3M7 17v3m5-3v3m5-3v3',
  server: 'M3 5h18v5H3zm0 9h18v5H3zM7 7.5h.01M7 16.5h.01',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name] || icons.book}"/></svg>`;
const navTo = id => `#/read/${id}`;

let cleanup = () => {}, mermaidCounter = 0, renderVersion = 0, search = '', completed = new Set(), lastLesson = 'n-1';
try {
  completed = new Set(JSON.parse(localStorage.getItem('minimind-completed') || '[]'));
  lastLesson = localStorage.getItem('minimind-last') || 'n-1';
} catch { /* 隐私模式仍可阅读 */ }

const root = document.querySelector('#app');
root.innerHTML = `<div id="read-meter" aria-hidden="true"><i></i></div>
<div class="sidebar-scrim"></div>
<aside class="sidebar" aria-label="章节导航">
  <a class="brand" href="#/"><img src="${base}favicon.svg" alt="" width="36" height="36"/><div>MiniMind<span>全链路手册</span></div><span class="brand-dot"></span></a>
  <div class="sidebar-search">${icon('search')}<input id="lesson-search" type="search" aria-label="搜索学习笔记" placeholder="搜索 RLHF、Qwen4、vLLM…" /><kbd class="search-kbd" aria-hidden="true">/</kbd></div>
  <nav id="navigation"></nav>
  <div class="sidebar-bottom">
    <span class="small-label">从小模型到前沿旗舰。</span>
    <div class="reading-progress"><i id="progress-bar"></i></div>
    <span id="progress-caption"></span>
    <a href="${base}learning-notes.md" download="MiniMind学习笔记.md">${icon('book')}下载原始笔记 ${icon('arrow')}</a>
  </div>
</aside>
<div class="main-shell">
  <header class="topbar">
    <button id="menu-button" class="icon-button mobile-only" aria-label="打开章节目录" aria-expanded="false">${icon('menu')}</button>
    <div id="breadcrumb"></div>
    <div class="topbar-right">
      <a class="icon-button" href="#/training" aria-label="Colab 真实训练实录" title="Colab 真实训练实录">${icon('gpu')}</a>
      <a class="icon-button" href="#/source" aria-label="浏览站内源码" title="站内源码浏览器">${icon('code')}</a>
      <a class="icon-button" href="https://github.com/jingyaogong/minimind" target="_blank" rel="noopener noreferrer" aria-label="打开 MiniMind GitHub 源码" title="GitHub: jingyaogong/minimind">${icon('external')}</a>
    </div>
  </header>
  <main id="content" tabindex="-1"></main>
  <footer class="site-footer">
    <span>MINIMIND V6 · UPSTREAM ${esc(content.upstream?.commit || 'master')} · QWEN4 2026-12</span>
    <span>从 64M 代码出发，看懂 RLHF 与 Qwen4。</span>
    <a href="https://carljings.top/nav/">carljings.top ${icon('external')}</a>
  </footer>
</div>`;

function route() {
  const clean = location.hash.replace(/^#\/?/, '');
  const [head, ...rest] = clean.split('/');
  return { type: head || 'home', id: (rest[0] || '').split('?')[0], raw: clean };
}
document.querySelector('.topbar-right').insertAdjacentHTML('afterbegin', themeControlsMarkup());
mountThemeControls(document.querySelector('.topbar-right'));

function updateProgress() {
  document.querySelector('#progress-bar').style.width = `${(completed.size / content.lessons.length) * 100}%`;
  document.querySelector('#progress-caption').textContent = `${completed.size} / ${content.lessons.length} 篇已读 · 仅保存在本机`;
}

function drawNav() {
  const r = route();
  const q = search.toLowerCase();
  const found = content.lessons.filter(l => (l.title + ' ' + l.markdown).toLowerCase().includes(q));
  const labCount = String(experiments.length).padStart(2, '0');
  const srcCount = String((content.sources || []).length).padStart(2, '0');
  document.querySelector('#navigation').innerHTML = `
    <a class="nav-main ${r.type === 'home' ? 'active' : ''}" href="#/">${icon('home')}学习地图</a>
    <a class="nav-main ${r.type === 'labs' || r.type === 'lab' ? 'active' : ''}" href="#/labs">${icon('flask')}交互实验室<span class="nav-count">${labCount}</span></a>
    <a class="nav-main ${r.type === 'training' ? 'active' : ''}" href="#/training">${icon('gpu')}Colab 实训<span class="nav-count nav-count-live">GPU</span></a>
    <a class="nav-main ${r.type === 'source' ? 'active' : ''}" href="#/source">${icon('code')}源码浏览器<span class="nav-count">${srcCount}</span></a>
    <div class="nav-section-label">学习章节 <span>${content.lessons.length} 篇</span></div>
    ${content.groups.map(g => {
      const ls = found.filter(l => l.group === g.id);
      if (!ls.length) return '';
      const open = search || ls.some(l => l.id === r.id) || (r.type === 'home' && (g.id === 'tokens' || g.id === 'rlhf'));
      return `<details class="nav-group" ${open ? 'open' : ''}>
        <summary><span class="group-number">${g.number}</span>${g.short}${g.id === 'rlhf' || g.id === 'colab' || g.id === 'inference' ? '<em class="nav-new">NEW</em>' : ''}${icon('chevron', 'group-chevron')}</summary>
        <div class="nav-lessons">${ls.map(l => `<a class="nav-lesson ${l.id === r.id ? 'active' : ''}" href="${navTo(l.id)}" ${l.id === r.id ? 'aria-current="page"' : ''}><span class="lesson-dot ${completed.has(l.id) ? 'complete' : ''}"></span><span>${esc(l.title)}</span></a>`).join('')}</div>
      </details>`;
    }).join('')}
    ${!found.length ? '<p class="search-empty">没有找到相关笔记，试试“DPO”、“GSPO”或“Qwen4”。</p>' : ''}`;
  updateProgress();
}

function courseSketch(id) {
  if (id === 'tokens') return `<div class="course-art art-tokens" aria-hidden="true"><span>川</span><i></i><code>e5 b7</code><code>9d</code></div>`;
  if (id === 'pretrain') return `<div class="course-art art-layers" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}<span>θ → θ′</span></div>`;
  if (id === 'sft') return `<div class="course-art art-labels" aria-hidden="true"><span>user</span><i></i><span>assistant</span><b>LOSS</b></div>`;
  if (id === 'rlhf') return `<div class="course-art art-rlhf" aria-hidden="true"><b class="good">↑ y_w</b><div class="art-bars"><i style="--h:88%"></i><i style="--h:68%"></i><i style="--h:42%"></i><i style="--h:24%"></i></div><b class="bad">↓ y_l</b></div>`;
  if (id === 'qwen') return `<div class="course-art art-qwen" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i class="${i % 4 === 3 ? 'qsa' : 'dlt'}"></i>`).join('')}<span>3:1</span></div>`;
  if (id === 'inference') return `<div class="course-art art-inference" aria-hidden="true"><b class="kv-shared">P1 共享</b><i>P5</i><i>P4</i><i>P2</i><span>PagedAttn · 64 tok</span></div>`;
  return `<div class="course-art art-colab" aria-hidden="true"><svg viewBox="0 0 120 42"><polyline points="4,8 22,19 42,24 66,29 90,32 116,35" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="116" cy="35" r="3" fill="currentColor"/></svg><span>L4 · GPU</span></div>`;
}

const quickIcons = { tokens: 'type', training: 'layers', attention: 'orbit', labels: 'chat', cache: 'code', sampling: 'sliders', lr: 'trend', dpo: 'scale', 'colab-run': 'gpu', frontier: 'trend' };

const pipelineSteps = [
  { no: '01', name: 'Tokenizer', sub: 'ByteLevel BPE', href: '#/read/n-1' },
  { no: '02', name: 'Pretrain', sub: 'Next-Token 预测', href: '#/read/n-15-1' },
  { no: '03', name: 'Full SFT', sub: '−100 助手掩码', href: '#/read/n-17-1' },
  { no: '04', name: 'DPO / PPO', sub: '人类偏好 RLHF', href: '#/read/n-19-1' },
  { no: '05', name: 'GRPO / GSPO', sub: 'CISPO · RLVR', href: '#/read/n-19-4' },
  { no: '06', name: 'Qwen4 3:1', sub: '256E MoE · 1M', href: '#/read/n-20-2' },
  { no: '07', name: 'vLLM 推理', sub: '加载 · PagedAttn', href: '#/read/n-22-1' },
];

function home() {
  const mainGroups = content.groups.filter(g => g.id !== 'reference');
  const refLessons = content.lessons.filter(l => l.group === 'reference');
  const srcCount = (content.sources || []).length;
  const compactLabs = experiments.filter(x => x.id !== 'rl-algo' && x.id !== 'qwen4' && x.id !== 'frontier');

  return `<section class="observatory">
    <div class="hero-copy">
      <span class="hero-kicker">MINIMIND-3 (64M) → QWEN4-35B-A3B · FULL PIPELINE</span>
      <h1>从 <span>Token</span> 到<br/><span class="hero-word">RLHF 与 Qwen4。</span></h1>
      <p>切换上方 4 种 3D 模式，把预训练、SFT 掩码、GRPO 组采样与 Qwen4 3:1 混合架构一次看透。</p>
      <div class="hero-actions">
        <button class="button primary" data-start-inference>运行 3D 演示 ${icon('arrow')}</button>
        <a class="button ghost" href="#/training">${icon('gpu')}Colab 实训实录</a>
        <a class="button ghost" href="${navTo(lastLesson)}">${icon('book')}${completed.size ? '继续阅读' : '从第 1 篇读起'}</a>
      </div>
      <div class="motion-guide"><span>拖动旋转</span><i></i><span>切换四态架构</span><i></i><span>点击展开</span></div>
    </div>
    <div id="neural-hero">${neuralSceneMarkup()}</div>
    <div class="hero-floor">
      <a href="#/labs">进入 ${experiments.length} 个交互实验 ${icon('arrow')}</a>
      <div>
        <span>${content.lessons.length} 篇笔记（含 RLHF &amp; Qwen4）</span>
        <span><a href="#/source">${srcCount} 个源码文件</a></span>
        <span>同步 ${esc(content.upstream?.date || '')}</span>
      </div>
    </div>
  </section>

  <nav class="pipeline-ribbon" aria-label="大模型训练全链路快速导航">
    ${pipelineSteps.map((s, i) => `<a class="pipe-node" href="${s.href}"><span>${s.no}</span><div><strong>${s.name}</strong><small>${s.sub}</small></div></a>${i < pipelineSteps.length - 1 ? '<i class="pipe-sep" aria-hidden="true">→</i>' : ''}`).join('')}
  </nav>

  <section class="learning-path">
    <div class="section-heading"><h2>完整探索路径<span>Learning paths · 01–07</span></h2><a class="text-button" href="${navTo('n-1')}">从头开始 ${icon('arrow')}</a></div>
    <div class="course-grid v6-grid-6">${mainGroups.map(g => {
      const ls = content.lessons.filter(l => l.group === g.id);
      const isNew = g.id === 'rlhf' || g.id === 'colab' || g.id === 'inference';
      return `<a class="course-card course-${g.id}" href="${navTo(ls[0].id)}">
        <div class="course-top-row"><span class="course-number">${g.number}</span>${isNew ? '<em class="v6-card-badge">V6 新增</em>' : g.id === 'qwen' ? '<em class="v6-card-badge">2026-12</em>' : ''}</div>
        ${courseSketch(g.id)}
        <div class="course-info"><h3>${g.title}</h3><p>${g.description}</p></div>
        <div class="course-bottom"><span>${ls.length} 篇笔记</span>${icon('arrow')}</div>
      </a>`;
    }).join('')}</div>
    <div class="reference-strip">
      <div class="reference-head"><span>08</span><strong>能力与资料索引</strong><small>${refLessons.length} 篇拓展阅读</small></div>
      <div class="reference-chips">
        <a href="#/read/n-9">词表对比 §9</a>
        <a href="#/read/n-10">词表调研 §10</a>
        <a href="#/read/n-12">训练全流程总图 §12</a>
        <a href="#/read/n-13">能力出生地 §13</a>
        <a href="#/read/n-16-1">Function / Skill / Plan §16</a>
      </div>
    </div>
  </section>

  <section class="lab-preview-section">
    <div class="section-heading"><h2>让算法，真正动起来<span>Interactive labs · ${experiments.length}</span></h2><a href="#/labs" class="text-button">全部实验 (${experiments.length}) ${icon('arrow')}</a></div>
    <div class="v6-spotlights">
      <a href="#/lab/rl-algo" class="spotlight-lab is-rl">
        <div class="feature-heading"><span>${icon('spark')}09 · RLHF 算法对照</span>${icon('arrow')}</div>
        <div class="spot-visual spot-rl" aria-hidden="true">
          ${[86, 66, 38, 28, 16, 10].map((h, i) => `<i class="${i < 3 ? 'pos' : 'neg'}" style="--h:${h}%"></i>`).join('')}
          <b class="spot-line">GSPO sᵢ ≈ 1.000</b>
        </div>
        <h3>PPO · GRPO · CISPO · GSPO</h3>
        <p>拖动 G=6 组内奖励，亲眼看 Token 级裁剪如何杀死反思梯度，以及 Qwen 序列级 GSPO 如何稳住 MoE。</p>
        <span class="spot-cta">打开 RL 稳定性工作台 ${icon('arrow')}</span>
      </a>
      <a href="#/lab/qwen4" class="spotlight-lab is-q4">
        <div class="feature-heading"><span>${icon('orbit')}10 · Qwen4-35B-A3B</span>${icon('arrow')}</div>
        <div class="spot-visual spot-q4" aria-hidden="true">
          ${Array.from({ length: 32 }, (_, i) => `<i class="${[2, 7, 11, 15, 19, 22, 27, 30].includes(i) ? 'on' : (i % 4 === 3 ? 'qsa' : '')}"></i>`).join('')}
        </div>
        <h3>3:1 混合注意力 &amp; 256 专家</h3>
        <p>点开 40 层 GatedDeltaNet + QSA 堆叠与 Layer-2 20.5B Engram 表，测算 1M 上下文显存缩放。</p>
        <span class="spot-cta">打开 Qwen4 架构工作台 ${icon('arrow')}</span>
      </a>
      <a href="#/lab/frontier" class="spotlight-lab is-fr">
        <div class="feature-heading"><span>${icon('trend')}12 · AA INDEX v5.0.2</span>${icon('arrow')}</div>
        <div class="spot-visual spot-fr" aria-hidden="true">
          <svg viewBox="0 0 220 52">
            <line x1="8" y1="10" x2="212" y2="10" stroke="currentColor" stroke-dasharray="3 3" opacity=".35"/>
            <circle cx="188" cy="18" r="8" class="sf-res"/>
            <circle cx="142" cy="25" r="6" class="sf-res"/>
            <circle cx="128" cy="28" r="5.5" class="sf-res"/>
            <circle cx="96" cy="31" r="5" class="sf-open"/>
            <circle cx="72" cy="34" r="4.5" class="sf-open"/>
            <circle cx="34" cy="36" r="5.5" class="sf-hi"/>
          </svg>
          <b class="spot-line">2026-12 TOP 19</b>
        </div>
        <h3>全球开源模型前沿图谱</h3>
        <p>实时对照 Kimi K3.1 Pro (47)、Ergo、Hy4、DeepSeek V4.1、GLM-5.3 与 Qwen4 稀疏度与性价比。</p>
        <span class="spot-cta">打开 2026-12 榜单图谱 ${icon('arrow')}</span>
      </a>
    </div>
    <div class="quick-labs v6-quick-grid">${compactLabs.map(e => `<a href="#/lab/${e.id}"><div class="quick-lab-icon">${icon(quickIcons[e.id] || 'code')}</div><div><h3><span>${e.no}</span> ${e.short}</h3><p>${e.description}</p></div><span class="quick-arrow">${icon('arrow')}</span></a>`).join('')}</div>
  </section>

  <section class="colab-banner" id="home-colab-banner">
    <div class="colab-banner-main">
      <span class="v6-card-badge" data-banner-badge>GOOGLE COLAB GPU</span>
      <h3>四阶段真实训练实录：Pretrain → SFT → DPO → RLVR</h3>
      <p data-banner-desc>基于本仓库真实 PyTorch 源码与 HuggingFace MiniMind 数据集，同步对比 Token-level 与 GSPO 序列级比率偏离。</p>
    </div>
    <div class="colab-banner-stats" data-banner-stats>
      <div><span>目标卡型</span><strong>L4 / A100</strong></div>
      <div><span>预估消耗</span><strong>0.5–0.9 CU</strong></div>
      <div><span>阶段数</span><strong>4 Stages</strong></div>
    </div>
    <a class="button primary" href="#/training">查看实训数据 ${icon('arrow')}</a>
  </section>

  <section class="notebook-strip">
    <div>${icon('book')}<div><h3>原笔记、新增章节与源码，一站对照。</h3><p>已同步 <code>jingyaogong/minimind @ ${esc(content.upstream?.commit || '')}</code>，原 <code>学习笔记.md</code> 与 153 行分词器注释零改动保留。</p></div></div>
    <div class="notebook-actions">
      <a class="button ghost" href="#/source">${icon('code')}浏览 ${srcCount} 个源码</a>
      <a class="button ghost" href="${base}learning-notes.md" download="MiniMind学习笔记.md">下载原始笔记 ${icon('arrow')}</a>
    </div>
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
  banner.querySelector('[data-banner-badge]').textContent = `✓ 已实训 · ${data.hardware?.gpu || 'Colab GPU'}`;
  banner.querySelector('[data-banner-badge]').classList.add('is-live');
  banner.querySelector('[data-banner-desc]').textContent = `总耗时 ${(data.total_elapsed_s / 60).toFixed(1)} 分钟（${data.hardware?.dtype || 'bf16'}）· 全部曲线与对话对比来自真实 GPU 训练日志。`;
  banner.querySelector('[data-banner-stats]').innerHTML = `
    ${pt ? `<div><span>Pretrain Loss</span><strong>${pt.loss_start.toFixed(2)}→${pt.loss_end.toFixed(2)}</strong></div>` : ''}
    ${dpo ? `<div><span>DPO 胜率</span><strong>${(dpo.chosen_acc_end * 100).toFixed(0)}%</strong></div>` : ''}
    ${rl ? `<div><span>RLVR 样本</span><strong>${rl.total_rollouts} 条</strong></div>` : ''}
  `;
}

function labIndex() {
  return `<div class="page-intro">
    <span class="eyebrow">INTERACTIVE LABS / ${experiments.length} WORKBENCHES</span>
    <h1>你的模型<span class="accent-text">实验室。</span></h1>
    <p>覆盖从 UTF-8 词表、注意力、KV Cache 到 DPO、GRPO/CISPO/GSPO、Qwen4 混合架构与 Colab 实训曲线。</p>
  </div>
  <div class="lab-catalog">${experiments.map(e => `<a href="#/lab/${e.id}" class="lab-catalog-card"><span class="lab-number">${e.no}</span><div><h2>${e.title}</h2><p>${e.description}</p><span class="lab-tech">${e.tag}</span></div><span class="round-arrow">${icon('arrow')}</span></a>`).join('')}</div>
  <p class="page-footnote">所有实验均在浏览器本地运行。结构、词表 ID 与算法公式依据 MiniMind 源码及 Qwen4 / GSPO 公开资料；教学示意值均已明确标注。</p>`;
}

function labPage(id) {
  const e = experiments.find(x => x.id === id);
  if (!e) return notFound();
  return `<div class="page-intro lab-intro">
    <a href="#/labs" class="back-link">← 全部实验</a>
    <h1>${e.title}</h1>
    <p>${e.description}</p>
    <span class="lab-tech">${e.tag}</span>
  </div>
  <div id="active-lab"></div>
  <div class="lab-bottom-links">
    <a class="button ghost" href="${navTo(e.lesson)}">${icon('book')}阅读对应笔记</a>
    <a class="text-button" href="#/lab/${experiments[(experiments.indexOf(e) + 1) % experiments.length].id}">下一个实验 ${icon('arrow')}</a>
  </div>`;
}

const chapterLab = {
  'n-1': 'training', 'n-4': 'tokens', 'n-15-2': 'attention', 'n-15-3': 'sampling',
  'n-15-4': 'training', 'n-15-6': 'lr', 'n-15-10': 'training', 'n-17-3': 'labels',
  'n-18-1': 'cache',
  'n-19-1': 'rl-algo', 'n-19-2': 'rl-algo', 'n-19-3': 'dpo', 'n-19-4': 'rl-algo', 'n-19-6': 'colab-run',
  'n-20-1': 'qwen4', 'n-20-2': 'qwen4', 'n-20-3': 'rl-algo', 'n-20-4': 'qwen4', 'n-20-5': 'frontier',
  'n-21-1': 'colab-run', 'n-21-2': 'colab-run',
  'n-22-1': 'tokens', 'n-22-2': 'qwen4', 'n-22-3': 'sampling', 'n-22-4': 'cache', 'n-22-5': 'cache',
};
const figures = {
  'n-15-10': ['learn-training-loop.svg', '一次训练，从原始文本到参数更新'],
  'n-17-3': ['learn-label-mask.svg', '输入、Label 与下一个 Token 的对齐'],
  'n-18-1': ['learn-kv-cache.svg', 'Prefill 与 Decode 的 KV 复用'],
};
// 原笔记保持只读不改；在上游同步至 96de892 后存在口径差异的章节顶部附极简对照提示。
const syncDiffNotes = {
  'n-9': '新鲜度提示：本节词表对比采样自 2026-08-31（Qwen3.5 / GLM-5 / Step-3.7 / Hy-MT2）。2026 年 12 月最新开源代际（Kimi K3.1 Pro、DeepSeek V4.1、GLM-5.3、Qwen4-35B-A3B 等）见 <a href="#/read/n-20-5">§20.5 全球开源全景</a> 与 <a href="#/lab/frontier">Lab 12 前沿图谱</a>。',
  'n-10': '新鲜度提示：本节词表调研时点为 2026-08-31（原稿完整保留）。最新 2026-12 Artificial Analysis v5.0.2 开源榜单与代际演进见 <a href="#/read/n-20-5">§20.5</a> 与 <a href="#/lab/frontier">Lab 12</a>。',
  'n-12': '口径提示：正文将 PPO 简记为 Actor / Critic / Ref 三模型（MiniMind 侧）；若计入旁边冻结的外部 Reward Model，显存共驻留 4 个模型（与 <a href="#/read/n-19-2">§19.2</a> 一致）。',
  'n-15-5': '上游同步提示（#868）：原稿写的是旧版末尾残余梯度逻辑；当前同步源码 <a href="#/source/trainer/train_pretrain.py?line=40">train_pretrain.py:40</a> 已改为 <code>step % accumulation_steps == 0 or step == iters</code>，在保存前完成更新。',
  'n-15-6': '上游同步提示（#866 / #960）：原稿引用的是旧版 3 参数 <code>get_lr()</code>；当前同步源码 <a href="#/source/trainer/trainer_utils.py?line=57">trainer_utils.py:57</a> 已新增可选 <code>warmup_ratio=0.0</code> 并改为 1-based step 对齐（可打开下方 Lab 07 交互体验）。',
  'n-15-9': '路径与实训提示：文中 <code>/path/to/minimind/trainer</code> 为脱敏占位路径，请替换为本机仓库目录；另本站已在 Google Colab Tesla T4 上跑通四阶段真实训练，详见 <a href="#/training">Colab 实训实录</a>。',
  'n-15-10': '上游同步提示（#866 / #868 / #960）：文末「余弦学习率没有 Warmup」为早期记录；当前源码 <a href="#/source/trainer/trainer_utils.py?line=57">trainer_utils.py:57</a> 已支持 <code>warmup_ratio</code>，且 epoch 末尾残余梯度已修复。',
};

function markdownToHTML(md) {
  md = md.split('\n').map(line => (line.startsWith('|') ? line.replace(/`[^`]+`/g, s => s.replace(/(?<!\\)\|/g, '\\|')) : line)).join('\n');
  return DOMPurify.sanitize(marked.parse(md), { ADD_ATTR: ['target', 'rel'], FORBID_TAGS: ['style', 'iframe'] });
}

function reader(id) {
  const lesson = content.lessons.find(x => x.id === id);
  if (!lesson) return notFound();
  lastLesson = id;
  try { localStorage.setItem('minimind-last', id); } catch {}
  const ordered = content.groups.flatMap(g => content.lessons.filter(l => l.group === g.id));
  const pos = ordered.findIndex(l => l.id === id);
  const prev = pos > 0 ? ordered[pos - 1] : null;
  const next = pos < ordered.length - 1 ? ordered[pos + 1] : null;
  const group = content.groups.find(x => x.id === lesson.group);
  const experiment = experiments.find(x => x.id === chapterLab[id]);
  const f = figures[id];
  const historical = lesson.origin !== 'v6' && (lesson.group === 'qwen' || ['n-9', 'n-10', 'n-15-9'].includes(id));
  const prevLabel = prev ? (prev.group === lesson.group ? '← 上一篇' : `← 上一分组 · ${content.groups.find(g => g.id === prev.group)?.short || ''}`) : '';
  const nextLabel = next ? (next.group === lesson.group ? '下一篇 →' : `下一分组 · ${content.groups.find(g => g.id === next.group)?.short || ''} →`) : '';

  return `<div class="reader-layout">
    <article class="reader">
      <div class="reader-heading">
        <span class="eyebrow">${esc(group.short)} / NOTE ${esc(lesson.number)}${lesson.badge ? ` · ${esc(lesson.badge)}` : ''}</span>
        <h1>${esc(lesson.title)}</h1>
        <div class="reader-meta">${icon('clock')}约 ${lesson.minutes} 分钟<span>${lesson.origin === 'v6' ? `V6 扩展 § ${lesson.number}` : `原笔记 § ${lesson.number}`}</span></div>
      </div>
      ${historical ? `<div class="historical-note">资料时间说明：本节保留 2026 年 8—9 月学习时的调研或环境记录；${lesson.group === 'qwen' ? '最新 Qwen4 与 GSPO 解析见同分组 §20.1–§20.4。' : '模型版本、价格与环境状态请结合当前源码与官方来源核验。'}</div>` : ''}
      ${syncDiffNotes[id] ? `<div class="sync-diff-note">${syncDiffNotes[id]}</div>` : ''}
      ${experiment ? `<a class="inline-lab" href="#/lab/${experiment.id}"><span class="inline-lab-icon">${icon('flask')}</span><div><small>动手验证本节概念</small><strong>${experiment.title}</strong></div>${icon('arrow')}</a>` : ''}
      ${f && !lesson.markdown.includes(f[0]) ? `<figure class="reader-figure"><a href="${base}notes_images/${f[0]}" target="_blank" rel="noopener"><img src="${base}notes_images/${f[0]}" alt="${f[1]}" loading="lazy" /></a><figcaption>${f[1]} · 点击看大图</figcaption></figure>` : ''}
      <div class="prose">${markdownToHTML(lesson.markdown)}</div>
      <div class="lesson-complete">
        <div><strong>把这一小步留在这里</strong><p>读完后标记一下，下次继续。</p></div>
        <button class="button ${completed.has(id) ? '' : 'primary'}" data-complete="${id}">${icon('check')}${completed.has(id) ? '已读 · 点击取消' : '标记读完'}</button>
      </div>
      <div class="lesson-pagination">
        ${prev ? `<a href="${navTo(prev.id)}"><small>${esc(prevLabel)}</small><strong>${esc(prev.title)}</strong></a>` : '<span></span>'}
        ${next ? `<a href="${navTo(next.id)}"><small>${esc(nextLabel)}</small><strong>${esc(next.title)}</strong></a>` : `<a href="#/training"><small>继续实训 →</small><strong>查看 Colab 真实训练</strong></a>`}
      </div>
    </article>
    <aside class="toc" aria-label="本篇目录">
      <span class="eyebrow">本篇内容</span>
      <nav id="toc-links"></nav>
      <a class="toc-labs" href="#/labs">${icon('flask')}打开交互实验室</a>
      <a class="toc-labs" href="#/training">${icon('gpu')}Colab 实训实录</a>
      <a class="toc-labs" href="#/source">${icon('code')}打开源码浏览器</a>
    </aside>
  </div>`;
}

function notFound() {
  return `<div class="page-intro"><span class="eyebrow">404 / NOTE NOT FOUND</span><h1>这页内容还不存在。</h1><p>从学习地图选择一个章节继续吧。</p><a class="button primary" href="#/">回到学习地图 ${icon('arrow')}</a></div>`;
}

function themedImage(source) {
  const canonical = source.replace(/\.light\.svg$/, '.svg');
  return currentTheme() === 'light' && /learn-(training-loop|label-mask|kv-cache)\.svg$/.test(canonical) ? canonical.replace(/\.svg$/, '.light.svg') : canonical;
}
function updateReadingImages() {
  document.querySelectorAll('.prose img[data-source]').forEach(img => { img.src = base + themedImage(img.dataset.source); });
}

let diagramRequest = 0;
async function refreshDiagrams(version = renderVersion) {
  const wrappers = [...document.querySelectorAll('.mermaid-diagram[data-source]')];
  if (!wrappers.length) return;
  const request = ++diagramRequest;
  const theme = currentTheme();
  const { default: mermaid } = await import('mermaid');
  if (version !== renderVersion || request !== diagramRequest) return;
  const themeVariables = theme === 'dark'
    ? { darkMode: true, background: '#10171e', primaryColor: '#1b3029', primaryTextColor: '#e5f1eb', primaryBorderColor: '#50765f', lineColor: '#7daa86', secondaryColor: '#183135', tertiaryColor: '#181f27', textColor: '#e5f1eb', edgeLabelBackground: '#10171e' }
    : { darkMode: false, background: '#ffffff', primaryColor: '#e9f5f6', primaryTextColor: '#173d47', primaryBorderColor: '#79a9b2', lineColor: '#3d7885', secondaryColor: '#eef7eb', tertiaryColor: '#f7fafb', textColor: '#173d47', edgeLabelBackground: '#ffffff' };
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif', themeVariables, flowchart: { htmlLabels: true, useMaxWidth: true }, suppressErrorRendering: true });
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

async function decorateReader(version) {
  const prose = document.querySelector('.prose');
  if (!prose) return () => {};
  const headings = [...prose.querySelectorAll('h2,h3,h4')];
  headings.forEach((h, i) => { h.id = `section-${i}`; });
  const tocNav = document.querySelector('#toc-links');
  tocNav.innerHTML = headings.map(h => `<a href="#${h.id}" data-scroll="${h.id}">${esc(h.textContent)}</a>`).join('');

  const meterBar = document.querySelector('#read-meter > i');
  const tocLinks = [...tocNav.querySelectorAll('a')];
  const setActiveToc = idx => tocLinks.forEach((a, i) => a.classList.toggle('active', i === idx));
  if (tocLinks.length) setActiveToc(0);
  const onScroll = () => {
    const total = document.documentElement.scrollHeight - innerHeight;
    if (meterBar) meterBar.style.width = `${total > 0 ? Math.min(100, Math.max(0, (scrollY / total) * 100)) : 0}%`;
    if (headings.length) {
      let active = 0;
      for (let i = 0; i < headings.length; i += 1) {
        if (headings[i].getBoundingClientRect().top <= 120) active = i;
        else break;
      }
      setActiveToc(active);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  prose.querySelectorAll('img').forEach(img => {
    const src = img.getAttribute('src');
    if (src?.startsWith('notes_images/')) { img.dataset.source = src; img.src = base + themedImage(src); }
    img.loading = 'lazy';
    img.addEventListener('click', () => window.open(img.src, '_blank', 'noopener'));
  });
  prose.querySelectorAll('a').forEach(a => {
    const href = a.getAttribute('href') || '';
    if (href.startsWith('https://carljings.top/minimind/#/')) a.href = href.slice(href.indexOf('#'));
    else if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    else if (/^(?:(?:scripts|trainer|model|dataset)\/)?[\w./-]+\.py(?::\d+)?$/.test(href)) {
      const [file, line] = href.split(':');
      if (sourceSet.has(file)) a.href = `#/source/${encodeURI(file)}${line ? `?line=${line}` : ''}`;
      else { a.href = base + 'source/' + file; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    } else if (href.startsWith('notes_images/')) { a.href = base + href; a.target = '_blank'; a.rel = 'noopener'; }
    else if (href.includes('learning-site') && href.includes('lab/')) a.href = '#/lab/' + href.split('lab/')[1];
    else if (href.endsWith('.md')) { a.href = base + 'learning-notes.md'; a.setAttribute('download', 'MiniMind学习笔记.md'); }
  });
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
  prose.querySelectorAll('table').forEach(table => {
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    table.before(wrap);
    wrap.append(table);
  });
  const diagrams = [];
  prose.querySelectorAll('pre code').forEach(code => {
    const lang = [...code.classList].find(c => c.startsWith('language-'))?.slice(9) || 'text';
    if (lang === 'mermaid') { diagrams.push(code); return; }
    if (hljs.getLanguage(lang)) { code.innerHTML = hljs.highlight(code.textContent, { language: lang }).value; code.classList.add('hljs'); }
    const pre = code.parentElement;
    const button = document.createElement('button');
    button.className = 'copy-code';
    button.textContent = '复制';
    button.setAttribute('aria-label', '复制代码');
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = '已复制';
        setTimeout(() => { if (button.isConnected) button.textContent = '复制'; }, 1400);
      } catch { button.textContent = '请手动复制'; }
    });
    pre.append(button);
  });
  for (const code of diagrams) {
    const wrap = document.createElement('div');
    wrap.className = 'mermaid-diagram';
    wrap.dataset.source = code.textContent;
    const hint = document.createElement('p');
    hint.className = 'diagram-loading';
    hint.textContent = '正在绘制结构图…';
    wrap.append(hint);
    code.parentElement.replaceWith(wrap);
  }
  if (diagrams.length) await refreshDiagrams(version);
  return () => { window.removeEventListener('scroll', onScroll); if (meterBar) meterBar.style.width = '0%'; };
}

async function render() {
  cleanup(); cleanup = () => {};
  const version = ++renderVersion;
  const r = route();
  document.body.dataset.view = r.type;
  const lesson = content.lessons.find(x => x.id === r.id);
  const experiment = experiments.find(x => x.id === r.id);
  const srcRoute = r.type === 'source' ? parseSourceRoute(location.hash) : null;

  document.querySelector('#breadcrumb').innerHTML = `<a href="#/">学习手册</a><span>/</span><strong>${
    r.type === 'home' ? '学习地图'
      : r.type === 'read' ? esc(content.groups.find(x => x.id === lesson?.group)?.short || '阅读')
      : r.type === 'lab' ? '交互实验'
      : r.type === 'training' ? 'Colab 实训实录'
      : r.type === 'source' ? (srcRoute.filePath ? `<a href="#/source">源码</a> / ${esc(srcRoute.filePath.split('/').pop())}` : '源码浏览器')
      : '实验室'
  }</strong>`;

  document.title = (
    r.type === 'read' && lesson ? lesson.title
      : r.type === 'lab' && experiment ? experiment.title
      : r.type === 'training' ? 'Colab 真实训练实录'
      : r.type === 'source' ? (srcRoute.filePath || '源码浏览器')
      : '从 MiniMind 到 RLHF 与 Qwen4'
  ) + ' · MiniMind 学习手册';

  const target = document.querySelector('#content');
  target.className = r.type === 'read' ? 'reading-page' : '';
  target.innerHTML = r.type === 'home' ? home()
    : r.type === 'labs' ? labIndex()
    : r.type === 'lab' ? labPage(r.id)
    : r.type === 'training' ? trainingPageMarkup()
    : r.type === 'read' ? reader(r.id)
    : r.type === 'source' ? (srcRoute.filePath ? sourceFileMarkup(srcRoute.filePath, icon) : sourceIndexMarkup(icon))
    : notFound();

  drawNav();
  document.body.classList.remove('menu-open');
  document.querySelector('#menu-button').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);

  if (r.type === 'lab' && experiment) cleanup = mountLab(document.querySelector('#active-lab'), r.id);
  if (r.type === 'home') {
    const stopScene = mountNeuralScene(document.querySelector('#neural-hero'));
    const stopPage = mountPageMotion(target);
    hydrateHomeBanner(() => version === renderVersion);
    cleanup = () => { stopScene(); stopPage(); };
  }
  if (r.type === 'source' && !srcRoute.filePath) cleanup = mountSourceIndex(target);
  const stopContent = cleanup, stopEntrance = mountInterfaceMotion(target, r.type);
  cleanup = () => { stopEntrance(); stopContent(); };
  if (r.type === 'training') {
    const stopTr = await mountTrainingView(target, () => version === renderVersion);
    if (version === renderVersion) { const prev = cleanup; cleanup = () => { stopTr(); prev(); }; } else stopTr();
  }
  if (r.type === 'read') {
    const stopRead = await decorateReader(version);
    if (version === renderVersion) { const prev = cleanup; cleanup = () => { stopRead(); prev(); }; } else stopRead();
  }
  if (r.type === 'source' && srcRoute.filePath) {
    const stopFile = await mountSourceFile(target, srcRoute.filePath, srcRoute.line, () => version === renderVersion);
    if (version === renderVersion) { const prev = cleanup; cleanup = () => { stopFile(); prev(); }; } else stopFile();
  }
}

const searchInput = document.querySelector('#lesson-search');
searchInput.addEventListener('input', e => { search = e.target.value; drawNav(); });
document.querySelector('.skip-link').addEventListener('click', e => { e.preventDefault(); const main = document.querySelector('#content'); main.focus(); main.scrollIntoView({ block: 'start' }); });
document.querySelector('#navigation').addEventListener('click', e => { if (e.target.closest('a')) { document.body.classList.remove('menu-open'); document.querySelector('#menu-button').setAttribute('aria-expanded', 'false'); } });
document.querySelector('#menu-button').addEventListener('click', () => { const on = document.body.classList.toggle('menu-open'); document.querySelector('#menu-button').setAttribute('aria-expanded', String(on)); });
document.querySelector('.sidebar-scrim').addEventListener('click', () => { document.body.classList.remove('menu-open'); document.querySelector('#menu-button').setAttribute('aria-expanded', 'false'); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.activeElement === searchInput && search) { search = ''; searchInput.value = ''; drawNav(); return; }
    document.body.classList.remove('menu-open'); document.querySelector('#menu-button').setAttribute('aria-expanded', 'false');
  } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
    e.preventDefault();
    if (document.body.dataset.view === 'home' || innerWidth <= 780) {
      document.body.classList.add('menu-open'); document.querySelector('#menu-button').setAttribute('aria-expanded', 'true');
    }
    searchInput.focus();
  }
});
root.addEventListener('click', e => {
  if (e.target.closest('[data-start-inference]')) { document.querySelector('[data-neural-run]')?.click(); return; }
  const scroll = e.target.closest('[data-scroll]');
  if (scroll) { e.preventDefault(); document.getElementById(scroll.dataset.scroll)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); return; }
  const button = e.target.closest('[data-complete]');
  if (button) {
    const id = button.dataset.complete;
    if (completed.has(id)) completed.delete(id); else completed.add(id);
    try { localStorage.setItem('minimind-completed', JSON.stringify([...completed])); } catch {}
    button.classList.toggle('primary', !completed.has(id));
    button.innerHTML = icon('check') + (completed.has(id) ? '已读 · 点击取消' : '标记读完');
    drawNav();
  }
});
window.addEventListener('hashchange', () => render().catch(showError));
function showError(error) {
  console.error(error);
  document.querySelector('#content').innerHTML = `<div class="page-intro"><h1>这一页暂时没能打开。</h1><p>可以重新加载，或下载原始笔记继续阅读。</p><a class="button" href="${base}learning-notes.md">下载原始学习笔记</a></div>`;
}
render().catch(showError);
