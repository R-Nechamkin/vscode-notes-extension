import { state, container, world, zoomEl } from './state.js';

export function uid() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function resolveColor(c) {
  return ({ '1': '#e03e3e', '2': '#d9730d', '3': '#dfab01', '4': '#0f7b6c', '5': '#0b6e99', '6': '#6940a5' })[c] || c;
}

export function svgEl(tag) { return document.createElementNS('http://www.w3.org/2000/svg', tag); }

export function scr2can(sx, sy) {
  const r = container.getBoundingClientRect();
  return { x: (sx - r.left - state.T.x) / state.T.s, y: (sy - r.top - state.T.y) / state.T.s };
}

export function applyT() {
  world.style.transform = 'translate(' + state.T.x + 'px,' + state.T.y + 'px) scale(' + state.T.s + ')';
  zoomEl.textContent = Math.round(state.T.s * 100) + '%';
}

export function portPos(n, side) {
  switch (side) {
    case 'top': return { x: n.x + n.width / 2, y: n.y };
    case 'bottom': return { x: n.x + n.width / 2, y: n.y + n.height };
    case 'left': return { x: n.x, y: n.y + n.height / 2 };
    case 'right': return { x: n.x + n.width, y: n.y + n.height / 2 };
    default: return { x: n.x + n.width / 2, y: n.y + n.height / 2 };
  }
}

export function autoSide(a, b) {
  const ax = a.x + a.width / 2, ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2, by = b.y + b.height / 2;
  const dx = bx - ax, dy = by - ay;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'bottom' : 'top');
}

export function bezier(fp, tp, fs, ts) {
  const cp = Math.max(60, Math.hypot(tp.x - fp.x, tp.y - fp.y) * 0.35);
  const [dx1, dy1] = cpDelta(fs, cp);
  const [dx2, dy2] = cpDelta(ts, cp);
  return `M${fp.x},${fp.y} C${fp.x + dx1},${fp.y + dy1} ${tp.x + dx2},${tp.y + dy2} ${tp.x},${tp.y}`;
}

export function cpDelta(side, cp) {
  switch (side) {
    case 'right': return [cp, 0];
    case 'left': return [-cp, 0];
    case 'bottom': return [0, cp];
    case 'top': return [0, -cp];
    default: return [cp, 0];
  }
}
