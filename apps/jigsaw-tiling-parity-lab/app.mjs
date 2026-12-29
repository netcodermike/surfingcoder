import { mountNotebook } from './notebook.mjs';
const directions = [[-1, 0], [0, -1], [1, 0], [0, 1]];

function validatedCuts(width, height, removed) {
  if (![width, height].every(value => Number.isInteger(value) && value >= 2 && value <= 10)) {
    throw new RangeError('Grid dimensions must be integers from 2 to 10.');
  }
  const valid = id => Number.isInteger(id) && id >= 0 && id < width * height;
  const cut = new Set(removed);
  if (![...cut].every(valid)) throw new RangeError('A removed cell is outside the grid.');
  return cut;
}

export function rotateRegion(width, height, removed = []) {
  const cuts = validatedCuts(width, height, removed);
  return {
    width: height,
    height: width,
    removed: [...cuts].map(id => (id % width) * height + height - 1 - Math.floor(id / width)),
  };
}

export function analyzeTiling(width, height, removed = []) {
  const cut = validatedCuts(width, height, removed);
  const colors = [[], []];
  const parity = id => (id % width + Math.floor(id / width)) % 2;
  for (let id = 0; id < width * height; id++) {
    if (!cut.has(id)) colors[parity(id)].push(id);
  }
  const assigned = new Map();
  function augment(id, seen) {
    const x = id % width;
    const y = Math.floor(id / width);
    for (const [dx, dy] of directions) {
      const column = x + dx;
      const row = y + dy;
      const neighbor = row * width + column;
      if (column < 0 || column >= width || row < 0 || row >= height || cut.has(neighbor) || seen.has(neighbor)) continue;
      seen.add(neighbor);
      if (!assigned.has(neighbor) || augment(assigned.get(neighbor), seen)) {
        assigned.set(neighbor, id);
        return true;
      }
    }
    return false;
  }
  for (const id of colors[0]) augment(id, new Set());
  const pairs = [...assigned].map(([right, left]) => [left, right]);
  const unpaired = colors.flat().length - 2 * pairs.length;
  const verdict = unpaired === 0 ? 'tiled' : colors[0].length !== colors[1].length ? 'parity' : 'obstruction';
  return { pairs, unpaired, counts: colors.map(group => group.length), verdict };
}

export function example(kind) {
  const full = { width: 8, height: 8, removed: [] };
  switch (kind) {
    case 'missing': return { ...full, removed: [0, 63] };
    case 'notch': return { width: 8, height: 6, removed: [0, 1, 46, 47] };
    case 'blocked': {
      const kept = new Set([0, 5]);
      for (let y = 1; y <= 4; y++) for (let x = 1; x <= 4; x++) kept.add(y * 6 + x);
      return { width: 6, height: 6, removed: Array.from({ length: 36 }, (_, id) => id).filter(id => !kept.has(id)) };
    }
    default: return full;
  }
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const board = get('board');
  const colors = ['#b99cf0', '#8ad8c6', '#efc17b', '#9cbcf0', '#ec9dbd', '#aad18b'];
  let width, height, removed;
  function render(focus) {
    const result = analyzeTiling(width, height, removed);
    const match = new Map();
    result.pairs.forEach(([a, b], index) => {
      match.set(a, [index, b]);
      match.set(b, [index, a]);
    });
    board.style.gridTemplateColumns = 'repeat(' + width + ', minmax(0, 1fr))';
    board.replaceChildren(...Array.from({ length: width * height }, (_, id) => {
      const x = id % width;
      const y = Math.floor(id / width);
      const button = document.createElement('button');
      button.type = 'button';
      button.classList.toggle('light', (x + y) % 2 === 0);
      button.classList.toggle('cut', removed.has(id));
      button.classList.toggle('mismatch', !match.has(id));
      button.setAttribute('aria-label', 'Row ' + (y + 1) + ', column ' + (x + 1) + (removed.has(id) ? ' · removed' : ' · included'));
      button.setAttribute('aria-pressed', String(!removed.has(id)));
      if (removed.has(id)) button.textContent = '×';
      if (get('solution').checked && match.has(id)) {
        const [index, partner] = match.get(id);
        const edge = partner === id + 1 ? 'Right' : partner === id - 1 ? 'Left' : partner > id ? 'Bottom' : 'Top';
        button.classList.add('paired');
        button.style.setProperty('--tile', colors[index % colors.length]);
        button.style['border' + edge] = '1px solid var(--inset)';
        button.textContent = String(index + 1);
      }
      button.addEventListener('click', () => {
        if (!removed.delete(id)) removed.add(id);
        get('example').value = 'custom';
        render(id);
      });
      return button;
    }));
    if (Number.isInteger(focus)) board.children[focus].focus({ preventScroll: true });
    const stats = [['Light cells', result.counts[0]], ['Dark cells', result.counts[1]], ['Dominoes placed', result.pairs.length]];
    get('stats').replaceChildren(...stats.map(([label, value]) => {
      const entry = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      entry.append(term, detail);
      return entry;
    }));
    get('status').textContent = {
      tiled: result.pairs.length ? 'Tileable · Each matching pair covers two neighboring cells.' : 'The region is empty, so it needs no dominoes.',
      parity: 'Parity obstruction · Each domino needs one square of each color.',
      obstruction: 'Matching obstruction · Colors balance, but adjacency leaves ' + result.unpaired + ' cells unmatched.',
    }[result.verdict];
  }
  function load(kind) {
    const selected = example(kind);
    width = selected.width;
    height = selected.height;
    removed = new Set(selected.removed);
    get('width').value = width;
    get('height').value = height;
    render();
  }
  get('example').addEventListener('change', () => load(get('example').value));
  for (const key of ['width', 'height']) get(key).addEventListener('change', () => {
    const w = get('width').valueAsNumber;
    const h = get('height').valueAsNumber;
    if ([w, h].every(value => Number.isInteger(value) && value >= 2 && value <= 10)) {
      width = w;
      height = h;
      get('example').value = 'custom';
      removed.clear();
      render();
    } else {
      get('width').value = width;
      get('height').value = height;
    }
  });
  get('restore').addEventListener('click', () => { removed.clear(); get('example').value = 'custom'; render(); });
  get('rotate').addEventListener('click', () => {
    const rotated = rotateRegion(width, height, removed);
    ({ width, height } = rotated);
    removed = new Set(rotated.removed);
    get('width').value = width;
    get('height').value = height;
    get('example').value = 'custom';
    render();
  });
  get('solution').addEventListener('change', () => render());
  load(get('example').value);
  document.documentElement.dataset.ready = 'true';
  mountNotebook("Tiling investigations", "Compare parity and matched domino counts for different missing squares.", "jigsaw-tiling-parity-lab", () => {
    const fields = {};
    const labels = {
      "Width": "width",
      "Height": "height",
      "Diagnosis": "status"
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
    fields['Removed cells'] = [...removed].join(', ') || 'None';
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
