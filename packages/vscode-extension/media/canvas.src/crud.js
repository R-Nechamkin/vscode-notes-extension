import { state } from './state.js';
import { uid } from './utils.js';
import { render } from './render.js';
import { emit } from './emit.js';
import { selectNode } from './selection.js';
import { startEdit } from './interactions.js';

export function addText(x, y, lang = 'text') {
  const n = { id: uid(), type: 'text', x: Math.round(x - 150), y: Math.round(y - 60), width: 300, height: 120, text: '', language: lang };
  state.doc.nodes.push(n); render(); emit();
  setTimeout(() => startEdit(n.id), 30);
  selectNode(n.id, true);
}

export function addNoteNode(x, y, file) {
  const n = { id: uid(), type: 'file', x: Math.round(x - 150), y: Math.round(y - 60), width: 300, height: 100, file };
  state.doc.nodes.push(n); render(); emit();
  selectNode(n.id, true);
}

export function deleteNode(id) {
  state.doc.nodes = state.doc.nodes.filter(n => n.id !== id);
  state.doc.edges = (state.doc.edges || []).filter(e => e.fromNode !== id && e.toNode !== id);
  state.sel.delete(id); render(); emit();
}

export function deleteEdge(id) {
  state.doc.edges = (state.doc.edges || []).filter(e => e.id !== id);
  render(); emit();
}

export function delSelected() { for (const id of state.sel) deleteNode(id); }

export function addEdge(fromNode, fromSide, toNode, toSide) {
  state.doc.edges = state.doc.edges || [];
  const id = 'e' + Date.now().toString(36);
  state.doc.edges.push({ id, fromNode, fromSide, toNode, toSide });
  render(); emit();
}
