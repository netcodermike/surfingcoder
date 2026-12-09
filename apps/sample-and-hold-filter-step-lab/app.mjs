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

function nearInteger(value) {
  return Math.abs(value - Math.round(value)) <= 4 * Number.EPSILON * Math.max(1, Math.abs(value));
}

export function squareLevel(time, period, duty = .5) {
  const cycles = time / period;
  if (nearInteger(cycles)) return 1;
  const phase = cycles - Math.floor(cycles);
  const tolerance = 4 * Number.EPSILON * Math.max(1, Math.abs(cycles));
  return phase < duty - tolerance ? 1 : 0;
}

export function settlingTime(timeConstant, fraction = .95) {
  return -timeConstant * Math.log1p(-fraction);
}

export function filterValue(input, start, elapsed, timeConstant) {
  return start + (input - start) * -Math.expm1(-elapsed / timeConstant);
}

export function responseSteps(period, interval, timeConstant, duration = 3, duty = .5) {
  const ratio = duration / interval;
  const count = Math.max(1, nearInteger(ratio) ? Math.round(ratio) : Math.ceil(ratio));
  if (![period, interval, timeConstant, duration].every(value => Number.isFinite(value) && value > 0) ||
      count > 10000 || !(duty > 0 && duty < 1)) throw new RangeError('Use positive times, at most 10,000 samples, and a duty cycle between 0 and 1.');
  let value = 0;
  return Array.from({ length: count }, (_, index) => {
    const time = interval * index;
    const end = index === count - 1 ? duration : interval * (index + 1);
    const input = squareLevel(time, period, duty);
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
    const duty = element('duty').valueAsNumber / 100;
    element('duty-value').value = Math.round(duty * 100) + '%';
    const steps = responseSteps(period, interval, timeConstant, duration, duty);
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
      const source = Array.from({ length: Math.ceil(duration / period) }, (_, index) => {
        const start = index * period;
        const fall = Math.min(start + period * duty, duration);
        const end = Math.min((index + 1) * period, duration);
        return fall < end ? [[start, 1], [fall, 1], [fall, 0], [end, 0]] : [[start, 1], [end, 1]];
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
    const shorterInterval = period * Math.min(duty, 1 - duty);
    element('status').textContent = settle > shorterInterval ?
      'The shorter input interval (' + milliseconds(shorterInterval) + ') is below the time to reach 95% of an isolated step.' :
      'Both input intervals are long enough for the response to reach 95% of an isolated step.';
  }

  connect(update, [...ids, 'duty', 'source', 'samples']);
  update();
  ready();
}
