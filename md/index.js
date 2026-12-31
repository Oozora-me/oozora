import { DOC_GROUPS } from './config.js';

/* ------------------------------------------------------------------ *
 * Oozora 桥牌笔记：本地渲染的轻量文档站
 * 依赖（均在 ./assets/ 本地加载，无 CDN）：
 *  - marked（Markdown → HTML）
 *  - KaTeX（$...$ / $$...$$ 数学公式）
 *  - Mermaid（```mermaid 图表，按需懒加载）
 * ------------------------------------------------------------------ */

const FILES = [];
for (const group of DOC_GROUPS) {
  for (const file of group.files) {
    FILES.push({ ...file, groupTitle: group.title, sub: Boolean(group.parent) });
  }
}
const PATH_SET = new Set(FILES.map((f) => f.path));
const DEFAULT_PATH = FILES[0]?.path ?? '';

const articleEl = document.getElementById('article');
const sidebarEl = document.getElementById('sidebar');
const tocEl = document.getElementById('toc');
const themeBtn = document.getElementById('themeBtn');
const menuBtn = document.getElementById('menuBtn');
const scrim = document.getElementById('scrim');

const mdCache = new Map();
const scriptCache = new Map();
let currentPath = '';
let renderToken = 0;

/* ---------------------------- 工具 ---------------------------- */
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function loadScript(src) {
  if (scriptCache.has(src)) return scriptCache.get(src);
  const promise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`无法加载脚本：${src}`));
    document.head.appendChild(el);
  });
  scriptCache.set(src, promise);
  return promise;
}

function slugify(text) {
  const base = String(text)
    .trim()
    .toLowerCase()
    .replace(/[`*_~()[\]{}<>]/g, '')
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'section';
}

/* --------------------------- 侧边栏 --------------------------- */
function buildSidebar() {
  let html = '';
  let lastGroup = '';
  for (const group of DOC_GROUPS) {
    if (group.parent && group.title !== lastGroup) {
      html += `<div class="side-sub">${escapeHtml(group.title)}</div>`;
    } else if (!group.parent) {
      html += `<div class="side-group"><div class="side-title">${escapeHtml(group.title)}</div>`;
    }
    lastGroup = group.title;
    for (const file of group.files) {
      html += `<button type="button" class="side-link ${group.parent ? 'is-sub' : ''}" data-path="${escapeHtml(file.path)}">${escapeHtml(file.label)}</button>`;
    }
    if (!group.parent) html += '</div>';
  }
  html += `<div class="side-foot">
      <div>最后更新：2026-12</div>
      <div style="margin-top:6px">新增笔记：在 <code>md/</code> 里放好 <code>.md</code>，再到 <code>config.js</code> 登记一行即可。</div>
    </div>`;
  sidebarEl.innerHTML = html;

  sidebarEl.addEventListener('click', (event) => {
    const btn = event.target.closest('.side-link');
    if (!btn) return;
    const path = btn.dataset.path;
    if (path && PATH_SET.has(path)) {
      if (path !== currentPath) location.hash = `#${path}`;
      closeNav();
    }
  });
}

function markActiveSidebar() {
  sidebarEl.querySelectorAll('.side-link').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.path === currentPath);
    if (btn.classList.contains('is-active')) btn.scrollIntoView({ block: 'nearest' });
  });
}

function openNav() {
  document.body.classList.add('nav-open');
}
function closeNav() {
  document.body.classList.remove('nav-open');
}

/* ---------------------------- 数学公式 ---------------------------- */
function protectMath(markdown) {
  const math = [];
  const add = (tex, display) => {
    math.push({ tex: tex.trim(), display });
    return `@@OZMATH${math.length - 1}@@`;
  };
  const convert = (chunk) =>
    chunk
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => add(t, true))
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => add(t, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => add(t, false))
      .replace(/\$([^\s$][^$\n]*?)\$/g, (_, t) => add(t, false));

  // 代码块与行内代码里不做公式替换
  const parts = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  const out = parts.map((part, index) => (index % 2 === 1 ? part : convert(part))).join('');
  return { markdown: out, math };
}

