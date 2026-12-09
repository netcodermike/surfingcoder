const radians = angle => angle * Math.PI / 180;
const direction = bearing => [Math.sin(radians(bearing)), Math.cos(radians(bearing))];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const difference = (a, b) => [a[0] - b[0], a[1] - b[1]];
const epsilon = 1e-9;
const bounds = [-10, 0, 10, 14];

export function intersectRays(first, second) {
  const a = direction(first.bearing);
  const b = direction(second.bearing);
  const det = cross(a, b);
  const angle = Math.atan2(Math.abs(det), Math.abs(a[0] * b[0] + a[1] * b[1])) * 180 / Math.PI;
  const delta = difference(second.position, first.position);
  if (Math.hypot(...delta) < epsilon) return { state: 'coincident', angle, point: null };
  if (Math.abs(det) < epsilon) return { state: 'parallel', angle, point: null };
  const alongA = cross(delta, b) / det;
  const alongB = cross(delta, a) / det;
  if (alongA < -epsilon || alongB < -epsilon) return { state: 'behind', angle, point: null };
  return {
    state: 'fixed', angle,
    point: [first.position[0] + a[0] * alongA, first.position[1] + a[1] * alongA],
  };
}

function cut(polygon, distance) {
  const clipped = [];
  for (let index = 0; index < polygon.length; index++) {
    const from = polygon[index];
    const to = polygon[(index + 1) % polygon.length];
    const a = distance(from);
    const b = distance(to);
    const fromInside = a >= -epsilon;
    const toInside = b >= -epsilon;
    if (fromInside) clipped.push(from);
    if (fromInside !== toInside) {
      const ratio = Math.min(1, Math.max(0, a / (a - b)));
      clipped.push(from.map((value, axis) => value + ratio * (to[axis] - value)));
    }
  }
  return clipped;
}

export function clipBearing(polygon, sensor, error) {
  const min = direction(sensor.bearing - error);
  const max = direction(sensor.bearing + error);
  const low = cut(polygon, point => -cross(min, difference(point, sensor.position)));
  const high = cut(low, point => cross(max, difference(point, sensor.position)));
  return cut(high, point => {
    const relative = difference(point, sensor.position);
    const axis = direction(sensor.bearing);
    return relative[0] * axis[0] + relative[1] * axis[1];
  });
}

export function area(polygon) {
  return Math.abs(polygon.reduce((sum, point, index) => (
    sum + cross(point, polygon[(index + 1) % polygon.length])
  ), 0) / 2);
}

