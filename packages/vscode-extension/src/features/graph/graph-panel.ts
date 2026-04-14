import * as vscode from 'vscode';
import { Workspace } from '../../core/model/workspace';

export function activateGraphPanel(
  context: vscode.ExtensionContext,
  workspace: Workspace
): void {
  let panel: vscode.WebviewPanel | undefined;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const refresh = () => {
    if (!panel) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (panel) panel.webview.html = buildGraphHtml(workspace);
    }, 300);
  };

  const unsubscribe = workspace.subscribe(refresh);
  context.subscriptions.push({ dispose: unsubscribe });

  context.subscriptions.push(
    vscode.commands.registerCommand('notes.showGraph', () => {
      if (panel) {
        panel.reveal();
        refresh();
        return;
      }

      panel = vscode.window.createWebviewPanel(
        'notes.graph',
        'Notes Graph',
        vscode.ViewColumn.Beside,
        { enableScripts: true, retainContextWhenHidden: true }
      );

      panel.webview.html = buildGraphHtml(workspace);

      panel.onDidDispose(
        () => {
          panel = undefined;
        },
        null,
        context.subscriptions
      );
    })
  );
}

function buildGraphHtml(workspace: Workspace): string {
  const resources = workspace.list();

  const nodes = resources.map(r => ({
    id: r.uri.path,
    label: r.title,
  }));

  const edgeSet = new Set<string>();
  const edges: { source: string; target: string }[] = [];

  for (const r of resources) {
    for (const link of r.links) {
      const target = workspace.find(link.target);
      if (!target) continue;
      const key = `${r.uri.path}→${target.uri.path}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push({ source: r.uri.path, target: target.uri.path });
      }
    }
  }

  const data = JSON.stringify({ nodes, edges });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline';">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--vscode-editor-background); overflow: hidden; font-family: var(--vscode-font-family); }
svg { width: 100vw; height: 100vh; display: block; cursor: grab; }
svg.dragging { cursor: grabbing; }
.link { stroke: var(--vscode-editorLink-activeForeground); stroke-opacity: 0.35; fill: none; stroke-width: 1.5; }
.node circle { fill: var(--vscode-button-background); stroke: var(--vscode-contrastBorder, transparent); stroke-width: 1; cursor: pointer; transition: r 0.1s; }
.node circle:hover { fill: var(--vscode-button-hoverBackground); r: 10; }
.node text { fill: var(--vscode-editor-foreground); font-size: 11px; pointer-events: none; dominant-baseline: middle; }
.node.no-links circle { fill: var(--vscode-disabledForeground); opacity: 0.6; }
#empty { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); color: var(--vscode-disabledForeground); }
</style>
</head>
<body>
${nodes.length === 0 ? '<p id="empty">No notes indexed yet.</p>' : ''}
<svg id="svg">
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="16" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="var(--vscode-editorLink-activeForeground)" opacity="0.5"/>
    </marker>
  </defs>
  <g id="root"></g>
</svg>
<script>
(function() {
const DATA = ${data};
const W = window.innerWidth;
const H = window.innerHeight;

if (DATA.nodes.length === 0) return;

const connectedIds = new Set();
DATA.edges.forEach(e => { connectedIds.add(e.source); connectedIds.add(e.target); });

// Initialize positions
const pos = Object.fromEntries(DATA.nodes.map((n, i) => {
  const angle = (2 * Math.PI * i) / DATA.nodes.length;
  const r = Math.min(W, H) * 0.35;
  return [n.id, { x: W/2 + r * Math.cos(angle), y: H/2 + r * Math.sin(angle), vx: 0, vy: 0 }];
}));

// Force simulation (run to convergence)
for (let iter = 0; iter < 300; iter++) {
  const forces = Object.fromEntries(DATA.nodes.map(n => [n.id, { x: 0, y: 0 }]));

  // Repulsion between all pairs
  for (let i = 0; i < DATA.nodes.length; i++) {
    for (let j = i + 1; j < DATA.nodes.length; j++) {
      const a = pos[DATA.nodes[i].id], b = pos[DATA.nodes[j].id];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy + 0.01;
      const d = Math.sqrt(d2);
      const f = 4000 / d2;
      forces[DATA.nodes[i].id].x -= f * dx / d;
      forces[DATA.nodes[i].id].y -= f * dy / d;
      forces[DATA.nodes[j].id].x += f * dx / d;
      forces[DATA.nodes[j].id].y += f * dy / d;
    }
  }

  // Spring attraction along edges
  DATA.edges.forEach(e => {
    const a = pos[e.source], b = pos[e.target];
    if (!a || !b) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const k = 0.04 * (d - 140);
    forces[e.source].x += k * dx / d;
    forces[e.source].y += k * dy / d;
    forces[e.target].x -= k * dx / d;
    forces[e.target].y -= k * dy / d;
  });

  // Center pull
  DATA.nodes.forEach(n => {
    forces[n.id].x += 0.008 * (W / 2 - pos[n.id].x);
    forces[n.id].y += 0.008 * (H / 2 - pos[n.id].y);
  });

  // Integrate with damping
  DATA.nodes.forEach(n => {
    const p = pos[n.id], f = forces[n.id];
    p.vx = (p.vx + f.x) * 0.82;
    p.vy = (p.vy + f.y) * 0.82;
    p.x = Math.max(30, Math.min(W - 30, p.x + p.vx));
    p.y = Math.max(20, Math.min(H - 20, p.y + p.vy));
  });
}

// Render
const NS = 'http://www.w3.org/2000/svg';
const root = document.getElementById('root');

DATA.edges.forEach(e => {
  const a = pos[e.source], b = pos[e.target];
  if (!a || !b) return;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', a.x); line.setAttribute('y1', a.y);
  line.setAttribute('x2', b.x); line.setAttribute('y2', b.y);
  line.setAttribute('class', 'link');
  line.setAttribute('marker-end', 'url(#arrow)');
  root.appendChild(line);
});

DATA.nodes.forEach(n => {
  const p = pos[n.id];
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'node' + (connectedIds.has(n.id) ? '' : ' no-links'));
  g.setAttribute('transform', \`translate(\${p.x.toFixed(1)},\${p.y.toFixed(1)})\`);
  g.setAttribute('data-id', n.id);

  const circle = document.createElementNS(NS, 'circle');
  circle.setAttribute('r', '8');
  g.appendChild(circle);

  const text = document.createElementNS(NS, 'text');
  text.setAttribute('dx', '12');
  text.textContent = n.label;
  g.appendChild(text);

  // Open note on click
  circle.addEventListener('click', () => {
    const vscode = acquireVsCodeApi ? acquireVsCodeApi() : null;
    // Use postMessage to signal open - handled via command URI approach
    const anchor = document.createElement('a');
    anchor.href = 'vscode://file' + n.id;
    // Simpler: send message to extension if API available
  });

  root.appendChild(g);
});

// Pan/zoom via SVG transform
const svg = document.getElementById('svg');
let viewX = 0, viewY = 0, scale = 1;
let dragging = false, lastX = 0, lastY = 0;

svg.addEventListener('mousedown', e => {
  if (e.target.tagName === 'circle') return;
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  svg.classList.add('dragging');
});
window.addEventListener('mousemove', e => {
  if (!dragging) return;
  viewX += e.clientX - lastX; viewY += e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  root.setAttribute('transform', \`translate(\${viewX},\${viewY}) scale(\${scale})\`);
});
window.addEventListener('mouseup', () => { dragging = false; svg.classList.remove('dragging'); });
svg.addEventListener('wheel', e => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  scale = Math.max(0.2, Math.min(5, scale * factor));
  root.setAttribute('transform', \`translate(\${viewX},\${viewY}) scale(\${scale})\`);
}, { passive: false });

})();
</script>
</body>
</html>`;
}
