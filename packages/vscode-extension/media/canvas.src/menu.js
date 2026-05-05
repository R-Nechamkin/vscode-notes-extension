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
  showSearchableLangMenu(sx, sy, lang => addText(cx, cy, lang));
}

export function showLangMenu(id, sx, sy) {
  const setLang = lang => { const n = state.doc.nodes.find(x => x.id === id); if (!n) return; n.language = lang; delete state.renderedTextContents[id]; render(); emit(); };
  showSearchableLangMenu(sx, sy, setLang);
}

function showSearchableLangMenu(sx, sy, onSelect) {
  closeMenu();
  const m = mkMenu(sx, sy);
  const onPick = lang => { closeMenu(); onSelect(lang); };

  // Search input
  const search = document.createElement('input');
  search.type = 'text';
  search.placeholder = 'Search language…';
  search.className = 'menu-search';
  search.addEventListener('mousedown', e => e.stopPropagation());
  search.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); } e.stopPropagation(); });
  m.appendChild(search);

  // Scrollable items container
  const list = document.createElement('div');
  list.className = 'menu-items';
  m.appendChild(list);

  const allLangs = [
    ['Plain Text', 'text'],
    ['Markdown', 'markdown'],
    null, // separator
    ['TypeScript', 'typescript'],
    ['TSX', 'tsx'],
    ['JavaScript', 'javascript'],
    ['JSX', 'jsx'],
    ['Python', 'python'],
    ['Rust', 'rust'],
    ['Go', 'go'],
    ['Java', 'java'],
    ['C#', 'csharp'],
    ['C++', 'cpp'],
    ['C', 'c'],
    ['CSS', 'css'],
    ['SCSS', 'scss'],
    ['Less', 'less'],
    ['HTML', 'html'],
    ['XML', 'xml'],
    ['JSON', 'json'],
    ['JSONC', 'jsonc'],
    ['YAML', 'yaml'],
    ['TOML', 'toml'],
    ['Bash', 'bash'],
    ['SQL', 'sql'],
    ['Ruby', 'ruby'],
    ['PHP', 'php'],
    ['Swift', 'swift'],
    ['Kotlin', 'kotlin'],
    ['Vue', 'vue'],
    ['Svelte', 'svelte'],
  ];

  const sepEl = document.createElement('div');
  sepEl.className = 'menu-sep';

  const items = [];
  for (const entry of allLangs) {
    if (entry === null) { list.appendChild(sepEl); continue; }
    const [label, lang] = entry;
    const el = addMITo(list, label, () => onPick(lang));
    items.push({ el, label: label.toLowerCase(), lang: lang.toLowerCase() });
  }

  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    let anyVisible = false;
    for (const item of items) {
      const match = !q || item.label.includes(q) || item.lang.includes(q);
      item.el.style.display = match ? '' : 'none';
      if (match) anyVisible = true;
    }
    sepEl.style.display = anyVisible && !q ? '' : 'none';
  });

  document.body.appendChild(m);
  document.addEventListener('mousedown', closeMenu, { once: true });
  requestAnimationFrame(() => search.focus());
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
  return addMITo(m, label, () => { closeMenu(); fn(); });
}

function addMITo(container, label, fn) {
  const i = document.createElement('div'); i.className = 'menu-item'; i.textContent = label;
  i.addEventListener('mousedown', e => e.stopPropagation());
  i.addEventListener('click', () => { fn(); });
  container.appendChild(i);
  return i;
}

function addSep(m) { const s = document.createElement('div'); s.className = 'menu-sep'; m.appendChild(s); }

export function closeMenu() { document.querySelector('.menu')?.remove(); }
