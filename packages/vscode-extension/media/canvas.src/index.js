import { state, vsc, container, world, prevLine } from './state.js';
import { scr2can, applyT, clamp } from './utils.js';
import { render, renderEdges } from './render.js';
import { deselAll } from './selection.js';
import { addNoteNode, addEdge, delSelected } from './crud.js';
import { showNodeMenu, showBgMenu, showAddTextMenu } from './menu.js';
import { emit } from './emit.js';

// ---- events ----
container.addEventListener('mousedown', e => {
  if (e.target === container || e.target === world || e.target.id === 'edges-svg') {
    deselAll();
    state.mode = 'panning';
    state.panS = { sx: e.clientX, sy: e.clientY, tx: state.T.x, ty: state.T.y };
  }
});

document.addEventListener('mousemove', e => {
  if (state.mode === 'panning' && state.panS) {
    state.T.x = state.panS.tx + (e.clientX - state.panS.sx);
    state.T.y = state.panS.ty + (e.clientY - state.panS.sy);
    applyT();
  } else if (state.mode === 'dragging' && state.dragS) {
    const cp = scr2can(e.clientX, e.clientY);
    const n = state.doc.nodes.find(x => x.id === state.dragS.id);
    if (n) {
      n.x = Math.round(state.dragS.ox + (cp.x - state.dragS.sx));
      n.y = Math.round(state.dragS.oy + (cp.y - state.dragS.sy));
      const el = world.querySelector('[data-id="' + state.dragS.id + '"]');
      if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
      renderEdges();
    }
  } else if (state.mode === 'resizing' && state.resS) {
    const dx = (e.clientX - state.resS.sx) / state.T.s, dy = (e.clientY - state.resS.sy) / state.T.s;
    const n = state.doc.nodes.find(x => x.id === state.resS.id);
    if (n) {
      n.width = Math.max(100, Math.round(state.resS.ow + dx));
      n.height = Math.max(60, Math.round(state.resS.oh + dy));
      const el = world.querySelector('[data-id="' + state.resS.id + '"]');
      if (el) { el.style.width = n.width + 'px'; el.style.height = n.height + 'px'; }
      renderEdges();
    }
  } else if (state.mode === 'connecting' && state.conS) {
    const cp = scr2can(e.clientX, e.clientY);
    prevLine.setAttribute('x2', cp.x); prevLine.setAttribute('y2', cp.y);
  }
});

document.addEventListener('mouseup', e => {
  if (state.mode === 'dragging') {
    world.querySelector('[data-id="' + state.dragS?.id + '"]')?.classList.remove('dragging');
    emit();
  } else if (state.mode === 'resizing') {
    emit();
  } else if (state.mode === 'connecting' && state.conS) {
    const tgt = document.elementFromPoint(e.clientX, e.clientY);
    const port = tgt?.closest?.('.port');
    if (port && port.dataset.nid !== state.conS.id) {
      addEdge(state.conS.id, state.conS.side, port.dataset.nid, port.dataset.side);
    }
    prevLine.setAttribute('x1', 0); prevLine.setAttribute('y1', 0);
    prevLine.setAttribute('x2', 0); prevLine.setAttribute('y2', 0);
  }
  state.mode = 'idle'; state.panS = state.dragS = state.resS = state.conS = null;
});

container.addEventListener('wheel', e => {
  const bodyEl = e.target.closest?.('.node-body');
  if (bodyEl && (bodyEl.scrollHeight > bodyEl.clientHeight || bodyEl.scrollWidth > bodyEl.clientWidth)) return;
  e.preventDefault();
  const r = container.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top;
  const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
  const ns = clamp(state.T.s * factor, 0.08, 5);
  state.T.x = mx - (mx - state.T.x) * (ns / state.T.s);
  state.T.y = my - (my - state.T.y) * (ns / state.T.s);
  state.T.s = ns;
  applyT();
}, { passive: false });

container.addEventListener('dblclick', e => {
  if (e.target === container || e.target === world || (e.target.id && ['container', 'world', 'edges-svg'].includes(e.target.id))) {
    const cp = scr2can(e.clientX, e.clientY);
    showAddTextMenu(e.clientX, e.clientY, cp.x + 150, cp.y + 60);
  }
});

document.addEventListener('keydown', e => {
  if (state.editId) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && state.sel.size > 0) { delSelected(); }
  if (e.key === 'Escape') deselAll();
});

container.addEventListener('contextmenu', e => {
  e.preventDefault();
  const nodeEl = e.target.closest?.('.node');
  if (nodeEl) showNodeMenu(e.clientX, e.clientY, nodeEl.dataset.id);
  else showBgMenu(e.clientX, e.clientY, e.clientX, e.clientY);
});

// ---- toolbar ----
document.getElementById('btn-text').addEventListener('click', () => {
  const r = container.getBoundingClientRect();
  const cp = scr2can(r.left + r.width / 2, r.top + r.height / 2);
  showAddTextMenu(r.left + r.width / 2, r.top + r.height / 2, cp.x + 150, cp.y + 60);
});
document.getElementById('btn-note').addEventListener('click', () => {
  const r = container.getBoundingClientRect();
  const cp = scr2can(r.left + r.width / 2, r.top + r.height / 2);
  vsc.postMessage({ type: 'pickNote', x: cp.x + 150, y: cp.y + 60 });
});
document.getElementById('btn-file').addEventListener('click', () => {
  const r = container.getBoundingClientRect();
  const cp = scr2can(r.left + r.width / 2, r.top + r.height / 2);
  vsc.postMessage({ type: 'pickFile', x: cp.x + 150, y: cp.y + 60 });
});
document.getElementById('btn-reset').addEventListener('click', () => {
  state.T = { x: 0, y: 0, s: 1 }; applyT();
});

// ---- messages from extension ----
window.addEventListener('message', ev => {
  const msg = ev.data;
  if (msg.type === 'init') {
    try { state.doc = JSON.parse(msg.content) || { nodes: [], edges: [] }; } catch { state.doc = { nodes: [], edges: [] }; }
    if (!state.doc.nodes) state.doc.nodes = [];
    if (!state.doc.edges) state.doc.edges = [];
    state.fileContents = msg.fileContents || {};
    state.renderedContents = msg.renderedContents || {};
    state.renderedCodeContents = msg.renderedCodeContents || {};
    state.renderedTextContents = msg.renderedTextContents || {};
    render(); applyT();
  } else if (msg.type === 'fileContentRendered') {
    state.renderedContents[msg.file] = msg.rendered;
    render();
  } else if (msg.type === 'noteSelected') {
    addNoteNode(msg.x || 0, msg.y || 0, msg.file);
  }
});

// ---- ready ----
applyT();
vsc.postMessage({ type: 'ready' });
