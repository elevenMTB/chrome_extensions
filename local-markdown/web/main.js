import { initTransport, rpc, readBytes, writeBytes, sha256Hex, transportMode } from './transport.js';
import { parseBlocks, spliceBlock, resolveRelative } from './doc.js';
import { createEditor, destroyEditor } from './editor.js';

const $ = (sel) => document.querySelector(sel);

const state = {
  target: 'local',
  root: '',
  path: '',
  content: '',
  hash: '',
  size: 0,
  mtime: 0,
  dirty: false,
  editing: null,
  sourceMode: false,
  sourceView: null,
  pollMs: 10000,
  stable: 0,
  timer: null,
};

/* ------------------------------- 工具 ------------------------------- */

function setStatus(text) {
  $('#status').textContent = text || '';
}

function dirOf(p) {
  const i = p.lastIndexOf('/');
  return i < 0 ? '' : p.slice(0, i);
}

function mimeOf(p) {
  const ext = p.split('.').pop().toLowerCase();
  return (
    {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      webp: 'image/webp',
      svg: 'image/svg+xml',
      avif: 'image/avif',
    }[ext] || 'application/octet-stream'
  );
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function showBanner(text, actionLabel, action) {
  const b = $('#banner');
  b.hidden = false;
  b.textContent = '';
  const span = document.createElement('span');
  span.textContent = text;
  b.appendChild(span);
  if (actionLabel && action) {
    const btn = document.createElement('button');
    btn.textContent = actionLabel;
    btn.onclick = action;
    b.appendChild(btn);
  }
}

function hideBanner() {
  $('#banner').hidden = true;
}

/* ------------------------------ 渲染 ------------------------------ */

function renderDoc() {
  const host = $('#blocks');
  const top = host.scrollTop;
  host.hidden = false;
  host.textContent = '';
  const blocks = parseBlocks(state.content);
  const frag = document.createDocumentFragment();
  blocks.forEach((b, i) => frag.appendChild(blockEl(b, i)));
  if (blocks.length === 0) {
    const hint = document.createElement('div');
    hint.className = 'empty-blk';
    hint.textContent = '空文档 · 点这里或按「源码」开始写';
    hint.onclick = () => enterSourceMode();
    frag.appendChild(hint);
  } else {
    const row = document.createElement('div');
    row.className = 'append-row';
    const add = document.createElement('button');
    add.className = 'append-btn';
    add.textContent = '+';
    add.title = '在文末新建段落';
    add.onclick = (ev) => {
      ev.stopPropagation();
      appendBlock();
    };
    row.appendChild(add);
    frag.appendChild(row);
  }
  host.appendChild(frag);
  host.scrollTop = top;
  $('#empty').hidden = true;
  resolveAssets(host);
}

function blockEl(block, index) {
  const el = document.createElement('div');
  el.className = 'blk';
  el.dataset.index = String(index);
  el.dataset.start = String(block.start);
  el.dataset.end = String(block.end);
  el.innerHTML = block.html;
  if (block.editable) {
    el.addEventListener('dblclick', (ev) => {
      if (ev.target.closest('a, input, .mermaid svg')) return;
      ev.preventDefault();
      openBlockEditor(el, block, ev);
    });
  }
  return el;
}

/* --------------------------- 块内源码编辑 --------------------------- */

// 把渲染块里点击位置的纯文本偏移，近似映射回 markdown 源码偏移
function mapPlainToSource(src, plainLen) {
  let count = 0;
  let i = 0;
  while (i < src.length && count < plainLen) {
    if ('*_`#>[]()!|~'.includes(src[i])) {
      i += 1;
      continue;
    }
    count += 1;
    i += 1;
  }
  return i;
}

function caretSourcePos(el, ev, src) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return src.length;
    const point = sel.getRangeAt(0).cloneRange();
    point.collapse(true);
    if (!el.contains(point.startContainer)) return src.length;
    const head = document.createRange();
    head.selectNodeContents(el);
    head.setEnd(point.startContainer, point.startOffset);
    return mapPlainToSource(src, head.toString().length);
  } catch (_) {
    return src.length;
  }
}

