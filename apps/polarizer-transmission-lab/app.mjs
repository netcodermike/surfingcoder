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
  document.documentElement.dataset.ready = 'true';
}

const axis = angle => ((angle % 180) + 180) % 180;

export function optimalMiddle(first, last) {
  if (![first, last].every(Number.isFinite)) throw RangeError('Choose finite polarizer angles.');
  const start = axis(first);
  const delta = ((axis(last) - start + 270) % 180) - 90;
  const angle = axis(start + delta / 2);
  return { angle, intensity: filterIntensity([first, angle, last]).at(-1) };
}

export function filterIntensity(angles) {
  if (!Array.isArray(angles) || !angles.length || !Array.from(angles).every(Number.isFinite)) {
    throw RangeError('Choose at least one finite polarizer angle.');
  }
  const intensity = [1, 0.5];
  for (let i = 1; i < angles.length; i++) {
    const delta = (axis(angles[i]) - axis(angles[i - 1])) * Math.PI / 180;
    intensity.push(intensity.at(-1) * Math.cos(delta) ** 2);
  }
  return intensity;
}

if (typeof document !== 'undefined') {
  get('optimize-middle').addEventListener('click', () => {
    get('middle').value = optimalMiddle(get('first').valueAsNumber, get('last').valueAsNumber).angle;
    get('middle-enabled').checked = true;
    get('middle').dispatchEvent(new Event('input', { bubbles: true }));
  });
  watchControls(() => {
  const [first, middle, last] = ['first', 'middle', 'last'].map(id => get(id).valueAsNumber);
  const enabled = get('middle-enabled').checked;
  get('middle').disabled = !enabled;
  const readings = filterIntensity(enabled ? [first, middle, last] : [first, last]);
  const valuesAtStages = enabled ? readings : [readings[0], readings[1], readings[1], readings[2]];
  const chart = plot({ xMin: -.22, xMax: 3.22, yMin: 0, yMax: 110, xTicks: values(0, 3, 3),
    yTicks: values(0, 100, 4), xTitle: 'Stage (0 input · 1 first · 2 middle · 3 last)', yTitle: 'Intensity (% of input)' });
  const points = [];
  valuesAtStages.forEach((reading, index) => {
    if (index) points.push([index, valuesAtStages[index - 1] * 100]);
    points.push([index, reading * 100]);
  });
  chart.trace(points, 'cyan');
  for (const [index, value] of valuesAtStages.entries()) chart.dot(index, value * 100, 'cyan');
  const other = filterIntensity(enabled ? [first, last] : [first, middle, last]).at(-1);
  chart.trace([[2, other * 100], [3.18, other * 100]], 'amber dashed');
  chart.dot(3, other * 100, 'amber');
  for (const [index, id] of ['first', 'middle', 'last'].entries()) get(id + '-value').value = [first, middle, last][index] + '°';
  const percent = value => (100 * value).toFixed(2) + '%';
  writeStats([['After first', percent(readings[1])], ['After middle', enabled ? percent(readings[2]) : 'Bypassed'],
    ['After last', percent(readings.at(-1))]]);
  get('reading').textContent = 'Final intensity ' + percent(readings.at(-1)) +
    (enabled ? '. Bypassing the middle filter gives ' : '. Inserting the middle filter gives ') + percent(other) + '.';
  const optimum = optimalMiddle(first, last);
  get('middle-optimum').textContent = 'Best middle angle: ' + optimum.angle + '° · ' + percent(optimum.intensity) + ' transmitted.';
  });
}
