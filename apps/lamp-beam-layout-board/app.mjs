const radians = degrees => degrees * Math.PI / 180;
const width = 6;
const height = 3.6;
const defaults = [
  { x: 1.65, y: 2.42, height: 2.5, angle: 51, tilt: 15, bearing: 345 },
  { x: 3.18, y: 2.65, height: 2.4, angle: 56, tilt: 17, bearing: 266 },
  { x: 4.65, y: 1.15, height: 2.4, angle: 48, tilt: 15, bearing: 153 },
];

function beamSource(lamp) {
  if (!lamp || !['x', 'y', 'height', 'angle', 'tilt', 'bearing'].every(key => Number.isFinite(lamp[key])) ||
      lamp.height <= 0 || lamp.height > 100 || lamp.angle <= 0 || lamp.angle >= 180 || lamp.tilt < 0 || lamp.tilt >= 90)
    throw new RangeError('Use a finite lamp position, positive height, full angle between 0° and 180°, and tilt below 90°.');
  const half = radians(lamp.angle / 2);
  const tilt = radians(lamp.tilt);
  const bearing = radians(lamp.bearing % 360);
  return { cosHalf: Math.cos(half), sinHalf: Math.sin(half), sin: Math.sin(tilt), cos: Math.cos(tilt),
    east: Math.cos(bearing), north: Math.sin(bearing) };
}

export function footprint(lamp) {
  const { cosHalf, sinHalf, sin, cos, east, north } = beamSource(lamp);
  const alongTerm = cosHalf ** 2 - sin ** 2;
  if (alongTerm < 1e-10) return null;
  const displacement = lamp.height * sin * cos / alongTerm;
  const level = lamp.height ** 2 * cosHalf ** 2 * sinHalf ** 2 / alongTerm;
  return { x: lamp.x + displacement * east, y: lamp.y + displacement * north,
    major: Math.sqrt(level / alongTerm), minor: Math.sqrt(level) / cosHalf };
}

function beamContains(lamp, beam, x, y) {
  const east = x - lamp.x;
  const north = y - lamp.y;
  const forward = (east * beam.east + north * beam.north) * beam.sin + lamp.height * beam.cos;
  return forward >= 0 && forward >= beam.cosHalf * Math.hypot(east, north, lamp.height) - 1e-12;
}

export function scanCoverage(lamps, columns = 90, rows = 54) {
  if (!Array.isArray(lamps) || lamps.length > 8 || !Number.isInteger(columns) || !Number.isInteger(rows) ||
      columns < 1 || rows < 1 || columns > 250 || rows > 250) throw new RangeError('Choose a supported sampling grid.');
  const beams = Array.from(lamps, beamSource);
  const masks = new Uint8Array(columns * rows);
  let covered = 0;
  let overlap = 0;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const x = (i + .5) * width / columns;
      const y = (j + .5) * height / rows;
      let hits = 0;
      let mask = 0;
      for (let k = 0; k < beams.length; k += 1) {
        if (!beamContains(lamps[k], beams[k], x, y)) continue;
        hits += 1;
        mask |= 1 << k;
      }
      masks[j * columns + i] = mask;
      if (hits > 0) covered += 1;
      if (hits > 1) overlap += 1;
    }
  }
  return { masks, columns, rows, covered: covered / masks.length, overlap: overlap / masks.length };
}