function openBlockEditor(el, block, ev) {
  if (state.editing || state.sourceMode) return;
  const src = state.content.slice(block.start, block.end);
  const caret = ev ? caretSourcePos(el, ev, src) : src.length;
  const original = el.innerHTML;
  el.classList.add('editing');
  el.textContent = '';
  const mount = document.createElement('div');
  el.appendChild(mount);

  const view = createEditor({
    doc: src,
    parent: mount,
    onCommit: () => commitBlock(),
    onCancel: () => commitBlock(),
  });
  try {
    view.dispatch({ selection: { anchor: Math.min(caret, view.state.doc.length) } });
  } catch (_) {
    /* ignore */
  }

  state.editing = { block, view, el, original, src };
  // 捕获阶段读取按键前的选区：第一次 Cmd+A 选中本块，第二次才升级为整篇
  view.dom.addEventListener(
    'keydown',
    (ev) => {
      if (!(ev.metaKey || ev.ctrlKey) || ev.key.toLowerCase() !== 'a') return;
      const { from, to } = view.state.selection.main;
      if (from === 0 && to === view.state.doc.length && view.state.doc.length > 0) {
        ev.preventDefault();
        selectWholeDocument();
      }
    },
    true,
  );
  view.dom.addEventListener('focusout', () => {
    setTimeout(() => {
      if (state.editing && state.editing.view === view && !el.contains(document.activeElement)) {
        commitBlock();
      }
    }, 0);
  });
  setStatus('编辑中 · Esc 或 Cmd/Ctrl+Enter 完成');
}

function commitBlock() {
  const ed = state.editing;
  if (!ed) return;
  if (ed.append) {
    commitAppend();
    return;
  }
  const next = ed.view.state.doc.toString();
  state.editing = null;
  destroyEditor(ed.view);
  ed.el.classList.remove('editing');
  if (next === ed.src) {
    ed.el.innerHTML = ed.original;
    resolveAssets(ed.el);
    setStatus('');
    return;
  }
  state.content = spliceBlock(state.content, ed.block, next);
  state.dirty = true;
  renderDoc();
  scheduleSave();
  setStatus('未保存');
}

/* --------------------------- 文末追加 --------------------------- */

// 块内连按两次全选，升级为整篇；用于「一键清空整篇」这类操作
function selectWholeDocument() {
  commitBlock();
  enterSourceMode();
  const view = state.sourceView;
  if (!view) return;
  view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
  setStatus('已全选整篇 · Delete 清空 · Esc 返回预览');
}

// 双击正文下方空白处，直接在文末续写
function appendBlock() {
  if (state.editing || state.sourceMode || !state.path) return;
  const host = $('#blocks');
  const row = host.querySelector('.append-row');
  if (row) row.remove();
  const el = document.createElement('div');
  el.className = 'blk editing';
  const mount = document.createElement('div');
  el.appendChild(mount);
  host.appendChild(el);
  const view = createEditor({
    doc: '',
    parent: mount,
    onCommit: () => commitAppend(),
    onCancel: () => commitAppend(),
  });
  state.editing = { append: true, view, el, block: null, original: '', src: '' };
  view.dom.addEventListener('focusout', () => {
    setTimeout(() => {
      if (state.editing && state.editing.view === view && !el.contains(document.activeElement)) commitAppend();
    }, 0);
  });
  el.scrollIntoView({ block: 'nearest' });
  setStatus('在文末继续写 · Esc 完成');
}

function commitAppend() {
  const ed = state.editing;
  if (!ed || !ed.append) return;
  const text = ed.view.state.doc.toString().replace(/\s+$/, '');
  state.editing = null;
  destroyEditor(ed.view);
  ed.el.remove();
  if (!text) {
    renderDoc();
    setStatus('');
    return;
  }
  const base = state.content.replace(/\s+$/, '');
  state.content = (base ? base + '\n\n' : '') + text + '\n';
  state.dirty = true;
  renderDoc();
  scheduleSave();
  setStatus('未保存');
}

