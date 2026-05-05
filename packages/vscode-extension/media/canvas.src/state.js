export const vsc = acquireVsCodeApi();

export const state = {
  doc: { nodes: [], edges: [] },
  fileContents: {},
  renderedContents: {},
  renderedCodeContents: {},
  renderedTextContents: {},
  T: { x: 0, y: 0, s: 1 },
  sel: new Set(),
  mode: 'idle', // idle panning dragging resizing connecting
  panS: null,
  dragS: null,
  resS: null,
  conS: null,
  editId: null,
};

export const container = document.getElementById('container');
export const world = document.getElementById('world');
export const edgeSvg = document.getElementById('edges-svg');
export const prevLine = document.getElementById('prev-line');
export const emptyEl = document.getElementById('empty');
export const zoomEl = document.getElementById('zoom');
