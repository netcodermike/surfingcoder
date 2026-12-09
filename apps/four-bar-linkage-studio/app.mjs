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

export function fourBar(ground, crank, coupler, rocker, angle, branch = 1) {
  if (![ground, crank, coupler, rocker].every(length => Number.isFinite(length) && length > 0) ||
      !Number.isFinite(angle) || ![-1, 1].includes(branch)) throw RangeError('Use positive link lengths and a known assembly mode.');
  const scale = Math.max(ground, crank, coupler, rocker);
  const [g, c, u, r] = [ground, crank, coupler, rocker].map(length => length / scale);
  const radians = (angle % 360) * Math.PI / 180;
  const pinX = c * Math.cos(radians), pinY = c * Math.sin(radians);
  const crankPin = [pinX * scale, pinY * scale];
  const dx = g - pinX, dy = -pinY;
  const span = Math.hypot(dx, dy);
  const precision = 16 * Number.EPSILON;
  if (span <= precision) return { crankPin, joint: null, state: 'Coincident pivot' };
  if (span > u + r + precision || span < Math.abs(u - r) - precision) {
    return { crankPin, joint: null, state: 'Out of reach' };
  }
  const along = ((u - r) * (u + r) / span + span) / 2;
  const distanceToTangent = Math.min(u + r - span, span - Math.abs(u - r));
  const across = distanceToTangent <= precision ? 0 : Math.sqrt(Math.max(0, (u - along) * (u + along))) * branch;
  const joint = [
    (pinX + along * (dx / span) - across * (dy / span)) * scale,
    (pinY + along * (dy / span) + across * (dx / span)) * scale,
  ];
  return { crankPin, joint, state: Math.abs(across) <= precision ? 'Toggle position' : 'Assembled' };
}

export function rockerPath(lengths, branch) {
  const paths = [];
  let points = [];
  for (let angle = 0; angle <= 360; angle++) {
    const { joint } = fourBar(...lengths, angle, branch);
    if (joint) points.push(joint);
    else if (points.length) { paths.push(points); points = []; }
  }
  if (points.length) paths.push(points);
  return paths;
}

if (typeof document !== 'undefined') {
  const svg = get('plot');
  const angleInput = get('angle');
  let bounds;
  function draw() {
    const lengths = ['ground', 'crank', 'coupler', 'rocker'].map(id => get(id).valueAsNumber);
    const [ground, crank, , rocker] = lengths;
    const angle = angleInput.valueAsNumber;
    const branch = Number(get('assembly').value);
    const { crankPin, joint, state } = fourBar(...lengths, angle, branch);
    const maxRise = Math.max(crank, rocker) * 1.19;
    const requiredWidth = Math.max(ground + 2 * maxRise, maxRise * 2 * 599 / 246);
    const xMin = ground / 2 - requiredWidth / 2, xMax = ground / 2 + requiredWidth / 2;
    const yMax = requiredWidth * 246 / 1198;
    bounds = { xMin, xMax, yMax };
    const chart = plot({ xMin, xMax, yMin: -yMax, yMax,
      xTicks: values(Math.ceil(xMin), Math.floor(xMax), Math.floor(xMax) - Math.ceil(xMin)).filter(number => number % 2 === 0),
      yTicks: [0], xTitle: 'Horizontal position (units)', yTitle: 'Linkage plane' });
    chart.trace(values(0, 360, 96).map(degree => {
      const a = degree * Math.PI / 180;
      return [crank * Math.cos(a), crank * Math.sin(a)];
    }), 'quiet dashed');
    if (get('rocker-path').checked) {
      for (const points of rockerPath(lengths, branch)) chart.trace(points, 'amber dashed rocker-path');
    }
    chart.trace([[0, 0], [ground, 0]], 'quiet dashed');
    chart.trace([[0, 0], crankPin], 'violet');
    chart.dot(0, 0, 'paper');
    chart.dot(ground, 0, 'paper');
    chart.dot(...crankPin, 'violet');
    if (joint) {
      chart.trace([crankPin, joint], 'cyan');
      chart.trace([joint, [ground, 0]], 'amber');
      chart.dot(...joint, 'cyan');
    }
    for (const [index, id] of ['ground', 'crank', 'coupler', 'rocker'].entries()) {
      get(id + '-value').value = lengths[index].toFixed(1);
    }
    get('angle-value').value = angle + '°';
    writeStats([['Crank angle', angle + '°'], ['Assembly', state],
      ['Rocker angle', joint ? Math.round(Math.atan2(joint[1], joint[0] - ground) * 180 / Math.PI) + '°' : '—']]);
    get('reading').textContent = joint ? 'Drag on the plot to turn the crank, or use its angle slider.'
      : 'There is no unique assembled rocker at this crank angle. Turn the crank or adjust link lengths.';
  }
  function move(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix || !bounds) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const x = bounds.xMin + (point.x - 59) * (bounds.xMax - bounds.xMin) / 599;
    const y = bounds.yMax * (1 - 2 * (point.y - 36) / 246);
    if (Math.hypot(x, y) < 0.05) return;
    angleInput.value = (Math.round(Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
    draw();
  }
  svg.classList.add('draggable');
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    svg.setPointerCapture(event.pointerId);
    move(event);
  });
  svg.addEventListener('pointermove', event => {
    if (svg.hasPointerCapture(event.pointerId)) move(event);
  });
  watchControls(draw);
}
