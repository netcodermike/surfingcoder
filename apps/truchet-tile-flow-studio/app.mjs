import { mountNotebook } from './notebook.mjs';
const element = id => document.getElementById(id);
const ns = 'http://www.w3.org/2000/svg';

function svg(parent, tag, properties = {}, content) {
  const child = document.createElementNS(ns, tag);
  for (const [name, value] of Object.entries(properties)) child.setAttribute(name, value);
  if (content !== undefined) child.textContent = content;
  parent.append(child);
  return child;
}

function stats(entries) {
  element('stats').replaceChildren(...entries.map(([name, value]) => {
    const section = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = name;
    description.textContent = value;
    section.append(term, description);
    return section;
  }));
}

function connect(handler, ids) {
  for (const id of ids) element(id).addEventListener('input', handler);
}

function ready() {
  document.documentElement.dataset.ready = 'true';
}

const connections = [[[0, 1], [2, 3]], [[1, 2], [3, 0]]];

export function tracePaths(size, orientations) {
  if (!Number.isInteger(size) || size < 1 || size > 64 || orientations?.length !== size * size ||
      Array.from(orientations).some(turn => turn !== 0 && turn !== 1)) {
    throw new RangeError('Supply one of two tile orientations per square.');
  }

  const arcCount = orientations.length * 2;
  const parent = Array.from({ length: arcCount }, (_, index) => index);
  function find(id) {
    while (parent[id] !== id) {
      parent[id] = parent[parent[id]];
      id = parent[id];
    }
    return id;
  }
  function join(first, second) {
    const a = find(first);
    const b = find(second);
    parent[Math.max(a, b)] = Math.min(a, b);
  }
  const port = (tile, side) => tile * 2 + (connections[orientations[tile]][0].includes(side) ? 0 : 1);
  const outside = [];
  for (let tile = 0; tile < orientations.length; tile++) {
    const row = Math.floor(tile / size);
    const column = tile % size;
    if (column + 1 < size) join(port(tile, 1), port(tile + 1, 3));
    else outside.push(port(tile, 1));
    if (row + 1 < size) join(port(tile, 2), port(tile + size, 0));
    else outside.push(port(tile, 2));
    if (row === 0) outside.push(port(tile, 0));
    if (column === 0) outside.push(port(tile, 3));
  }

  const components = new Map();
  for (let arc = 0; arc < arcCount; arc++) {
    const id = find(arc);
    if (!components.has(id)) components.set(id, { id, arcs: 0, ends: 0 });
    components.get(id).arcs++;
  }
  for (const arc of outside) components.get(find(arc)).ends++;
  return { arcs: parent.map((_, index) => find(index)), paths: [...components.values()] };
}