function restoreMath(html, math) {
  return html.replace(/@@OZMATH(\d+)@@/g, (_, raw) => {
    const item = math[Number(raw)];
    if (!item) return '';
    if (!window.katex) return escapeHtml(item.tex);
    try {
      return window.katex.renderToString(item.tex, {
        displayMode: item.display,
        throwOnError: false,
        strict: 'ignore',
      });
    } catch {
      return escapeHtml(item.tex);
    }
  });
}

/* ------------------------- Markdown 渲染 ------------------------- */
function renderMarkdown(raw, path) {
  if (!window.marked) throw new Error('Markdown 解析器尚未加载完成，请刷新页面重试。');
  const { markdown, math } = protectMath(raw);
  let html = window.marked.parse(markdown, { gfm: true, breaks: false });
  html = restoreMath(html, math);
  articleEl.innerHTML = html;

  // 链接处理：旧链接 /md/index.html#xxx → #xxx；站外链接新窗口打开
  articleEl.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (href.startsWith('/md/index.html#')) {
      a.setAttribute('href', href.replace('/md/index.html', ''));
    } else if (href.startsWith('/md/') && href.includes('#')) {
      a.setAttribute('href', '#' + href.split('#')[1]);
    } else if (/^https?:\/\//i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noreferrer');
    }
  });

  // 表格外包一层横向滚动容器
  articleEl.querySelectorAll('table').forEach((table) => {
    if (table.parentElement && table.parentElement.classList.contains('table-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  // Mermaid：```mermaid → <div class="mermaid">
  const mermaidNodes = [];
  articleEl.querySelectorAll('pre > code.language-mermaid').forEach((code) => {
    const pre = code.parentElement;
    const div = document.createElement('div');
    div.className = 'mermaid';
    div.textContent = code.textContent || '';
    pre.replaceWith(div);
    mermaidNodes.push(div);
  });

  // 叫牌流程：```auction → 叫牌表
  articleEl.querySelectorAll('pre > code.language-auction').forEach((code) => {
    const pre = code.parentElement;
    if (pre) pre.replaceWith(buildAuction(code.textContent || ''));
  });

  decorateHeadings();
  buildToc();
  appendPager(path);
  appendCredit();

  return mermaidNodes;
}

function decorateHeadings() {
  const used = new Map();
  articleEl.querySelectorAll('h1, h2, h3, h4').forEach((heading) => {
    const text = heading.textContent || '';
    let id = slugify(text);
    if (used.has(id)) {
      const next = used.get(id) + 1;
      used.set(id, next);
      id = `${id}-${next}`;
    } else {
      used.set(id, 0);
    }
    heading.id = `sec-${id}`;
  });
}

function buildToc() {
  const headings = [...articleEl.querySelectorAll('h2, h3')];
  if (!headings.length) {
    tocEl.innerHTML = '';
    tocEl.style.display = 'none';
    return;
  }
  tocEl.style.display = '';
  tocEl.innerHTML =
    '<div class="toc-title">本页目录</div>' +
    headings
      .map(
        (h) =>
          `<a href="#${h.id}" data-target="${h.id}" class="${h.tagName === 'H3' ? 'lv3' : ''}">${escapeHtml(h.textContent || '')}</a>`,
      )
      .join('');
  tocEl.onclick = (event) => {
    const link = event.target.closest('a[data-target]');
    if (!link) return;
    event.preventDefault();
    const target = document.getElementById(link.dataset.target);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}

function appendPager(path) {
  const index = FILES.findIndex((f) => f.path === path);
  const prev = index > 0 ? FILES[index - 1] : null;
  const next = index >= 0 && index < FILES.length - 1 ? FILES[index + 1] : null;
  if (!prev && !next) return;
  const nav = document.createElement('nav');
  nav.className = 'pager';
  const arrow = (dir) =>
    `<span class="pg-icon" aria-hidden="true">${dir === 'prev' ? '&larr;' : '&rarr;'}</span>`;
  nav.innerHTML = `
    ${
      prev
        ? `<a class="pg-prev" href="#${escapeHtml(prev.path)}">${arrow('prev')}<span class="pg-text"><span class="pg-dir">上一篇</span><span class="pg-title">${escapeHtml(prev.label)}</span></span></a>`
        : '<span class="pg-prev"></span>'
    }
    ${
      next
        ? `<a class="pg-next" href="#${escapeHtml(next.path)}">${arrow('next')}<span class="pg-text"><span class="pg-dir">下一篇</span><span class="pg-title">${escapeHtml(next.label)}</span></span></a>`
        : '<span class="pg-next"></span>'
    }
  `;
  articleEl.appendChild(nav);
}

function appendCredit() {
  const div = document.createElement('div');
  div.className = 'foot-credit';
  div.innerHTML = '笔记内容仅代表个人理解，欢迎交流指正 · <a href="../index.html">Oozora</a> · <a href="https://hayato.oozora.top/" target="_blank" rel="noreferrer">Hayato</a> · <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" data-beian>皖ICP备2025094591号-2</a>';
  articleEl.appendChild(div);
}

/* ------------------------- 叫牌流程区块 ------------------------- */
const AUCTION_SEATS = ['N', 'E', 'S', 'W'];
const SUIT_GLYPH = { C: '♣', D: '♦', H: '♥', S: '♠', N: 'NT' };

function rotateSeats(seats, dealer) {
  const idx = seats.indexOf(dealer);
  if (idx < 0) return seats.slice();
  return seats.slice(idx).concat(seats.slice(0, idx));
}

/** 把 ```auction 代码块解析为叫牌表（4 列按发牌方位轮转） */
function buildAuction(source) {
  let dealer = 'N';
  let seats = null;
  const tokens = [];
  for (const rawLine of String(source).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const meta = line.match(/^(dealer|vul|vulnerable)\s*[:：]\s*(.+)$/i);
    if (meta) {
      if (/dealer/i.test(meta[1])) {
        const d = meta[2].trim().toUpperCase().slice(0, 1);
        if (AUCTION_SEATS.includes(d)) dealer = d;
      }
      continue;
    }
    const parts = line.split(/\s+/);
    if (!seats && parts.length === 4 && parts.every((p) => /^[NESW]$/i.test(p))) {
      seats = parts.map((p) => p.toUpperCase());
      if (!/dealer\s*[:：]/i.test(String(source))) dealer = seats[0];
      continue;
    }
    for (const part of parts) tokens.push(part);
  }
  if (!seats) seats = AUCTION_SEATS.slice();
  const order = rotateSeats(seats, dealer);

  const root = document.createElement('div');
  root.className = 'auction';
  root.setAttribute('role', 'table');
  root.setAttribute('aria-label', `叫牌流程（发牌 ${dealer}）`);

  const head = document.createElement('div');
  head.className = 'auction-head';
  order.forEach((seat) => {
    const cell = document.createElement('div');
    cell.className = `auction-seat${seat === dealer ? ' is-dealer' : ''}`;
    cell.textContent = seat;
    head.appendChild(cell);
  });
  root.appendChild(head);

  const rows = [];
  let row = null;
  tokens.forEach((token, i) => {
    if (i % 4 === 0) {
      row = document.createElement('div');
      row.className = 'auction-row';
      rows.push(row);
    }
    const seat = order[i % 4];
    const cell = document.createElement('div');
    cell.className = `auction-cell${seat === 'E' || seat === 'W' ? ' is-ew' : ''}`;
    cell.appendChild(renderBid(token));
    row.appendChild(cell);
  });
  rows.forEach((r) => root.appendChild(r));

  // 末尾未填满的一行补空格子，保持网格对齐
  if (tokens.length && tokens.length % 4 !== 0) {
    for (let i = tokens.length % 4; i < 4; i++) {
      const cell = document.createElement('div');
      cell.className = 'auction-cell';
      row.appendChild(cell);
    }
  }
  return root;
}

function renderBid(token) {
  const span = document.createElement('span');
  const raw = String(token).trim();
  const upper = raw.toUpperCase();
  if (/^(P|PASS|-|—)$/.test(upper)) {
    span.className = 'bid bid-pass';
    span.textContent = 'Pass';
    return span;
  }
  if (upper === 'X' || upper === 'DBL' || upper === 'D') {
    span.className = 'bid bid-double';
    span.textContent = 'X';
    return span;
  }
  if (upper === 'XX' || upper === 'RDBL' || upper === 'RD') {
    span.className = 'bid bid-double';
    span.textContent = 'XX';
    return span;
  }
  if (/^[?？]+$/.test(raw)) {
    span.className = 'bid bid-unknown';
    span.textContent = '?';
    return span;
  }
  const m = upper.match(/^([1-7])(NT|[CDHS])$/);
  if (m) {
    const strain = m[2];
    const isRed = strain === 'D' || strain === 'H';
    span.className = `bid bid-contract${isRed ? ' is-red' : ''}`;
    const level = document.createElement('span');
    level.textContent = m[1];
    const suit = document.createElement('span');
    suit.textContent = SUIT_GLYPH[strain === 'NT' ? 'N' : strain];
    span.append(level, suit);
    return span;
  }
  span.className = 'bid bid-pass';
  span.textContent = raw;
  return span;
}

/* --------------------------- 加载与渲染 --------------------------- */
function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

async function loadMarkdown(path) {
  if (mdCache.has(path)) return mdCache.get(path);
  const res = await fetch(`./${path}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`读取 ${path} 失败（HTTP ${res.status}）`);
  const text = await res.text();
  mdCache.set(path, text);
  return text;
}

async function renderFile(path) {
  const token = ++renderToken;
  currentPath = path;
  markActiveSidebar();
  articleEl.innerHTML = '<div class="status">正在加载笔记…</div>';
  tocEl.innerHTML = '';
  try {
    const raw = await loadMarkdown(path);
    if (token !== renderToken) return;
    const mermaidNodes = renderMarkdown(raw, path);
    document.title = `${FILES.find((f) => f.path === path)?.label ?? '桥牌笔记'} · Oozora`;
    if (mermaidNodes.length) {
      try {
        await loadScript('./assets/mermaid.min.js');
        if (token !== renderToken) return;
        window.mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: currentTheme() === 'dark' ? 'dark' : 'neutral',
          fontFamily: 'inherit',
          flowchart: { htmlLabels: false, useMaxWidth: true },
        });
        await window.mermaid.run({ nodes: mermaidNodes });
      } catch (error) {
        mermaidNodes.forEach((node) => {
          node.textContent = `图表渲染失败：${error instanceof Error ? error.message : String(error)}`;
        });
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  } catch (error) {
    if (token !== renderToken) return;
    articleEl.innerHTML = `<div class="status">加载失败：${escapeHtml(error instanceof Error ? error.message : String(error))}</div>`;
  }
}

function resolvePathFromHash() {
  const raw = location.hash.replace(/^#/, '');
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    return PATH_SET.has(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function handleRoute() {
  // 首次无 hash 进入时 currentPath 为空字符串，必须用 || 才会落到默认文档
  const path = resolvePathFromHash() || currentPath || DEFAULT_PATH;
  if (!path) {
    articleEl.innerHTML = '<div class="status">还没有任何笔记。请先在 md/config.js 中登记文档。</div>';
    return;
  }
  renderFile(path);
}

function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('oz-theme', next);
  } catch {
    /* ignore */
  }
  if (currentPath) renderFile(currentPath);
}

/* ---------------------------- 启动 ---------------------------- */
buildSidebar();
menuBtn?.addEventListener('click', () => {
  if (document.body.classList.contains('nav-open')) closeNav();
  else openNav();
});
scrim?.addEventListener('click', closeNav);
themeBtn?.addEventListener('click', toggleTheme);
window.addEventListener('hashchange', () => {
  const path = resolvePathFromHash();
  if (path && path !== currentPath) renderFile(path);
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeNav();
});

if (!window.marked) {
  articleEl.innerHTML = '<div class="status">解析器加载失败，请刷新页面重试。</div>';
} else {
  handleRoute();
}