/* ------------------------------ 保存 ------------------------------ */

let saveTimer = null;

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 600);
}

async function save() {
  if (!state.dirty || !state.path) return;
  const bytes = new TextEncoder().encode(state.content);
  try {
    const r = await writeBytes(state.target, state.root, state.path, bytes, state.hash);
    state.hash = r.hash;
    state.size = r.size;
    state.mtime = r.mtimeMs;
    state.dirty = false;
    hideBanner();
    setStatus('已保存 ' + new Date().toLocaleTimeString());
  } catch (e) {
    if (e.message === 'conflict') {
      showBanner('文件已在别处被修改，未覆盖保存', '以远端为准重新加载', () => reloadFromRemote(false));
      setStatus('保存冲突');
    } else {
      setStatus('保存失败: ' + e.message);
    }
  }
}

/* ------------------------------ 读取 ------------------------------ */

function persistPrefs() {
  try {
    localStorage.setItem(
      'lmd.prefs',
      JSON.stringify({ target: state.target, root: state.root, path: state.path }),
    );
  } catch (_) {
    /* ignore */
  }
}

async function openRoot() {
  const target = $('#target').value;
  const root = $('#root').value.trim();
  if (!root) return;
  state.target = target;
  state.root = root.replace(/\/+$/, '');
  state.path = '';
  state.content = '';
  state.dirty = false;
  $('#blocks').textContent = '';
  $('#blocks').hidden = true;
  $('#pathbar').textContent = '';
  persistPrefs();

  setStatus('准备中…');
  try {
    if (target !== 'local') {
      const info = await rpc('prepare', { target });
      setStatus('已连接 ' + (info.platform || '') + (info.firstTime ? ' · 首次上传 agent' : ''));
    } else {
      setStatus('本地模式');
    }
    await loadTree();
    setStatus('就绪');
  } catch (e) {
    setStatus('连接失败: ' + e.message);
    return;
  }
}

async function createFile(name) {
  let rel = (name || '').trim().replace(/^\/+/, '');
  if (!rel) return;
  if (!/\.[a-zA-Z0-9]+$/.test(rel)) rel += '.md';
  try {
    await writeBytes(state.target, state.root, rel, new Uint8Array(0), 'missing');
  } catch (e) {
    if (e.message !== 'conflict') {
      setStatus('新建失败: ' + e.message);
      return;
    }
  }
  $('#newrow').hidden = true;
  $('#newname').value = '';
  await loadTree();
  await openFile(rel);
}

async function loadTree() {
  const tree = $('#tree');
  tree.textContent = '';
  try {
    const entries = await rpc('list', { target: state.target, root: state.root, path: '' });
    tree.appendChild(dirList(entries, ''));
  } catch (e) {
    setStatus('列目录失败: ' + e.message);
  }
}

function dirList(entries, base) {
  const box = document.createElement('div');
  for (const entry of entries) {
    const rel = base ? base + '/' + entry.name : entry.name;
    const row = document.createElement('div');
    row.className = 'row';
    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.textContent = entry.type === 'dir' ? '▸' : '·';
    const label = document.createElement('span');
    label.className = 'name';
    label.textContent = entry.name;
    row.append(icon, label);
    box.appendChild(row);

    if (entry.type === 'dir') {
      let childBox = null;
      const ensureChildren = async () => {
        if (childBox) return childBox;
        childBox = document.createElement('div');
        childBox.className = 'children';
        box.insertBefore(childBox, row.nextSibling);
        try {
          const kids = await rpc('list', { target: state.target, root: state.root, path: rel });
          childBox.appendChild(dirList(kids, rel));
        } catch (e) {
          childBox.textContent = '读取失败: ' + e.message;
        }
        return childBox;
      };
      const expand = async () => {
        const cb = await ensureChildren();
        row.classList.add('open');
        icon.textContent = '▾';
        cb.hidden = false;
        return cb;
      };
      row.onclick = async () => {
        if (!row.classList.contains('open')) {
          await expand();
          return;
        }
        row.classList.remove('open');
        icon.textContent = '▸';
        if (childBox) childBox.hidden = true;
      };

      const add = document.createElement('span');
      add.className = 'add';
      add.textContent = '+';
      add.title = '在此目录新建文件';
      add.onclick = async (ev) => {
        ev.stopPropagation();
        const cb = await expand();
        inlineNewFile(cb, rel);
      };
      row.appendChild(add);
    } else if (/\.(md|markdown|txt)$/i.test(entry.name)) {
      row.onclick = () => openFile(rel, row);
    } else {
      row.classList.add('dim');
    }
  }
  return box;
}

