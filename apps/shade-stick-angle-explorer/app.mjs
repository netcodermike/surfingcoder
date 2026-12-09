const radians = angle => angle * Math.PI / 180;

export function measureShadow(height, degrees) {
  if (!Number.isFinite(height) || height < .3 || height > 5 ||
      !Number.isFinite(degrees) || degrees < 6 || degrees > 84) {
    throw new RangeError('Use heights of 0.3–5 m and elevations of 6–84°.');
  }
  const angle = radians(degrees);
  const length = height / Math.tan(angle);
  return { height, degrees, length, ray: Math.hypot(height, length) };
}

export const examples = { mid: [2, 37], low: [2, 15], high: [2, 70] };

export function elevationFromShadow(height, shadow) {
  if (!Number.isFinite(height) || height < .3 || height > 5 || !Number.isFinite(shadow) || shadow <= 0) {
    throw new RangeError('Enter a positive measured shadow and a stick height of 0.3–5 m.');
  }
  return Math.atan2(height, shadow) * 180 / Math.PI;
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const svg = get('plot');
  const meters = value => value.toFixed(2) + ' m';
  function draw(tag, attributes, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    svg.append(node);
    return node;
  }
  const line = (x1, y1, x2, y2, attributes = {}) => draw('line', { x1, y1, x2, y2, ...attributes });
  const label = (x, y, value, attributes = {}) => draw('text', { x, y, 'font-size': 16, ...attributes }, value);

  function render() {
    const result = measureShadow(get('height').valueAsNumber, get('angle').valueAsNumber);
    get('height-value').textContent = meters(result.height);
    get('angle-value').textContent = result.degrees + '°';
    const scale = Math.min(413 / result.length, 196 / result.height);
    const left = 98;
    const ground = 255;
    const upper = ground - scale * result.height;
    const tip = left + scale * result.length;
    const rawStep = 430 / (5 * scale);
    const exponent = 10 ** Math.floor(Math.log10(rawStep));
    const step = [1, 2, 2.5, 5, 10].map(value => value * exponent).find(value => value >= rawStep);
    svg.replaceChildren();
    for (let meter = 0; left + meter * scale <= 545; meter += step) {
      const x = left + meter * scale;
      line(x, 55, x, ground, { class: 'grid' });
      label(x, 282, String(Number(meter.toPrecision(4))), { class: 'muted', 'text-anchor': 'middle', 'font-size': 13 });
    }
    line(40, ground, 558, ground, { class: 'axis' });
    label(555, 282, 'm', { class: 'muted', 'text-anchor': 'end', 'font-size': 13 });
    draw('polygon', { points: left + ',' + ground + ' ' + left + ',' + upper + ' ' + tip + ',' + ground,
      fill: 'var(--warm)', 'fill-opacity': .13 });
    line(left, ground, tip, ground, { stroke: 'var(--secondary)', 'stroke-width': 7, 'stroke-linecap': 'round' });
    line(left, ground, left, upper, { stroke: 'var(--secondary)', 'stroke-width': 5, 'stroke-linecap': 'round' });
    line(left, upper, tip, ground, { stroke: 'var(--accent)', 'stroke-width': 3.5, 'stroke-linecap': 'round', class: 'ray' });
    draw('circle', { cx: left, cy: upper, r: 5.5, fill: 'var(--secondary)' });
    draw('circle', { cx: tip, cy: ground, r: 5.5, fill: 'var(--accent)' });
    const corner = Math.min(12, (tip - left) * .28, (ground - upper) * .3);
    draw('polyline', { points: left + ',' + (ground - corner) + ' ' + (left + corner) + ',' +
      (ground - corner) + ' ' + (left + corner) + ',' + ground, fill: 'none',
    stroke: 'var(--muted)', 'stroke-width': 1 });
    const radius = Math.min(42, (tip - left) * .67);
    const angle = radians(result.degrees);
    const arcX = tip - radius * Math.cos(angle);
    const arcY = ground - radius * Math.sin(angle);
    draw('path', { d: 'M ' + (tip - radius) + ' ' + ground + ' A ' + radius + ' ' + radius +
      ' 0 0 1 ' + arcX + ' ' + arcY, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2 });
    label(tip - (radius + 12) * Math.cos(angle / 2), ground - (radius + 12) * Math.sin(angle / 2),
      result.degrees + '°', { class: 'accent-text angle-label', 'font-weight': 750, 'text-anchor': 'end' });
    label(left - 10, (upper + ground) / 2 + 5, meters(result.height),
      { class: 'secondary-text', 'text-anchor': 'end' });
    line(left, 313, tip, 313, { stroke: 'var(--secondary)', 'stroke-width': 1.5 });
    for (const x of [left, tip]) line(x, 308, x, 318, { stroke: 'var(--secondary)', 'stroke-width': 1.5 });
    label((left + tip) / 2, 339, 'Shadow · ' + meters(result.length),
      { class: 'secondary-text', 'text-anchor': 'middle' });
    const measurements = [['Stick', meters(result.height)], ['Shadow', meters(result.length)],
      ['Light ray segment', meters(result.ray)], ['Elevation', result.degrees + '°']];
    get('stats').replaceChildren(...measurements.map(([key, value]) => {
      const box = document.createElement('div');
      const title = document.createElement('dt');
      const detail = document.createElement('dd');
      title.textContent = key;
      detail.textContent = value;
      box.append(title, detail);
      return box;
    }));
    get('status').textContent = meters(result.height) + ' ÷ tan(' + result.degrees + '°) ≈ ' + meters(result.length);
  }
  const load = () => {
    const values = examples[get('preset').value];
    if (values) {
      get('height').value = values[0];
      get('angle').value = values[1];
    }
    render();
  };
  get('preset').addEventListener('change', load);
  get('measurement-form').addEventListener('submit', event => {
    event.preventDefault();
    const note = get('measurement-note');
    try {
      const angle = elevationFromShadow(get('height').valueAsNumber, get('measured-shadow').valueAsNumber);
      if (angle < 6 || angle > 84) {
        note.textContent = 'Estimated elevation ' + angle.toFixed(1) + '°. The plot spans 6°–84°.';
        return;
      }
      get('angle').value = angle.toFixed(1);
      get('preset').value = 'custom';
      render();
      note.textContent = 'Estimated elevation ' + angle.toFixed(1) + '° from the measured shadow.';
    } catch (error) {
      note.textContent = error.message;
    }
  });
  for (const id of ['height', 'angle']) get(id).addEventListener('input', () => {
    get('preset').value = 'custom';
    render();
  });
  load();
  document.documentElement.dataset.ready = 'true';
}