if (typeof document !== 'undefined') {
  const board = element('board');
  const selector = element('path');
  const endpoints = [[50, 0], [100, 50], [50, 100], [0, 50]];
  let size, orientations;
  let activeTile = 0;
  const undo = [];
  const redo = [];

  function reset() {
    selector.value = '';
    activeTile = 0;
    undo.length = 0;
    redo.length = 0;
    size = Number(element('size').value);
    const pattern = element('pattern').value;
    orientations = Array.from({ length: size * size }, (_, index) => {
      const row = Math.floor(index / size);
      const column = index % size;
      if (pattern === 'parallel') return 0;
      if (pattern === 'mixed' && (row * 19 + column * 7 + row * column * 3) % 11 < 4) return (row + column) % 2;
      return 1 - (row + column) % 2;
    });
    draw();
  }

  function draw() {
    const { arcs, paths } = tracePaths(size, orientations);
    const byId = new Map(paths.map(path => [path.id, path]));
    const selected = selector.value;
    selector.replaceChildren(new Option('All paths', ''), ...paths.map((path, index) =>
      new Option(`${index + 1} · ${path.ends ? 'Open chain' : 'Closed loop'} · ${path.arcs} arcs`, path.id)));
    selector.value = selected;
    const highlighted = selected === '' ? null : Number(selected);
    const fadeControl = element('loop-focus');
    fadeControl.disabled = highlighted !== null;
    const fade = fadeControl.checked;
    board.style.setProperty('--columns', size);
    const restoreFocus = board.contains(document.activeElement);
    element('undo').disabled = undo.length === 0;
    element('redo').disabled = redo.length === 0;
    board.replaceChildren(...orientations.map((orientation, index) => {
      const row = Math.floor(index / size);
      const column = index % size;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tile';
      button.dataset.tile = index;
      button.tabIndex = index === activeTile ? 0 : -1;
      const labels = arcs.slice(2 * index, 2 * index + 2).map(id => byId.get(id).ends ? 'open chain' : 'closed loop');
      button.setAttribute('aria-label', `Rotate row ${row + 1}, column ${column + 1}. ${labels.join(' and ')}.`);
      const image = svg(button, 'svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
      for (const [arc, [first, second]] of connections[orientation].entries()) {
        const id = arcs[index * 2 + arc];
        const dimmed = highlighted === null ? fade && byId.get(id).ends : id !== highlighted;
        svg(image, 'path', { d: `M ${endpoints[first].join(' ')} A 50 50 0 0 0 ${endpoints[second].join(' ')}`,
          class: dimmed ? 'faded' : 'arc', stroke: `var(--tile-${id % 8})` });
      }
      return button;
    }));
    if (restoreFocus) board.children[activeTile].focus({ preventScroll: true });
    const loops = paths.filter(path => path.ends === 0).length;
    const longest = Math.max(...paths.map(path => path.arcs));
    stats([['Closed loops', loops], ['Open chains', paths.length - loops], ['Longest path', `${longest} arcs`]]);
    element('status').textContent = `${size} × ${size} tiles · ${4 * size} ends at the board edge`;
  }

  function rotate(index) {
    activeTile = index;
    orientations[index] = 1 - orientations[index];
    selector.value = '';
    draw();
  }

  board.addEventListener('click', event => {
    const tile = event.target.closest('.tile');
    if (!tile) return;
    const index = Number(tile.dataset.tile);
    undo.push(index);
    redo.length = 0;
    rotate(index);
  });
  for (const [button, from, to] of [['undo', undo, redo], ['redo', redo, undo]]) {
    element(button).addEventListener('click', () => {
      const index = from.pop();
      if (index === undefined) return;
      to.push(index);
      rotate(index);
      if (element(button).disabled) element(to === undo ? 'undo' : 'redo').focus();
    });
  }
  board.addEventListener('keydown', event => {
    const index = Number(event.target.dataset.tile);
    if (!Number.isFinite(index)) return;
    const offsets = {
      ArrowUp: index >= size ? -size : 0, ArrowDown: index < size * (size - 1) ? size : 0,
      ArrowLeft: index % size > 0 ? -1 : 0, ArrowRight: index % size < size - 1 ? 1 : 0,
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    board.children[activeTile].tabIndex = -1;
    activeTile = index + offsets[event.key];
    board.children[activeTile].tabIndex = 0;
    board.children[activeTile].focus();
  });
  connect(reset, ['size', 'pattern']);
  connect(draw, ['loop-focus', 'path']);
  element('reset').addEventListener('click', reset);
  reset();
  ready();
  mountNotebook("Tile path studies", "Flip tiles and compare loop counts and longest paths. Each record includes the tile orientations.", "truchet-tile-flow-studio", () => {
    const fields = {};
    const labels = {
      "Board size": "size",
      "Pattern": "pattern"
    };
    for (const [name,id] of Object.entries(labels)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.matches('input,textarea') && !node.disabled && (!node.validity.valid || (node.type === 'number' && !node.value))) return null;
      fields[name] = node.tagName === 'SELECT' ? node.selectedOptions[0]?.textContent ?? '—'
        : (node.value ?? node.innerText).trim();
    }
    const statsPanel = document.querySelector('#stats,#metrics');
    if (statsPanel) {
      for (const term of statsPanel.querySelectorAll('dt')) {
        fields[term.textContent.trim()] = term.nextElementSibling.textContent.trim();
      }
      if (!statsPanel.querySelector('dt')) return null;
    }
    fields.Orientations = Array.from(orientations, Number).join('');
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