export function bearingDemo(left, right, first, second, error, otherError = error) {
  if (![left, right, first, second, error, otherError].every(Number.isFinite) ||
      left < -9 || left > 1 || right < -1 || right > 9 ||
      Math.abs(first) > 70 || Math.abs(second) > 70 || error < 0 || error > 15 || otherError < 0 || otherError > 15) {
    throw new RangeError('Coordinates or bearings are outside the classroom grid.');
  }
  const sensors = [{ position: [left, 0], bearing: first }, { position: [right, 0], bearing: second }];
  const window = [[bounds[0], bounds[1]], [bounds[2], bounds[1]], [bounds[2], bounds[3]], [bounds[0], bounds[3]]];
  const ranges = sensors.map((sensor, index) => clipBearing(window, sensor, index === 0 ? error : otherError));
  const overlap = clipBearing(ranges[0], sensors[1], otherError);
  const fix = intersectRays(...sensors);
  return { sensors, ranges, overlap, overlapArea: area(overlap), ...fix };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const fields = ['left', 'right', 'first', 'second', 'error'];
  const colors = ['#9dbbff', '#7de5be'];
  const NS = 'http://www.w3.org/2000/svg';
  const project = ([x, y]) => [330 + x * 25, 426 - y * 25];
  function draw(tag, attributes, content) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (content !== undefined) node.textContent = content;
    plot.append(node);
    return node;
  }
  function polygon(points, color, opacity, klass) {
    if (points.length > 2 && area(points) > epsilon) draw('polygon', {
      points: points.map(point => project(point).join(',')).join(' '), fill: color, opacity, class: klass,
    });
  }
  function line(from, to, attributes) {
    draw('line', { x1: from[0], y1: from[1], x2: to[0], y2: to[1], ...attributes });
  }
  function render() {
    const values = fields.map(key => get(key).valueAsNumber);
    fields.forEach((key, index) => {
      get(key + '-value').textContent = values[index] + (index < 2 ? ' units' : '°');
    });
    const distinct = get('split-error').checked;
    const otherError = distinct ? get('other-error').valueAsNumber : values[4];
    get('other-error').disabled = !distinct;
    get('other-error-value').textContent = otherError + '°';
    const data = bearingDemo(...values, otherError);
    plot.replaceChildren();
    const bottom = project([0, 0])[1];
    for (let x = -10; x <= 10; x += 2) {
      line(project([x, 0]), project([x, 14]), { class: 'geo-grid' });
      draw('text', { x: project([x, 0])[0], y: bottom + 18, 'font-size': 12, 'text-anchor': 'middle', class: 'muted-text' }, x);
    }
    for (let y = 0; y <= 14; y += 2) {
      line(project([-10, y]), project([10, y]), { class: y === 0 ? 'axis' : 'geo-grid' });
      draw('text', { x: 68, y: project([0, y])[1] + 4, 'font-size': 12, 'text-anchor': 'end', class: 'muted-text' }, y);
    }
    draw('text', { x: 80, y: 38, 'font-size': 13, class: 'muted-text' }, 'FORWARD DISTANCE');
    draw('text', { x: 578, y: bottom + 34, 'font-size': 12, 'text-anchor': 'end', class: 'muted-text' }, 'BASELINE POSITION');
    data.ranges.forEach((points, index) => polygon(points, colors[index], .19, 'bearing-range'));
    polygon(data.overlap, '#e9b77a', .62, 'overlap-region');
    data.sensors.forEach((sensor, index) => {
      const [a, b] = direction(sensor.bearing);
      const t = Math.min(14 / b, a > epsilon ? (10 - sensor.position[0]) / a : a < -epsilon ? (-10 - sensor.position[0]) / a : Infinity);
      const center = project(sensor.position);
      line(center, project([sensor.position[0] + a * t, b * t]), { stroke: colors[index], 'stroke-width': 2, class: 'bearing-ray' });
      draw('circle', { cx: center[0], cy: center[1], r: 7, fill: colors[index], stroke: 'var(--inset)', 'stroke-width': 2 });
      draw('text', { x: center[0], y: center[1] - 12, 'font-size': 15, 'text-anchor': 'middle', 'font-weight': 700 }, index ? 'B' : 'A');
    });
    const visible = data.point && data.point[0] >= -10 && data.point[0] <= 10 && data.point[1] >= 0 && data.point[1] <= 14;
    if (visible) {
      const [cx, cy] = project(data.point);
      draw('circle', { cx, cy, r: 8, fill: '#ffdbad', stroke: 'var(--inset)', 'stroke-width': 2, class: 'estimated-intersection' });
    }
    const metrics = [
      ['Nominal fix', data.point ? '(' + data.point.map(value => (Math.abs(value) < epsilon ? 0 : value).toFixed(2)).join(', ') + ')' : 'None'],
      ['Crossing angle', data.angle.toFixed(1) + '°'],
      ['Overlap in view', data.overlapArea.toFixed(2) + ' units²'],
    ];
    get('stats').replaceChildren(...metrics.map(([label, value]) => {
      const item = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = value;
      item.append(dt, dd);
      return item;
    }));
    get('status').textContent = {
      fixed: visible ? 'Gold marks the overlapping bearing ranges. The dot is the nominal fix.'
        : 'The nominal fix is beyond the plotted window.',
      parallel: 'Parallel rays have no unique intersection.',
      behind: 'The infinite lines cross behind a sensor. There is no forward ray fix.',
      coincident: 'Place the sensors at different positions to create a baseline.',
    }[data.state];
  }
  fields.forEach(key => get(key).addEventListener('input', render));
  get('split-error').addEventListener('change', render);
  get('other-error').addEventListener('input', render);
  get('reset').addEventListener('click', () => {
    fields.forEach((key, index) => { get(key).value = [-6, 6, 37, -37, 5][index]; });
    get('split-error').checked = false;
    get('other-error').value = 5;
    render();
  });
  render();
  document.documentElement.dataset.ready = 'true';
}
