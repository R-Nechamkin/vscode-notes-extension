import { state, world, prevLine, vsc } from './state.js';
import { scr2can, portPos } from './utils.js';
import { render } from './render.js';
import { emit } from './emit.js';

export function startDrag(id, e) {
  const cp = scr2can(e.clientX, e.clientY);
  const n = state.doc.nodes.find(x => x.id === id);
  if (!n) return;
  state.mode = 'dragging';
  state.dragS = { id, sx: cp.x, sy: cp.y, ox: n.x, oy: n.y };
  world.querySelector('[data-id="' + id + '"]')?.classList.add('dragging');
}

export function startResize(id, e) {
  const n = state.doc.nodes.find(x => x.id === id);
  if (!n) return;
  state.mode = 'resizing';
  state.resS = { id, sx: e.clientX, sy: e.clientY, ow: n.width, oh: n.height };
}

export function startConnect(id, side, e) {
  const n = state.doc.nodes.find(x => x.id === id);
  if (!n) return;
  const fp = portPos(n, side);
  state.mode = 'connecting';
  state.conS = { id, side, x: fp.x, y: fp.y };
  prevLine.setAttribute('x1', fp.x); prevLine.setAttribute('y1', fp.y);
  prevLine.setAttribute('x2', fp.x); prevLine.setAttribute('y2', fp.y);
}

export function startEdit(id) {
  state.editId = id;
  const el = world.querySelector('[data-id="' + id + '"]');
  const body = el?.querySelector('.node-body');
  if (!body) return;
  const n = state.doc.nodes.find(x => x.id === id);
  // For file nodes, swap rendered HTML back to raw markdown for editing
  if (n && n.type === 'file' && state.fileContents[n.file] != null) {
    const savedScroll = body.scrollTop;
    body.textContent = state.fileContents[n.file];
    requestAnimationFrame(() => { body.scrollTop = savedScroll; });
  }
  // For rendered text nodes (markdown or code), swap rendered HTML back to raw text for editing
  if (n && n.type === 'text' && n.language !== 'text') {
    const savedScroll = body.scrollTop;
    body.textContent = n.text || '';
    requestAnimationFrame(() => { body.scrollTop = savedScroll; });
  }
  body.contentEditable = 'true';
  body.focus();
  const r = document.createRange(); r.selectNodeContents(body); r.collapse(false);
  const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  const editBtnEl = el.querySelector('.node-edit');
  if (editBtnEl && editBtnEl.style.display !== 'none') {
    editBtnEl.innerHTML = '&#128190;';
    editBtnEl.title = 'Save';
  }
}

export function stopEdit(id) {
  if (state.editId !== id) return;
  const el = world.querySelector('[data-id="' + id + '"]');
  const body = el?.querySelector('.node-body');
  if (!body) return;
  const txt = body.innerText || '';
  const n = state.doc.nodes.find(x => x.id === id);
  if (n && n.type === 'text') {
    if (n.text !== txt) {
      n.text = txt;
      if (n.language !== 'text') delete state.renderedTextContents[n.id];
      emit();
    }
  }
  if (n && n.type === 'file' && state.fileContents[n.file] !== txt) {
    state.fileContents[n.file] = txt;
    vsc.postMessage({ type: 'updateFileContent', file: n.file, content: txt });
  }
  body.contentEditable = 'false';
  state.editId = null;
  const editBtnEl = el.querySelector('.node-edit');
  if (editBtnEl && editBtnEl.style.display !== 'none') {
    editBtnEl.innerHTML = '&#9998;';
    editBtnEl.title = 'Edit';
  }
  const savedScroll = body.scrollTop;
  render();
  requestAnimationFrame(() => { body.scrollTop = savedScroll; });
}