function inlineNewFile(container, base) {
  const wrap = document.createElement('div');
  wrap.className = 'newrow inline';
  const input = document.createElement('input');
  input.placeholder = 'name.md';
  wrap.appendChild(input);
  container.prepend(wrap);
  input.focus();

  const close = () => wrap.remove();
  input.addEventListener('keydown', async (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      const name = input.value.trim();
      close();
      if (name) await createFile(base ? base + '/' + name : name);
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    }
  });
  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (!wrap.contains(document.activeElement)) close();
    }, 120);
  });
}

async function openFile(rel, row) {
  if (state.sourceMode) commitSource();
  if (state.editing) commitBlock();
  for (const el of document.querySelectorAll('.tree .row.active')) el.classList.remove('active');
  if (row) row.classList.add('active');
  state.path = rel;
  persistPrefs();
  $('#pathbar').textContent = `${state.target === 'local' ? '本机' : state.target.slice(4)} : ${state.root}/${rel}`;
  try {
    const { bytes, size, mtimeMs } = await readBytes(state.target, state.root, rel);
    state.content = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    state.hash = await sha256Hex(bytes);
    state.size = size;
    state.mtime = mtimeMs;
    state.dirty = false;
    state.pollMs = 10000;
    state.stable = 0;
    hideBanner();
    if (state.sourceMode) {
      destroyEditor(state.sourceView);
      state.sourceMode = false;
      state.sourceView = null;
      $('#srcmode').hidden = true;
      $('#srcmode').textContent = '';
      $('#mode').textContent = '源码';
    }
    renderDoc();
    setStatus(`${bytes.length} B`);
    if (!state.content.trim()) enterSourceMode();
    startPolling();
  } catch (e) {
    setStatus('打开失败: ' + e.message);
  }
}

async function reloadFromRemote(keepScroll) {
  if (!state.path) return;
  const host = $('#blocks');
  const top = host.scrollTop;
  try {
    const { bytes, size, mtimeMs } = await readBytes(state.target, state.root, state.path);
    state.content = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    state.hash = await sha256Hex(bytes);
    state.size = size;
    state.mtime = mtimeMs;
    state.dirty = false;
    hideBanner();
    renderDoc();
    if (keepScroll) host.scrollTop = top;
    setStatus('已同步 ' + new Date().toLocaleTimeString());
  } catch (e) {
    setStatus('刷新失败: ' + e.message);
  }
}

/* ------------------------------ 轮询 ------------------------------ */

function startPolling() {
  clearTimeout(state.timer);
  const tick = async () => {
    state.timer = setTimeout(tick, state.pollMs);
    if (document.hidden || !state.path || state.editing || state.sourceMode) return;
    try {
      const st = await rpc('stat', { target: state.target, root: state.root, path: state.path });
      if (st.mtimeMs !== state.mtime || st.size !== state.size) {
        state.pollMs = 1000;
        state.stable = 0;
        if (state.dirty) {
          showBanner('文件已在别处更新，本地有未保存修改', '丢弃本地并重新加载', () => reloadFromRemote(false));
        } else {
          await reloadFromRemote(true);
        }
      } else {
        state.stable += 1;
        if (state.stable >= 3) state.pollMs = 10000;
      }
    } catch (_) {
      /* 单次失败忽略，下次再试 */
    }
  };
  tick();
}

