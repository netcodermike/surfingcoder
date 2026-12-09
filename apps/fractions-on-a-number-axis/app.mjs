function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function fraction(numerator, denominator) {
  if (!Number.isInteger(numerator) || Math.abs(numerator) > 24 ||
      !Number.isInteger(denominator) || denominator < 1 || denominator > 12) {
    throw new RangeError('Use whole numerators from −24 to 24 and denominators from 1 to 12.');
  }
  const divisor = gcd(numerator, denominator);
  return { numerator, denominator, reduced: [numerator / divisor, denominator / divisor],
    value: numerator / denominator };
}

export function compare(a, b) {
  a = fraction(a?.numerator, a?.denominator);
  b = fraction(b?.numerator, b?.denominator);
  const denominator = a.denominator * b.denominator / gcd(a.denominator, b.denominator);
  const first = a.numerator * (denominator / a.denominator);
  const second = b.numerator * (denominator / b.denominator);
  return { denominator, converted: [first, second], order: Math.sign(first - second) };
}

export function segmentBetween(a, b) {
  const { denominator, converted: [left, right] } = compare(a, b);
  const reduce = (top, bottom) => {
    const common = gcd(top, bottom);
    return [top / common, bottom / common];
  };
  return { gap: reduce(Math.abs(left - right), denominator), midpoint: reduce(left + right, 2 * denominator) };
}

export const examples = { equal: [2, 3, 4, 6], negative: [-3, 4, 1, 2], close: [4, 7, 5, 9] };

if (typeof document !== 'undefined') {
  const ids = ['an', 'ad', 'bn', 'bd'];
  const get = id => document.getElementById(id);
  const svg = get('plot');
  const format = value => String(Number(value.toPrecision(4))).replace(/^-/u, '−');
  const notation = ([top, bottom]) => format(top) + '/' + bottom;
  const colors = ['var(--accent)', 'var(--secondary)'];
  function draw(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    svg.append(node);
    return node;
  }
  const line = (x1, y1, x2, y2, attributes = {}) => draw('line', { x1, y1, x2, y2, ...attributes });

  function render() {
    svg.replaceChildren();
    get('stats').replaceChildren();
    get('results').textContent = '';
    try {
      const numbers = ids.map(id => get(id).valueAsNumber);
      const pair = [fraction(numbers[0], numbers[1]), fraction(numbers[2], numbers[3])];
      const comparison = compare(...pair);
      const minimum = Math.min(0, ...pair.map(item => item.value));
      const maximum = Math.max(0, ...pair.map(item => item.value));
      const span = Math.max(.125, maximum - minimum);
      const padding = .24 * span;
      const project = value => 57 + (value - minimum + padding) * 486 / (maximum - minimum + 2 * padding);
      const raw = span / 5;
      const precision = 10 ** Math.floor(Math.log10(raw));
      const step = [1, 2, 2.5, 5, 10].map(value => value * precision).find(value => value >= raw);
      const axisY = 173;
      draw('rect', { x: 48, y: 123, width: 504, height: 100, rx: 15, fill: 'var(--panel)' });
      line(51, axisY, 552, axisY, { class: 'axis' });
      draw('path', { d: 'M 54 166 L 47 173 L 54 180 M 546 166 L 553 173 L 546 180',
        fill: 'none', stroke: 'var(--muted)', 'stroke-width': 2 });
      for (let mark = Math.ceil((minimum - padding) / step) * step;
        mark <= maximum + padding + 1e-9; mark += step) {
        const value = Math.abs(mark) < step * 1e-6 ? 0 : mark;
        const x = project(value);
        line(x, axisY - 7, x, axisY + 7, { stroke: 'var(--muted)', 'stroke-width': value === 0 ? 3 : 1.5 });
        draw('text', { x, y: 207, class: 'muted', 'font-size': 14, 'text-anchor': 'middle' }, format(value));
      }
      if (get('show-segment').checked) {
        const { gap, midpoint } = segmentBetween(...pair);
        const [first, second] = pair.map(item => project(item.value));
        line(first, axisY - 22, second, axisY - 22, { stroke: 'var(--warm)', 'stroke-width': 3, class: 'fraction-gap' });
        draw('circle', { cx: project(midpoint[0] / midpoint[1]), cy: axisY - 22, r: 5,
          fill: 'var(--warm)', class: 'fraction-midpoint' });
        get('results').textContent = 'Exact gap ' + notation(gap) + ' · Midpoint ' + notation(midpoint);
      }
      pair.forEach((item, index) => {
        const x = project(item.value);
        const row = index === 0 ? 84 : 257;
        line(x, axisY, x, row, { stroke: colors[index], 'stroke-width': 1.5, 'stroke-dasharray': '5 5' });
        draw('circle', { cx: x, cy: axisY, r: index === 0 ? 9 : 5,
          fill: colors[index], stroke: 'var(--plot)', 'stroke-width': 1.5 });
        draw('text', { x, y: row + (index === 0 ? -12 : 21), 'text-anchor': 'middle',
          class: index === 0 ? 'accent-text' : 'secondary-text', 'font-size': 22, 'font-weight': 750 },
        (index === 0 ? 'A' : 'B') + ' · ' + notation([item.numerator, item.denominator]));
      });
      const relation = comparison.order === 0 ? '=' : comparison.order > 0 ? '>' : '<';
      const reduced = pair.map(item => notation(item.reduced));
      const equivalents = comparison.converted.map(value => notation([value, comparison.denominator]));
      const fields = [['Comparison', 'A ' + relation + ' B'], ['A reduced', reduced[0]], ['B reduced', reduced[1]]];
      get('stats').replaceChildren(...fields.map(([label, value]) => {
        const box = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = label;
        detail.textContent = value;
        box.append(term, detail);
        return box;
      }));
      get('status').textContent = comparison.order === 0
        ? 'Both simplify to ' + reduced[0] + ' and occupy the same point.'
        : 'With denominator ' + comparison.denominator + ', compare ' + equivalents[0] + ' ' + relation + ' ' + equivalents[1] + '.';
    } catch (error) {
      get('status').textContent = error.message;
    }
  }
  function load() {
    const values = examples[get('preset').value];
    if (values) ids.forEach((id, index) => { get(id).value = values[index]; });
    render();
  }
  get('preset').addEventListener('change', load);
  get('show-segment').addEventListener('change', render);
  ids.forEach(id => get(id).addEventListener('input', () => {
    get('preset').value = 'custom';
    render();
  }));
  load();
  document.documentElement.dataset.ready = 'true';
}
