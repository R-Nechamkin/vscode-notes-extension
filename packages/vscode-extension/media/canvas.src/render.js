import { state, world, edgeSvg, emptyEl, vsc } from './state.js';
import { esc, resolveColor, svgEl, portPos, autoSide, bezier } from './utils.js';
import { selectNode } from './selection.js';
import { startDrag, startResize, startConnect, startEdit, stopEdit } from './interactions.js';
import { deleteNode, deleteEdge } from './crud.js';
import { showLangMenu } from './menu.js';

export function render() {
  renderNodes();
  renderEdges();
  emptyEl.style.display = (state.doc.nodes || []).length === 0 ? 'flex' : 'none';
}

export function renderNodes() {
  const existing = new Map();
  for (const el of world.querySelectorAll('.node')) existing.set(el.dataset.id, el);
  const ids = new Set((state.doc.nodes || []).map(n => n.id));
  for (const [id, el] of existing) if (!ids.has(id)) el.remove();
  for (const n of (state.doc.nodes || [])) {
    let el = existing.get(n.id);
    if (!el) { el = mkNode(n); world.appendChild(el); }
    updNode(el, n);
  }
}

export function mkNode(n) {
  const el = document.createElement('div');
  el.className = 'node';
  el.dataset.id = n.id;

  const hdr = document.createElement('div');
  hdr.className = 'node-header';

  const typeEl = document.createElement('span');
  typeEl.className = 'node-type';
  const langEl = document.createElement('span');
  langEl.className = 'node-lang';
  langEl.style.display = 'none';
  langEl.addEventListener('mousedown', e => e.stopPropagation());
  langEl.addEventListener('click', e => { e.stopPropagation(); showLangMenu(n.id, e.clientX, e.clientY); });
  const titleEl = document.createElement('span');
  titleEl.className = 'node-title';
  const editBtn = document.createElement('button');
  editBtn.className = 'node-edit';
  editBtn.innerHTML = '&#9998;';
  editBtn.title = 'Edit';
  editBtn.style.display = 'none';
  editBtn.addEventListener('click', e => { e.stopPropagation(); if (state.editId === n.id) stopEdit(n.id); else startEdit(n.id); });

  const convertBtn = document.createElement('button');
  convertBtn.className = 'node-convert';
  convertBtn.innerHTML = '&#128196;';
  convertBtn.title = 'Convert to note';
  convertBtn.style.display = 'none';
  convertBtn.addEventListener('mousedown', e => e.stopPropagation());
  convertBtn.addEventListener('click', e => {
    e.stopPropagation();
    const node = state.doc.nodes.find(x => x.id === n.id);
    vsc.postMessage({ type: 'convertTextToNote', id: n.id, text: node?.text || '' });
  });

  const del = document.createElement('button');
  del.className = 'node-del';
  del.innerHTML = '&times;';
  del.title = 'Delete';
  del.addEventListener('click', e => { e.stopPropagation(); deleteNode(n.id); });

  hdr.append(typeEl, convertBtn, langEl, titleEl, editBtn, del);

  const body = document.createElement('div');
  body.className = 'node-body';

  el.append(hdr, body);

  // ports
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const p = document.createElement('div');
    p.className = 'port';
    p.dataset.side = side;
    p.dataset.nid = n.id;
    switch (side) {
      case 'top': p.style.cssText = 'top:0;left:50%'; break;
      case 'bottom': p.style.cssText = 'top:100%;left:50%'; break;
      case 'left': p.style.cssText = 'top:50%;left:0'; break;
      case 'right': p.style.cssText = 'top:50%;left:100%'; break;
    }
    p.addEventListener('mousedown', e => { e.stopPropagation(); e.preventDefault(); startConnect(n.id, side, e); });
    el.appendChild(p);
  }

  // resize handle
  const rs = document.createElement('div');
  rs.className = 'resize';
  rs.addEventListener('mousedown', e => { e.stopPropagation(); e.preventDefault(); startResize(n.id, e); });
  el.appendChild(rs);

  titleEl.addEventListener('click', e => {
    const node = state.doc.nodes.find(x => x.id === n.id);
    if (node && node.type === 'file') { e.stopPropagation(); vsc.postMessage({ type: 'openNote', file: node.file }); }
  });

  hdr.addEventListener('mousedown', e => {
    if (e.target === del || e.target === editBtn) return;
    e.preventDefault(); e.stopPropagation();
    selectNode(n.id, !e.shiftKey);
    startDrag(n.id, e);
  });

  el.addEventListener('mousedown', e => {
    if (e.target === del || e.target === editBtn) return;
    // only handle if clicking on el itself (not header, body, etc. — those bubble up)
    e.stopPropagation();
    if (state.mode !== 'idle') return;
    selectNode(n.id, !e.shiftKey);
    startDrag(n.id, e);
  });

  body.addEventListener('dblclick', e => {
    if (n.type === 'text' || n.type === 'file') { e.stopPropagation(); startEdit(n.id); }
  });
  body.addEventListener('click', e => {
    if (state.editId === n.id) return;
    const link = e.target.closest?.('.note-link[data-href]');
    if (link) { e.preventDefault(); e.stopPropagation(); vsc.postMessage({ type: 'openLink', href: link.dataset.href, noteFile: n.type === 'file' ? n.file : null }); }
  });
  body.addEventListener('keydown', e => {
    if (state.editId !== n.id) return;
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      document.execCommand('insertText', false, e.key === 'Tab' ? '\t' : '\n');
    }
    if (e.key === 'Escape') { e.stopPropagation(); stopEdit(n.id); }
  });
  body.addEventListener('blur', () => stopEdit(n.id));

  return el;
}

