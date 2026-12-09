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

const stacks = {
  steps: [
    [1, 2, 3, 3],
    [1, 2, 2, 3],
    [1, 1, 2, 2],
  ],
  bridge: [
    [3, 0, 0, 3],
    [3, 1, 1, 3],
    [1, 1, 1, 1],
  ],
  elbow: [
    [2, 2, 2, 2],
    [2, 1, 0, 0],
    [2, 1, 1, 0],
  ],
};

export function obliquePoint([x, y, z], angle, ratio) {
  const radians = angle * Math.PI / 180;
  return [x + ratio * z * Math.cos(radians), y + ratio * z * Math.sin(radians)];
}

export function stackCells(profile, bridge = false) {
  const cells = profile.flatMap((row, z) => row.flatMap((height, x) =>
    Array.from({ length: height }, (_, y) => [x, y, z])));
  if (bridge) cells.push([1, 2, 0], [2, 2, 0], [1, 2, 1], [2, 2, 1]);
  return [...new Map(cells.map(cell => [cell.join(','), cell])).values()];
}

export function visibleFaces(cells) {
  const space = new Map(cells.map(cell => [cell.join(','), cell]));
  const faces = [];
  const order = [...space.values()].sort((a, b) => b[2] - a[2] || a[1] - b[1] || a[0] - b[0]);
  for (const [x, y, z] of order) {
    const right = x + 1;
    const top = y + 1;
    const far = z + 1;
    if (!space.has([x, top, z].join(','))) {
      faces.push({ side: 'top', corners: [[x, top, z], [right, top, z], [right, top, far], [x, top, far]] });
    }
    if (!space.has([right, y, z].join(','))) {
      faces.push({ side: 'right', corners: [[right, y, z], [right, y, far], [right, top, far], [right, top, z]] });
    }
    if (!space.has([x, y, z - 1].join(','))) {
      faces.push({ side: 'front', corners: [[x, y, z], [right, y, z], [right, top, z], [x, top, z]] });
    }
  }
  return faces;
}

if (typeof document !== 'undefined') {
  const plot = element('plot');
  const ids = ['stack', 'angle', 'depth', 'faces'];
  const faceColor = { front: 'var(--accent)', top: 'var(--warm)', right: 'var(--secondary)' };
  const tint = { front: 32, top: 61, right: 44 };
  const fixed = value => value.toFixed(2);

  function update() {
    const stack = element('stack').value;
    const angle = element('angle').valueAsNumber;
    const ratio = element('depth').valueAsNumber;
    const faceFilter = element('faces').value;
    element('angle-value').value = angle + '°';
    element('depth-value').value = fixed(ratio) + '×';
    const cells = stackCells(stacks[stack], stack === 'bridge');
    const [xUnit, yUnit] = obliquePoint([0, 0, 1], angle, ratio);
    const project = point => {
      const [x, y] = obliquePoint(point, angle, ratio);
      return [165 + 51 * x, 320 - 51 * y];
    };

    plot.replaceChildren();
    for (let tick = 25; tick < 600; tick += 25) {
      svg(plot, 'line', { x1: tick, y1: 0, x2: tick, y2: 350, class: 'grid', opacity: .45 });
    }
    for (let tick = 20; tick < 360; tick += 25) {
      svg(plot, 'line', { x1: 0, y1: tick, x2: 600, y2: tick, class: 'grid', opacity: .45 });
    }
    for (const { side, corners } of visibleFaces(cells)) {
      if (side !== 'front' && ratio === 0) continue;
      if (faceFilter !== 'all' && faceFilter !== side) continue;
      const points = corners.map(project).map(pair => pair.join(',')).join(' ');
      svg(plot, 'polygon', {
        points, class: 'block-face ' + side,
        fill: 'color-mix(in srgb, ' + faceColor[side] + ' ' + tint[side] + '%, var(--plot))',
        stroke: faceColor[side], 'stroke-width': 1.35, 'stroke-linejoin': 'round',
      });
    }

    const [axisX, axisY] = [42, 319];
    const axis = (x, y, label, color) => {
      svg(plot, 'line', { x1: axisX, y1: axisY, x2: x, y2: y, stroke: color, 'stroke-width': 2.5 });
      svg(plot, 'text', { x: x + 7, y: y + 1, 'font-size': 18, 'font-weight': 700 }, label);
    };
    axis(axisX + 51, axisY, 'x', 'var(--accent)');
    axis(axisX, axisY - 51, 'y', 'var(--warm)');
    if (ratio > 0) axis(axisX + 51 * xUnit, axisY - 51 * yUnit, 'z', 'var(--secondary)');
    svg(plot, 'circle', { cx: axisX, cy: axisY, r: 3.5, fill: 'var(--text)' });

    stats([['Blocks', String(cells.length)], ['Depth offset · x', fixed(xUnit) + ' units'], ['Depth offset · y', fixed(yUnit) + ' units']]);
    element('status').textContent = ratio === 0 && ['top', 'right'].includes(faceFilter) ?
      'At zero depth, the selected faces have no visible area.' :
      ratio === 0 ? 'Zero depth scale shows the front elevation.' :
      'Front faces keep their dimensions. The depth direction uses a ' + fixed(ratio) + '× scale at ' + angle + '°.';
  }

  function setPreset(ratio) {
    element('angle').value = 45;
    element('depth').value = ratio;
    update();
  }
  element('cabinet').addEventListener('click', () => setPreset(.5));
  element('cavalier').addEventListener('click', () => setPreset(1));
  connect(update, ids);
  update();
  ready();
}
