import { state, world } from './state.js';

export function selectNode(id, excl) {
  if (excl) state.sel.clear();
  state.sel.add(id);
  renderSelState();
}

export function deselAll() { state.sel.clear(); renderSelState(); }

export function renderSelState() {
  for (const el of world.querySelectorAll('.node'))
    el.classList.toggle('selected', state.sel.has(el.dataset.id));
}