export function updNode(el, n) {
  el.style.cssText = [
    'left:' + n.x + 'px',
    'top:' + n.y + 'px',
    'width:' + n.width + 'px',
    'height:' + n.height + 'px',
    n.color ? 'border-color:' + resolveColor(n.color) : '',
  ].filter(Boolean).join(';');

  el.classList.toggle('selected', state.sel.has(n.id));
  el.classList.remove('node-file', 'node-group', 'node-link');

  const typeEl = el.querySelector('.node-type');
  const titleEl = el.querySelector('.node-title');
  const body = el.querySelector('.node-body');

  const langEl = el.querySelector('.node-lang');

  if (n.type === 'text') {
    typeEl.textContent = '\u00b6';
    titleEl.textContent = n.text ? n.text.split('\n')[0].slice(0, 40) : 'Text';
    titleEl.style.cursor = ''; titleEl.title = '';
    const convertBtnEl = el.querySelector('.node-convert');
    if (convertBtnEl) convertBtnEl.style.display = '';
    const editBtnEl = el.querySelector('.node-edit');
    if (editBtnEl) {
      editBtnEl.style.display = '';
      if (state.editId === n.id) {
        editBtnEl.innerHTML = '&#128190;';
        editBtnEl.title = 'Save';
      } else {
        editBtnEl.innerHTML = '&#9998;';
        editBtnEl.title = 'Edit';
      }
    }
    if (langEl) {
      langEl.style.display = '';
      langEl.textContent = n.language === 'markdown' ? 'md' : n.language === 'text' ? 'txt' : n.language;
    }
    if (state.editId !== n.id) {
      body.contentEditable = 'false';
      if (n.language === 'markdown' && state.renderedTextContents[n.id] != null) {
        body.innerHTML = '<div class="md-preview">' + state.renderedTextContents[n.id] + '</div>';
      } else if (n.language !== 'text' && n.language !== 'markdown' && state.renderedTextContents[n.id] != null) {
        body.innerHTML = '<div class="code-preview">' + state.renderedTextContents[n.id] + '</div>';
      } else {
        body.textContent = n.text || '';
      }
    }
  } else if (n.type === 'file') {
    if (langEl) langEl.style.display = 'none';
    el.classList.add('node-file');
    typeEl.textContent = '\ud83d\udcc4';
    const fname = (n.file || '').split('/').pop() || 'Note';
    titleEl.textContent = fname + (n.subpath || '');
    titleEl.style.cursor = 'pointer';
    titleEl.title = 'Open ' + fname;
    const editBtnEl = el.querySelector('.node-edit');
    if (editBtnEl) {
      editBtnEl.style.display = '';
      if (state.editId === n.id) {
        editBtnEl.innerHTML = '&#128190;';
        editBtnEl.title = 'Save';
      } else {
        editBtnEl.innerHTML = '&#9998;';
        editBtnEl.title = 'Edit';
      }
    }
    if (state.editId !== n.id) {
      body.contentEditable = 'false';
      const rendered = state.renderedContents[n.file];
      const renderedCode = state.renderedCodeContents[n.file];
      const raw = state.fileContents[n.file];
      if (rendered != null) {
        body.innerHTML = '<div class="md-preview">' + rendered + '</div>';
      } else if (renderedCode != null) {
        body.innerHTML = '<div class="code-preview">' + renderedCode + '</div>';
      } else if (raw != null) {
        body.textContent = raw;
      } else {
        body.innerHTML = '<em>' + esc(n.file || '') + (n.subpath ? '<br>' + esc(n.subpath) : '') + '</em>';
      }
    }
  } else if (n.type === 'link') {
    if (langEl) langEl.style.display = 'none';
    el.classList.add('node-link');
    typeEl.textContent = '\ud83d\udd17';
    titleEl.textContent = n.url || 'Link';
    body.contentEditable = 'false';
    body.innerHTML = '<em>' + esc(n.url || '') + '</em>';
  } else if (n.type === 'group') {
    if (langEl) langEl.style.display = 'none';
    el.classList.add('node-group');
    typeEl.textContent = '\u2b1c';
    titleEl.textContent = n.label || 'Group';
  }
}