/* ---------------------------- 源码模式 ---------------------------- */

function toggleSource() {
  if (!state.path) return;
  if (state.editing) commitBlock();
  if (state.sourceMode) commitSource();
  else enterSourceMode();
}

function enterSourceMode() {
  if (!state.path || state.sourceMode) return;
  state.sourceMode = true;
  $('#mode').textContent = '预览';
  $('#blocks').hidden = true;
  const box = $('#srcmode');
  box.hidden = false;
  box.textContent = '';
  state.sourceView = createEditor({
    doc: state.content,
    parent: box,
    onCancel: () => commitSource(),
  });
  setStatus('整篇源码模式 · Esc 返回预览');
}

function commitSource() {
  if (!state.sourceMode || !state.sourceView) return;
  const text = state.sourceView.state.doc.toString();
  state.sourceMode = false;
  destroyEditor(state.sourceView);
  state.sourceView = null;
  const box = $('#srcmode');
  box.hidden = true;
  box.textContent = '';
  $('#blocks').hidden = false;
  $('#mode').textContent = '源码';
  if (text !== state.content) {
    state.content = text;
    state.dirty = true;
    renderDoc();
    scheduleSave();
    setStatus('未保存');
  } else {
    setStatus('');
  }
}

/* ---------------------------- 资源加载 ---------------------------- */

const assetCache = new Map();
const mermaidCache = new Map();
let mermaidPromise = null;

function simpleHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h);
}

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('./vendor/mermaid.min.js', location.href).href;
      s.onload = () => {
        window.mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'strict' });
        resolve(window.mermaid);
      };
      s.onerror = () => reject(new Error('mermaid 加载失败'));
      document.head.appendChild(s);
    });
  }
  return mermaidPromise;
}

async function renderMermaid(el) {
  const src = el.getAttribute('data-src') || '';
  const key = simpleHash(src);
  if (mermaidCache.has(key)) {
    el.innerHTML = mermaidCache.get(key);
    return;
  }
  try {
    const mermaid = await loadMermaid();
    const { svg } = await mermaid.render('mmd' + Math.random().toString(36).slice(2), src);
    mermaidCache.set(key, svg);
    el.innerHTML = svg;
  } catch (e) {
    el.innerHTML = '<div class="mermaid-error">' + escapeHtml(e.message || e) + '</div>';
  }
}

async function resolveImage(img) {
  const raw = img.getAttribute('data-src');
  if (!raw) return;
  const rel = resolveRelative(dirOf(state.path), raw);
  if (!rel) return;
  const key = `${state.target}|${state.root}|${rel}`;
  try {
    const st = await rpc('stat', { target: state.target, root: state.root, path: rel });
    const hit = assetCache.get(key);
    if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) {
      img.src = hit.url;
      return;
    }
    const { bytes } = await readBytes(state.target, state.root, rel);
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeOf(rel) }));
    if (hit) URL.revokeObjectURL(hit.url);
    assetCache.set(key, { mtime: st.mtimeMs, size: st.size, url });
    img.src = url;
  } catch (_) {
    /* 图片不存在时保留占位 */
  }
}

function resolveAssets(root) {
  for (const el of root.querySelectorAll('.mermaid')) renderMermaid(el);
  for (const img of root.querySelectorAll('img.md-img[data-src]')) resolveImage(img);
}

/* ---------------------------- 目录选择 ---------------------------- */

let pickPath = '';

async function openPicker() {
  $('#picker').hidden = false;
  $('#pick-list').textContent = '读取中…';
  await browseTo($('#root').value.trim() || '~');
}

