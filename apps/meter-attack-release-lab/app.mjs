const svgNamespace = 'http://www.w3.org/2000/svg';
const get = id => document.getElementById(id);

function element(name, attributes, text) {
  const node = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function plot({ xMin, xMax, yMin, yMax, xTicks, yTicks, xTitle, yTitle }) {
  const svg = get('plot'), left = 59, right = 658, top = 36, bottom = 282;
  const x = value => left + (right - left) * (value - xMin) / (xMax - xMin);
  const y = value => bottom - (bottom - top) * (value - yMin) / (yMax - yMin);
  const drawLine = (x1, y1, x2, y2, className) =>
    element('line', { x1, y1, x2, y2, class: className });
  const label = (xx, yy, value, anchor = 'middle') =>
    element('text', { x: xx, y: yy, 'text-anchor': anchor, class: 'tick' }, value);
  const format = value => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
  const defs = element('defs', {});
  const clip = element('clipPath', { id: 'plot-window' });
  clip.append(element('rect', { x: left, y: top, width: right - left, height: bottom - top }));
  defs.append(clip);
  svg.replaceChildren(defs, element('rect', { x: left, y: top, width: right - left, height: bottom - top, class: 'box' }));
  for (const tick of xTicks) {
    svg.append(drawLine(x(tick), top, x(tick), bottom, 'grid'), label(x(tick), bottom + 23, format(tick)));
  }
  for (const tick of yTicks) {
    svg.append(drawLine(left, y(tick), right, y(tick), 'grid'), label(left - 9, y(tick) + 4, format(tick), 'end'));
  }
  svg.append(label(left, top - 14, yTitle, 'start'), label((left + right) / 2, 332, xTitle));
  const layers = element('g', { 'clip-path': 'url(#plot-window)' });
  svg.append(layers);
  return {
    trace(points, className) {
      const data = points.map(([xx, yy], i) => (i ? 'L' : 'M') + x(xx).toFixed(3) + ',' + y(yy).toFixed(3)).join(' ');
      layers.append(element('path', { d: data, class: className }));
    },
    dot(xx, yy, className) {
      layers.append(element('circle', { cx: x(xx), cy: y(yy), r: 4.5, class: className }));
    },
    label(xx, yy, value, className = 'tick', anchor = 'middle') {
      layers.append(element('text', { x: x(xx), y: y(yy), class: className, 'text-anchor': anchor }, value));
    },
  };
}

function values(from, to, steps) {
  return Array.from({ length: steps + 1 }, (_, index) => from + (to - from) * index / steps);
}

function writeStats(items) {
  get('stats').replaceChildren(...items.map(([label, value]) => {
    const item = document.createElement('div');
    const term = document.createElement('dt');
    const content = document.createElement('dd');
    term.textContent = label;
    content.textContent = value;
    item.append(term, content);
    return item;
  }));
}

function watchControls(draw) {
  const form = get('experiment-options');
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', draw);
  draw();
}

export function envelope(samples, interval, attack, release) {
  if (!Array.isArray(samples) || ![interval, attack, release].every(value => Number.isFinite(value) && value > 0) ||
      !Array.from(samples).every(value => Number.isFinite(value) && Math.abs(value) <= 1)) {
    throw RangeError('Use normalized samples and positive time constants.');
  }
  const attackStep = -Math.expm1(-interval / attack), releaseStep = -Math.expm1(-interval / release);
  let level = 0;
  return samples.map(sample => {
    const magnitude = Math.abs(sample);
    level += (magnitude - level) * (magnitude > level ? attackStep : releaseStep);
    return level;
  });
}

const patterns = {
  bursts: time => time < 160 || time > 2120 ? 0 : time < 620 || time > 1400 ? .88 : time > 910 && time < 1090 ? .63 : .12,
  stairs: time => [.11, .33, .57, .82, .53, .09][Math.min(5, Math.floor(time / 400))],
  pulse: time => time > 360 && time <= 440 ? 1 : 0,
};

if (typeof document !== 'undefined') watchControls(() => {
  const attack = get('attack').valueAsNumber;
  const release = get('release').valueAsNumber;
  const pattern = patterns[get('pattern').value];
  const times = values(0, 2400, 600);
  const inspection = get('inspect-time').valueAsNumber;
  const index = Math.round(inspection / 4);
  const selectedTime = times[index] / 1000;
  const signal = times.map(pattern);
  const measured = [0, ...envelope(signal.slice(0, -1), 4, attack, release)];
  const chart = plot({ xMin: 0, xMax: 2.4, yMin: 0, yMax: 1.1, xTicks: values(0, 2.4, 6),
    yTicks: values(0, 1, 4), xTitle: 'Time (s)', yTitle: 'Normalized level' });
  chart.trace(times.map((time, index) => [time / 1000, signal[index]]), 'quiet dashed');
  chart.trace(times.map((time, index) => [time / 1000, measured[index]]), 'cyan');
  chart.trace([[selectedTime, 0], [selectedTime, 1.1]], 'amber dashed');
  chart.dot(selectedTime, measured[index], 'amber');
  get('inspect-value').value = inspection + ' ms';
  get('attack-value').value = attack + ' ms';
  get('release-value').value = release + ' ms';
  writeStats([['Input peak', Math.max(...signal).toFixed(3)], ['Meter peak', Math.max(...measured).toFixed(3)],
    ['Final meter', measured.at(-1).toFixed(3)], ['Input / meter at cursor', signal[index].toFixed(3) + ' / ' + measured[index].toFixed(3)]]);
  get('reading').textContent = 'A faster attack follows short peaks more closely. A longer release keeps the meter elevated after the input drops.';
});