export function renderEdges() {
  for (const el of edgeSvg.querySelectorAll('.eg')) el.remove();
  const nm = new Map((state.doc.nodes || []).map(n => [n.id, n]));
  for (const e of (state.doc.edges || [])) {
    const fn = nm.get(e.fromNode), tn = nm.get(e.toNode);
    if (!fn || !tn) continue;
    const fs = e.fromSide || autoSide(fn, tn);
    const ts = e.toSide || autoSide(tn, fn);
    const fp = portPos(fn, fs), tp = portPos(tn, ts);
    const d = bezier(fp, tp, fs, ts);
    const g = svgEl('g'); g.classList.add('eg'); g.dataset.eid = e.id;
    const hit = svgEl('path'); hit.setAttribute('d', d); hit.className = 'edge-hit';
    hit.title = 'Click to delete';
    hit.addEventListener('click', () => { deleteEdge(e.id); });
    const line = svgEl('path'); line.setAttribute('d', d); line.className = 'edge-line';
    if (e.color) line.style.stroke = resolveColor(e.color);
    const toEnd = e.toEnd !== undefined ? e.toEnd : 'arrow';
    const frEnd = e.fromEnd || 'none';
    if (toEnd === 'arrow') line.setAttribute('marker-end', 'url(#arr)');
    if (frEnd === 'arrow') line.setAttribute('marker-start', 'url(#arr)');
    g.append(hit, line);
    if (e.label) {
      const mx = (fp.x + tp.x) / 2, my = (fp.y + tp.y) / 2;
      const bg = svgEl('rect');
      bg.setAttribute('x', mx - 30); bg.setAttribute('y', my - 9);
      bg.setAttribute('width', '60'); bg.setAttribute('height', '18');
      bg.setAttribute('rx', '3'); bg.className = 'edge-label-bg';
      const txt = svgEl('text'); txt.className = 'edge-label';
      txt.setAttribute('x', mx); txt.setAttribute('y', my);
      txt.textContent = e.label;
      g.append(bg, txt);
    }
    edgeSvg.appendChild(g);
  }
}