async function browseTo(path) {
  const list = $('#pick-list');
  try {
    const r = await rpc('browse', { target: $('#target').value, path });
    pickPath = r.path;
    $('#pick-path').textContent = r.path;
    $('#pick-path').dataset.parent = r.parent || '';
    $('#pick-path').dataset.home = r.home || '';
    list.textContent = '';
    if (!r.entries.length) {
      const empty = document.createElement('div');
      empty.className = 'pick-empty';
      empty.textContent = '（没有子目录）';
      list.appendChild(empty);
    }
    for (const entry of r.entries) {
      const row = document.createElement('div');
      row.className = 'pick-row';
      row.textContent = entry.name;
      row.onclick = () => browseTo((pickPath === '/' ? '' : pickPath) + '/' + entry.name);
      list.appendChild(row);
    }
  } catch (e) {
    list.textContent = '读取失败: ' + e.message;
  }
}

/* ------------------------------ 启动 ------------------------------ */

async function boot() {
  const mode = await initTransport();
  let hosts = [];
  try {
    hosts = await rpc('sshHosts', {});
  } catch (_) {
    hosts = [];
  }
  const sel = $('#target');
  sel.textContent = '';
  const addOpt = (value, label) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    sel.appendChild(o);
  };
  addOpt('local', '本地');
  for (const h of hosts) addOpt('ssh:' + h, h);

  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.getItem('lmd.prefs') || '{}');
  } catch (_) {
    prefs = {};
  }
  if (prefs.target) sel.value = prefs.target;
  if (prefs.root) $('#root').value = prefs.root;

  $('#open').onclick = openRoot;
  $('#browse').onclick = openPicker;
  $('#pick-up').onclick = () => {
    const parent = $('#pick-path').dataset.parent;
    if (parent) browseTo(parent);
  };
  $('#pick-home').onclick = () => {
    const home = $('#pick-path').dataset.home;
    if (home) browseTo(home);
  };
  $('#pick-cancel').onclick = () => {
    $('#picker').hidden = true;
  };
  $('#pick-ok').onclick = () => {
    $('#picker').hidden = true;
    $('#root').value = pickPath;
    openRoot();
  };
  $('#picker').addEventListener('click', (ev) => {
    if (ev.target.id === 'picker') $('#picker').hidden = true;
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !$('#picker').hidden) $('#picker').hidden = true;
  });
  $('#newfile').onclick = () => {
    if (!state.root) {
      setStatus('先填写根目录并点「打开」');
      $('#root').focus();
      return;
    }
    const row = $('#newrow');
    row.hidden = !row.hidden;
    if (!row.hidden) {
      $('#newname').value = '';
      $('#newname').focus();
    }
  };
  $('#newname').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      createFile($('#newname').value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      $('#newrow').hidden = true;
    }
  });
  $('#newname').addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement !== $('#newname')) $('#newrow').hidden = true;
    }, 120);
  });
  $('#root').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') openRoot();
  });
  $('#target').onchange = () => {
    state.target = $('#target').value;
    persistPrefs();
  };
  $('#refresh').onclick = () => {
    if (state.path) reloadFromRemote(true);
    else if (state.root) loadTree();
  };
  $('#mode').onclick = toggleSource;

  const cheat = $('#cheat');
  const cheatToggle = $('#cheat-toggle');
  const setCheat = (on) => {
    cheat.hidden = !on;
    cheatToggle.classList.toggle('active', on);
    try {
      localStorage.setItem('lmd.cheat', on ? '1' : '');
    } catch (_) {
      /* ignore */
    }
  };
  cheatToggle.onclick = () => setCheat(cheat.hidden);
  $('#cheat-close').onclick = () => setCheat(false);
  try {
    if (localStorage.getItem('lmd.cheat')) setCheat(true);
  } catch (_) {
    /* ignore */
  }

  $('#blocks').addEventListener('dblclick', (ev) => {
    if (ev.target === $('#blocks')) appendBlock();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.path) {
      state.pollMs = 1000;
      state.stable = 0;
    }
  });

  setStatus(mode === 'native' ? 'Native Messaging' : 'HTTP 127.0.0.1');

  if (prefs.root && prefs.target) {
    await openRoot();
    if (prefs.path) await openFile(prefs.path);
  }
  if (state.root) startPolling();
}

boot();
