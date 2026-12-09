export const puzzles = [
  { target: 11, weights: [2, 3, 4, 6, 7, 9], initial: [1, 3] },
  { target: 15, weights: [2, 4, 4, 5, 7, 8], initial: [] },
  { target: 23, weights: [3, 5, 6, 9, 11, 15], initial: [] },
];

export function evaluate(puzzle, selected) {
  if (!Number.isSafeInteger(puzzle?.target) || puzzle.target < 0 || !Array.isArray(puzzle.weights) ||
      Array.from(puzzle.weights).some(weight => !Number.isSafeInteger(weight) || weight < 1) ||
      !Number.isSafeInteger(puzzle.weights.reduce((sum, weight) => sum + weight, 0))) {
    throw new RangeError('Use whole positive weights and a nonnegative whole target within the safe integer range.');
  }
  const indices = [...selected];
  if (new Set(indices).size !== indices.length ||
      indices.some(index => !Number.isInteger(index) || index < 0 || index >= puzzle.weights.length)) {
    throw new RangeError('Choose each available weight at most once.');
  }
  const terms = indices.sort((a, b) => a - b).map(index => puzzle.weights[index]);
  const right = terms.reduce((sum, value) => sum + value, 0);
  return { left: puzzle.target, right, difference: right - puzzle.target, terms };
}

export function nearestBalance(puzzle, selected) {
  const current = new Set(selected);
  evaluate(puzzle, current);
  if (puzzle.weights.length > 18) throw new RangeError('Hints support up to 18 available weights.');
  const choices = [];
  let solution = null;
  let distance = Infinity;
  function search(index, total, moves) {
    if (moves >= distance || total > puzzle.target) return;
    if (index === puzzle.weights.length) {
      if (total === puzzle.target) {
        solution = [...choices];
        distance = moves;
      }
      return;
    }
    choices.push(index);
    search(index + 1, total + puzzle.weights[index], moves + Number(!current.has(index)));
    choices.pop();
    search(index + 1, total, moves + Number(current.has(index)));
  }
  search(0, 0, 0);
  return solution;
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const namespace = 'http://www.w3.org/2000/svg';
  let selected = new Set(puzzles[0].initial);

  function svg(tag, attributes, label) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    plot.append(node);
    return node;
  }
  function line(x1, y1, x2, y2, color = 'var(--line)', width = 2) {
    svg('line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' });
  }
  function pan(x, y, units, color, name) {
    line(x, y, x - 54, y + 94, color);
    line(x, y, x + 54, y + 94, color);
    svg('path', { d: 'M ' + (x - 63) + ' ' + (y + 94) + ' Q ' + x + ' ' + (y + 124) + ' ' +
      (x + 63) + ' ' + (y + 94) + ' Z', fill: color, 'fill-opacity': .17, stroke: color, 'stroke-width': 2 });
    svg('rect', { x: x - 27, y: y + 49, width: 54, height: 40, rx: 8, fill: 'var(--panel)', stroke: color });
    svg('text', { x, y: y + 75, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 700 }, units);
    svg('text', { x, y: y + 136, 'text-anchor': 'middle', 'font-size': 16, class: 'muted' }, name);
  }
  function draw() {
    get('hint-detail').textContent = '';
    const puzzle = puzzles[Number(get('puzzle').value)];
    const state = evaluate(puzzle, selected);
    const tilt = Math.max(-40, Math.min(40, state.difference * 6));
    plot.replaceChildren();
    for (const y of [55, 112, 169, 226, 283, 330]) line(30, y, 570, y);
    svg('path', { d: 'M 300 130 L 257 315 H 343 Z', fill: 'var(--panel)', stroke: 'var(--line)', 'stroke-width': 2 });
    line(154, 132 - tilt, 446, 132 + tilt, 'var(--warm)', 7);
    svg('circle', { cx: 300, cy: 132, r: 13, fill: 'var(--plot)', stroke: 'var(--warm)', 'stroke-width': 3 });
    pan(154, 132 - tilt, state.left, 'var(--secondary)', 'Fixed left pan');
    pan(446, 132 + tilt, state.right, 'var(--accent)', 'Selected right pan');
    const compare = state.left === state.right ? '=' : state.left < state.right ? '<' : '>';
    get('results').textContent = state.left + ' ' + compare + ' ' + (state.terms.length ? '(' + state.terms.join(' + ') + ')' : '0');
    const message = state.difference === 0 ? 'Balanced. Both pans have the same total.' :
      'The ' + (state.difference > 0 ? 'right' : 'left') + ' pan is heavier by ' + Math.abs(state.difference) + '.';
    get('status').textContent = message;
    get('stats').innerHTML = '<div><dt>Left</dt><dd>' + state.left + '</dd></div><div><dt>Right</dt><dd>' +
      state.right + '</dd></div><div><dt>Difference</dt><dd>' + Math.abs(state.difference) + '</dd></div>';
    [...get('weights').children].forEach((button, index) => button.setAttribute('aria-pressed', String(selected.has(index))));
  }
  function load() {
    const puzzle = puzzles[Number(get('puzzle').value)];
    selected = new Set(puzzle.initial);
    const buttons = puzzle.weights.map((value, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.weight = index;
      button.textContent = value;
      button.setAttribute('aria-label', 'Weight ' + (index + 1) + ', ' + value + ' units');
      button.addEventListener('click', () => {
        if (!selected.delete(index)) selected.add(index);
        draw();
      });
      return button;
    });
    get('weights').replaceChildren(...buttons);
    draw();
  }
  get('puzzle').addEventListener('input', load);
  get('clear').addEventListener('click', () => { selected.clear(); draw(); });
  get('hint').addEventListener('click', () => {
    const puzzle = puzzles[Number(get('puzzle').value)];
    const result = nearestBalance(puzzle, selected);
    if (!result) {
      get('hint-detail').textContent = 'This target cannot be reached with these weights.';
      return;
    }
    const solution = new Set(result);
    const index = puzzle.weights.findIndex((_, index) => solution.has(index) !== selected.has(index));
    get('hint-detail').textContent = index === -1 ? 'The pans are already balanced.' :
      `${solution.has(index) ? 'Add' : 'Remove'} weight ${index + 1} (${puzzle.weights[index]} units).`;
  });
  load();
  document.documentElement.dataset.ready = 'true';
}
