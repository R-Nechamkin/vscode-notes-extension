import { state, vsc } from './state.js';
import { scr2can } from './utils.js';
import { render } from './render.js';
import { emit } from './emit.js';
import { startEdit } from './interactions.js';
import { deleteNode, addText } from './crud.js';

export function showNodeMenu(sx, sy, id) {
  closeMenu();
  const m = mkMenu(sx, sy);
  const n = state.doc.nodes.find(x => x.id === id);
  if (n?.type === 'text') addMI(m, 'Edit Text', () => startEdit(id));
  addMI(m, 'Set Color\u2026', () => showColorMenu(sx, sy, id));
  addSep(m);
  addMI(m, 'Delete', () => deleteNode(id));
  document.body.appendChild(m);
  document.addEventListener('mousedown', closeMenu, { once: true });
}

export function showBgMenu(sx, sy, ex, ey) {
  closeMenu();
  const cp = scr2can(ex, ey);
  const m = mkMenu(sx, sy);
  addMI(m, 'Add Text Card', () => showAddTextMenu(sx, sy, cp.x + 150, cp.y + 60));
  addMI(m, 'Add Note Link…', () => vsc.postMessage({ type: 'pickNote', x: cp.x + 150, y: cp.y + 60 }));
  document.body.appendChild(m);
  document.addEventListener('mousedown', closeMenu, { once: true });
}

export function showAddTextMenu(sx, sy, cx, cy) {
  closeMenu();
  const m = mkMenu(sx, sy);
  addMI(m, 'Plain Text', () => addText(cx, cy, 'text'));
  addMI(m, 'Markdown', () => addText(cx, cy, 'markdown'));
  document.body.appendChild(m);
  document.addEventListener('mousedown', closeMenu, { once: true });
}

export function showLangMenu(id, sx, sy) {
  closeMenu();
  const m = mkMenu(sx, sy);
  const langs = [['Plain Text', 'text'], ['Markdown', 'markdown']];
  for (const [label, lang] of langs) {
    addMI(m, label, () => {
      const n = state.doc.nodes.find(x => x.id === id);
      if (!n) return;
      n.language = lang;
      delete state.renderedTextContents[id];
      render(); emit();
    });
  }
  document.body.appendChild(m);
  document.addEventListener('mousedown', closeMenu, { once: true });
}

export function showColorMenu(sx, sy, id) {
  closeMenu();
  const m = mkMenu(sx, sy);
  const cols = [['Default', null], ['Red', '1'], ['Orange', '2'], ['Yellow', '3'], ['Green', '4'], ['Cyan', '5'], ['Purple', '6']];
  for (const [label, val] of cols) {
    addMI(m, label, () => {
      const n = state.doc.nodes.find(x => x.id === id);
      if (!n) return;
      if (val) n.color = val; else delete n.color;
      render(); emit();
    });
  }
  document.body.appendChild(m);
  document.addEventListener('mousedown', closeMenu, { once: true });
}

function mkMenu(sx, sy) {
  const m = document.createElement('div'); m.className = 'menu';
  m.style.left = sx + 'px'; m.style.top = sy + 'px';
  return m;
}

function addMI(m, label, fn) {
  const i = document.createElement('div'); i.className = 'menu-item'; i.textContent = label;
  i.addEventListener('mousedown', e => e.stopPropagation());
  i.addEventListener('click', () => { closeMenu(); fn(); });
  m.appendChild(i);
}

function addSep(m) { const s = document.createElement('div'); s.className = 'menu-sep'; m.appendChild(s); }

export function closeMenu() { document.querySelector('.menu')?.remove(); }
