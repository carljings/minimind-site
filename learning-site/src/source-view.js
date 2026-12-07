import hljs from 'highlight.js/lib/common';
import content from './content.json';

const base = import.meta.env.BASE_URL;
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const groupLabels = {
  all: '全部',
  model: 'model · 模型结构',
  dataset: 'dataset · 数据集',
  trainer: 'trainer · 训练脚本',
  scripts: 'scripts · 工具与服务',
  eval: 'eval · 推理入口',
};

export function parseSourceRoute(hash) {
  const raw = hash.replace(/^#\/source\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const filePath = decodeURIComponent(pathPart || '').replace(/^\/+/, '');
  const params = new URLSearchParams(queryPart || '');
  const line = Number(params.get('line')) || 0;
  return { filePath, line };
}

export function sourceIndexMarkup(icon) {
  const { sources = [], upstream } = content;
  const totalLines = sources.reduce((sum, s) => sum + s.lines, 0);
  const groups = ['all', 'model', 'dataset', 'trainer', 'scripts', 'eval'];
  return `
    <div class="source-shell">
      <div class="page-intro source-intro">
        <h1>源码<span class="accent-text">浏览器。</span></h1>
        <p>已同步 <code>jingyaogong/minimind</code> 主线至 <code>${esc(upstream.commit)}</code>（${esc(upstream.date)}），共 ${sources.length} 个核心 Python 文件、${totalLines.toLocaleString()} 行。点击任意文件可在站内带行号高亮阅读。</p>
      </div>

      <section class="spec-strip" aria-label="MiniMind-3 核心架构参数">
        ${upstream.specs.map(([k, v]) => `<div><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('')}
      </section>

      <details class="upstream-log">
        <summary>
          <span>上游 2026-09 → ${esc(upstream.date)} 关键演进（${upstream.highlights.length} 项）</span>
          <a href="${esc(upstream.repo)}/commits/master" target="_blank" rel="noopener noreferrer" data-stop-toggle>GitHub 提交记录 ${icon('external')}</a>
        </summary>
        <ul>
          ${upstream.highlights.map(h => `
            <li>
              <code>${esc(h.pr)}</code>
              <span>${esc(h.text)}</span>
              <a href="#/source/${encodeURI(h.file)}${h.line ? `?line=${h.line}` : ''}">${esc(h.file)}${h.line ? `:${h.line}` : ''}</a>
            </li>`).join('')}
        </ul>
      </details>

      <div class="source-toolbar">
        <div class="source-filters" role="group" aria-label="按模块筛选源码">
          ${groups.map(g => `<button type="button" data-src-group="${g}" aria-pressed="${g === 'all'}">${esc(g === 'all' ? `全部 (${sources.length})` : g)}</button>`).join('')}
        </div>
        <span class="source-count" id="source-count">${sources.length} 个文件</span>
      </div>

      <div class="source-list" id="source-list">
        ${sources.map(s => `
          <div class="source-row" data-group="${esc(s.group)}">
            <a class="source-row-main" href="#/source/${encodeURI(s.path)}">
              <div class="source-row-top">
                <code class="source-path">${esc(s.path)}</code>
                ${s.tag ? `<span class="source-tag ${s.localAnnotated || s.localOnly ? 'local' : ''}">${esc(s.tag)}</span>` : ''}
                <span class="source-lines">${s.lines} 行</span>
              </div>
              <p>${esc(s.summary)}</p>
            </a>
            ${s.github ? `<a class="icon-button source-ext" href="${esc(s.github)}" target="_blank" rel="noopener noreferrer" aria-label="在 GitHub 打开 ${esc(s.path)}" title="在 GitHub 查看">${icon('external')}</a>` : '<span class="source-ext-placeholder"></span>'}
          </div>`).join('')}
      </div>
    </div>`;
}

export function mountSourceIndex(root) {
  const buttons = [...root.querySelectorAll('[data-src-group]')];
  const rows = [...root.querySelectorAll('.source-row')];
  const countEl = root.querySelector('#source-count');
  function onClick(e) {
    if (e.target.closest('[data-stop-toggle]')) { e.stopPropagation(); return; }
    const btn = e.target.closest('[data-src-group]');
    if (!btn) return;
    const g = btn.dataset.srcGroup;
    let visible = 0;
    rows.forEach(r => {
      const show = g === 'all' || r.dataset.group === g;
      r.hidden = !show;
      if (show) visible += 1;
    });
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    if (countEl) countEl.textContent = `${visible} 个文件 · ${groupLabels[g] || g}`;
  }
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}

export function sourceFileMarkup(filePath, icon) {
  const entry = (content.sources || []).find(s => s.path === filePath);
  if (!entry) {
    return `<div class="page-intro"><span class="eyebrow">404 / SOURCE NOT FOUND</span><h1>未收录这个源码文件。</h1><p><code>${esc(filePath)}</code> 不在当前站内源码索引中。</p><a class="button primary" href="#/source">返回源码浏览器 ${icon('arrow')}</a></div>`;
  }
  return `
    <div class="source-shell source-reader-shell">
      <div class="source-file-head">
        <div>
          <a href="#/source" class="back-link">← 全部源码</a>
          <h1><code>${esc(entry.path)}</code></h1>
          <p>${esc(entry.summary)}</p>
        </div>
        <div class="source-file-actions">
          <button type="button" class="button compact ghost" id="copy-source-btn">复制全文</button>
          <a class="button compact ghost" href="${base}source/${encodeURI(entry.path)}" download="${esc(entry.path.split('/').pop())}">下载</a>
          ${entry.github ? `<a class="button compact primary" href="${esc(entry.github)}" target="_blank" rel="noopener noreferrer" id="gh-source-link">GitHub ${icon('external')}</a>` : ''}
        </div>
      </div>
      ${entry.localAnnotated ? `<div class="historical-note">说明：本文件完整保留了你的 153 行逐行中文学习注释，未直接覆盖。上游 <code>#860</code> 修复了 <code>get_texts()</code> 兼容预训练 <code>{"text": ...}</code> JSONL 格式，可点右上角 GitHub 对照查看。</div>` : ''}
      <div class="source-viewer" id="source-viewer" data-file="${esc(entry.path)}">
        <p class="source-loading">正在加载源码…</p>
      </div>
    </div>`;
}

export async function mountSourceFile(root, filePath, initialLine, versionCheck) {
  const entry = (content.sources || []).find(s => s.path === filePath);
  const viewer = root.querySelector('#source-viewer');
  if (!entry || !viewer) return () => {};
  let rawText = '';
  try {
    const res = await fetch(`${base}source/${encodeURI(entry.path)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rawText = await res.text();
  } catch {
    if (!versionCheck()) return () => {};
    viewer.innerHTML = `<p class="source-loading">加载失败，请直接前往 ${entry.github ? `<a href="${esc(entry.github)}" target="_blank" rel="noopener noreferrer">GitHub 查看</a>` : '本地目录打开'}。</p>`;
    return () => {};
  }
  if (!versionCheck() || !viewer.isConnected) return () => {};

  const rawLines = rawText.replace(/\r\n/g, '\n').split('\n');
  const highlighted = hljs.highlight(rawText.replace(/\r\n/g, '\n'), { language: 'python' }).value;
  // 按行安全切分 highlight.js HTML（补齐跨行 <span> 标签）
  const openStack = [];
  const htmlLines = highlighted.split('\n').map(line => {
    const prefix = openStack.join('');
    const tagRe = /<\/?span\b[^>]*>/g;
    let m;
    while ((m = tagRe.exec(line))) {
      if (m[0].startsWith('</')) openStack.pop();
      else openStack.push(m[0]);
    }
    const suffix = '</span>'.repeat(openStack.length);
    return prefix + (line || ' ') + suffix;
  });

  viewer.innerHTML = `<div class="code-meta"><span>Python · ${rawLines.length} 行 · 点击行号可高亮定位</span>${entry.tag ? `<span class="source-tag ${entry.localAnnotated || entry.localOnly ? 'local' : ''}">${esc(entry.tag)}</span>` : ''}</div><div class="code-table-wrap"><table class="code-table" aria-label="${esc(entry.path)} 源码"><tbody>${htmlLines.map((hl, idx) => {
    const n = idx + 1;
    return `<tr id="L${n}" class="${n === initialLine ? 'hl-line' : ''}"><td class="ln"><button type="button" data-line="${n}" aria-label="定位第 ${n} 行">${n}</button></td><td class="lc"><code class="hljs">${hl}</code></td></tr>`;
  }).join('')}</tbody></table></div>`;

  const ghLink = root.querySelector('#gh-source-link');
  function focusLine(n, updateUrl = false) {
    viewer.querySelectorAll('tr.hl-line').forEach(tr => tr.classList.remove('hl-line'));
    if (n > 0) {
      const row = viewer.querySelector(`#L${n}`);
      const wrap = viewer.querySelector('.code-table-wrap');
      if (row) {
        row.classList.add('hl-line');
        if (wrap) wrap.scrollTop = Math.max(0, row.offsetTop - wrap.clientHeight / 2 + row.clientHeight / 2);
      }
      if (ghLink && entry.github) ghLink.href = `${entry.github}#L${n}`;
      if (updateUrl) history.replaceState(null, '', `#/source/${encodeURI(entry.path)}?line=${n}`);
    }
  }
  if (initialLine > 0) focusLine(initialLine, false);

  const onViewerClick = e => {
    const btn = e.target.closest('[data-line]');
    if (!btn) return;
    focusLine(Number(btn.dataset.line), true);
  };
  viewer.addEventListener('click', onViewerClick);

  const copyBtn = root.querySelector('#copy-source-btn');
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      copyBtn.textContent = '已复制';
      setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = '复制全文'; }, 1400);
    } catch {
      copyBtn.textContent = '请手动复制';
    }
  };
  copyBtn?.addEventListener('click', onCopy);

  return () => {
    viewer.removeEventListener('click', onViewerClick);
    copyBtn?.removeEventListener('click', onCopy);
  };
}
