import { vsc, state } from './state.js';

let emitT = null;

export function emit() {
  clearTimeout(emitT);
  emitT = setTimeout(() => {
    vsc.postMessage({ type: 'update', content: JSON.stringify(state.doc, null, 2) });
  }, 150);
}
