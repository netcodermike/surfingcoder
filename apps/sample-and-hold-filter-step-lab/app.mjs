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

export function squareLevel(time, period) {
  return Math.floor(time / (period / 2) + 1e-10) % 2 === 0 ? 1 : 0;
}

export function settlingTime(timeConstant, fraction = .95) {
  return -timeConstant * Math.log1p(-fraction);
}

export function filterValue(input, start, elapsed, timeConstant) {
  return start + (input - start) * -Math.expm1(-elapsed / timeConstant);
}

export function responseSteps(period, interval, timeConstant, duration = 3) {
  if (![period, interval, timeConstant, duration].every(value => Number.isFinite(value) && value > 0) ||
      Math.ceil(duration / interval) > 10000) throw new RangeError('Use positive times and at most 10,000 samples.');
  let value = 0;
  return Array.from({ length: Math.ceil(duration / interval) }, (_, index) => {
    const time = interval * index;
    const end = Math.min(interval * (index + 1), duration);
    const input = squareLevel(time, period);
    const initial = value;
    value = filterValue(input, initial, end - time, timeConstant);
    return { time, end, input, initial, final: value };
  });
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const ids = ['period', 'interval', 'time'];
  const duration = 3;
  const milliseconds = time => Math.round(time * 1000) + ' ms';
  const x = time => 61 + time / duration * 496;
  const y = value => 281 - 199 * value;

  function path(points, color, width, dash, className) {
    return svg(plot, 'polyline', {
      points: points.map(([time, value]) => x(time) + ',' + y(value)).join(' '),
      fill: 'none', stroke: color, 'stroke-width': width, 'stroke-dasharray': dash,
      'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: className,
    });
  }

  function legend(label, offset, color, dash) {
    svg(plot, 'line', { x1: offset, x2: offset + 22, y1: 32, y2: 32,
      stroke: color, 'stroke-width': 3, 'stroke-dasharray': dash });
    svg(plot, 'text', { x: offset + 29, y: 37, 'font-size': 14 }, label);
  }

  function update() {
    const [period, interval, timeConstant] = ids.map(id => {
      const value = element(id).valueAsNumber;
      element(id + '-value').value = milliseconds(value);
      return value;
    });
    const steps = responseSteps(period, interval, timeConstant, duration);
    const halfPeriod = period / 2;
    const showSource = element('source').checked;
    const showSamples = element('samples').checked;
    plot.replaceChildren();
    legend('Input', 62, 'var(--muted)', '4 4');
    legend('Sampled hold', 199, 'var(--warm)', '8 4');
    legend('Filtered output', 374, 'var(--accent)', 'none');
    for (const value of [0, .25, .5, .75, 1]) {
      svg(plot, 'line', { x1: x(0), x2: x(duration), y1: y(value), y2: y(value), class: 'grid' });
      svg(plot, 'text', { x: 50, y: y(value) + 5, 'text-anchor': 'end', 'font-size': 14, class: 'muted' }, value);
    }
    for (let second = 0; second <= duration; second += .5) {
      const position = x(second);
      svg(plot, 'line', { x1: position, x2: position, y1: y(0), y2: y(1), class: 'grid' });
      svg(plot, 'text', { x: position, y: 307, 'text-anchor': 'middle', 'font-size': 14, class: 'muted' }, second);
    }
    svg(plot, 'text', { x: 309, y: 337, 'text-anchor': 'middle', 'font-size': 15 }, 'Time (s)');
    if (showSource) {
      const source = Array.from({ length: Math.ceil(duration / halfPeriod) }, (_, index) => {
        const level = index % 2 === 0 ? 1 : 0;
        return [[index * halfPeriod, level], [Math.min((index + 1) * halfPeriod, duration), level]];
      });
      path(source.flat(), 'var(--muted)', 2, '4 4', 'input-curve');
    }
    if (showSamples) {
      path(steps.flatMap(step => [[step.time, step.input], [step.end, step.input]]),
        'var(--warm)', 2, '8 4', 'hold-curve');
      for (const step of steps) svg(plot, 'circle', {
        cx: x(step.time), cy: y(step.input), r: 3, fill: 'var(--warm)', class: 'sample',
      });
    }
    const continuous = steps.flatMap(step => Array.from({ length: 13 }, (_, index) => {
      const elapsed = (step.end - step.time) * index / 12;
      return [step.time + elapsed, filterValue(step.input, step.initial, elapsed, timeConstant)];
    }));
    path(continuous, 'var(--accent)', 3, 'none', 'filter-curve');
    const settle = settlingTime(timeConstant);
    stats([['Samples shown', String(steps.length)], ['Sample rate', (1 / interval).toFixed(1) + ' Hz'],
      ['Time to 95%', milliseconds(settle)]]);
    element('status').textContent = settle > halfPeriod ?
      'The nominal high or low interval is shorter than the time to reach 95% of an isolated step.' :
      'The nominal high or low interval is long enough for the response to reach 95% of an isolated step.';
  }

  connect(update, [...ids, 'source', 'samples']);
  update();
  ready();
}