function init() {
  const byId = id => document.getElementById(id);
  const svg = byId('plot');
  const ns = 'http://www.w3.org/2000/svg';
  const options = ['height', 'angle', 'tilt', 'bearing'];
  const color = ['var(--mint)', 'var(--violet)', 'var(--gold)'];
  const legends = ['Mint', 'Violet', 'Amber'];
  let lamps = defaults.map(item => ({ ...item }));
  const px = x => 60 + x * 100;
  const py = y => 380 - y * 100;

  function node(name, attrs, value, parent = svg) {
    const element = document.createElementNS(ns, name);
    for (const [key, attr] of Object.entries(attrs)) element.setAttribute(key, attr);
    if (value !== undefined) element.textContent = value;
    parent.append(element);
    return element;
  }

  function updateValues() {
    const lamp = lamps[Number(byId('lamp').value)];
    for (const key of options) {
      byId(key).value = lamp[key];
      byId(key + '-value').textContent = key === 'height' ? lamp[key].toFixed(1) + ' m' : lamp[key] + '°';
    }
  }

  function draw() {
    const active = Number(byId('lamp').value);
    const scan = scanCoverage(lamps);
    svg.replaceChildren();
    const clip = node('clipPath', { id: 'table-region' });
    node('rect', { x: 60, y: 20, width: 600, height: 360, rx: 8 }, undefined, clip);
    for (let x = 0; x <= width; x += .5) {
      node('line', { class: 'grid', x1: px(x), x2: px(x), y1: 20, y2: 380 });
      if (Number.isInteger(x)) node('text', { x: px(x), y: 400, 'text-anchor': 'middle', 'font-size': 14, class: 'label' }, x + ' m');
    }
    for (let y = 0; y <= height; y += .5) {
      node('line', { class: 'grid', x1: 60, x2: 660, y1: py(y), y2: py(y) });
      if (Number.isInteger(y)) node('text', { x: 49, y: py(y) + 5, 'text-anchor': 'end', 'font-size': 14, class: 'label' }, y + ' m');
    }
    const shapes = node('g', { 'clip-path': 'url(#table-region)' });
    lamps.forEach((lamp, index) => {
      const shape = footprint(lamp);
      if (shape) {
        node('ellipse', {
          cx: px(shape.x), cy: py(shape.y), rx: shape.major * 100, ry: shape.minor * 100,
          transform: 'rotate(' + -lamp.bearing + ',' + px(shape.x) + ',' + py(shape.y) + ')',
          stroke: color[index], 'stroke-width': index === active ? 3.3 : 2.2,
          fill: color[index], 'fill-opacity': index === active ? .29 : .18,
        }, undefined, shapes);
      } else {
        const squares = [];
        const w = 600 / scan.columns;
        const h = 360 / scan.rows;
        for (let j = 0; j < scan.rows; j += 1) {
          for (let i = 0; i < scan.columns; i += 1) {
            if (!(scan.masks[j * scan.columns + i] & (1 << index))) continue;
            squares.push('M' + (60 + i * w) + ',' + (380 - (j + 1) * h) + 'h' + w + 'v' + h + 'h-' + w + 'Z');
          }
        }
        node('path', { d: squares.join(''), fill: color[index], 'fill-opacity': .26 }, undefined, shapes);
      }
      const angle = radians(lamp.bearing);
      const offset = lamp.height * Math.tan(radians(lamp.tilt));
      node('line', {
        x1: px(lamp.x), y1: py(lamp.y), x2: px(lamp.x + offset * Math.cos(angle)), y2: py(lamp.y + offset * Math.sin(angle)),
        stroke: color[index], 'stroke-dasharray': '5 4', 'stroke-width': 2,
      }, undefined, shapes);
      node('circle', { cx: px(lamp.x), cy: py(lamp.y), r: 7, fill: color[index], stroke: 'var(--surface)', 'stroke-width': 2 });
      node('text', { x: px(lamp.x) + 12, y: py(lamp.y) - 9, 'font-size': 16 }, legends[index]);
    });
    if (byId('highlight-overlap').checked) {
      const cells = [];
      const w = 600 / scan.columns, h = 360 / scan.rows;
      for (const [index, mask] of scan.masks.entries()) {
        if (!(mask & (mask - 1))) continue;
        const x = index % scan.columns, y = Math.floor(index / scan.columns);
        cells.push('M' + (60 + x * w) + ',' + (380 - (y + 1) * h) + 'h' + (w + .1) + 'v' + (h + .1) + 'h-' + (w + .1) + 'Z');
      }
      node('path', { class: 'overlap-overlay', d: cells.join(''), fill: 'var(--gold)', 'fill-opacity': .53 }, undefined, shapes);
    }
    node('rect', { x: 60, y: 20, width: 600, height: 360, rx: 8, fill: 'none', class: 'outline' });
    const stats = byId('stats');
    stats.replaceChildren();
    for (const [label, value] of [['Surface', '21.6 m²'], ['Any beam', (scan.covered * 100).toFixed(1) + '%'],
      ['Beam overlap', (scan.overlap * 100).toFixed(1) + '%'], ['Unlit', ((1 - scan.covered) * 100).toFixed(1) + '%']]) {
      const entry = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      entry.append(term, detail);
      stats.append(entry);
    }
    const selected = footprint(lamps[active]);
    byId('status').textContent = selected
      ? legends[active] + ' footprint · ' + (2 * selected.major).toFixed(2) + ' m × ' + (2 * selected.minor).toFixed(2) + ' m.'
      : legends[active] + ' footprint opens beyond the work surface at this tilt. Shading shows the part inside the work surface.';
  }

  byId('lamp').addEventListener('change', () => { updateValues(); draw(); });
  byId('highlight-overlap').addEventListener('change', draw);
  for (const key of options) {
    byId(key).addEventListener('input', event => {
      lamps[Number(byId('lamp').value)][key] = event.target.valueAsNumber;
      updateValues();
      draw();
    });
  }
  byId('reset').addEventListener('click', () => { lamps = defaults.map(item => ({ ...item })); updateValues(); draw(); });
  updateValues();
  draw();
}

if (typeof document !== 'undefined') {
  init();
  document.documentElement.dataset.ready = 'true';
}
