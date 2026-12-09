export function traceMirror(width, depth, count, tilt = 0) {
  if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 0 || depth <= 0 ||
      !Number.isInteger(count) || count < 2 || count > 100) {
    throw new RangeError('Use a positive width and depth and a whole ray count from 2 to 100.');
  }
  if (!Number.isFinite(tilt) || Math.abs(tilt) > 45) throw new RangeError('Use an incident tilt from −45° to 45°.');
  const ratio = width / depth;
  const product = width * ratio;
  const focus = !Number.isFinite(ratio) ? (width * (width / 16)) / depth
    : Number.isFinite(product) ? product / 16 : (width / 16) * ratio;
  if (!(focus > 0) || !Number.isFinite(focus)) throw new RangeError('The focal distance is outside numerical range.');
  const angle = tilt * Math.PI / 180;
  const incoming = [Math.sin(angle), -Math.cos(angle)];
  const scale = Math.max(width, depth);
  const rays = Array.from({ length: count }, (_, index) => {
    const offset = .44 * (2 * index / (count - 1) - 1);
    const x = width * offset;
    const y = depth * (4 * offset ** 2);
    const nx = -8 * offset * (depth / scale);
    const ny = width / scale;
    const norm = Math.hypot(nx, ny);
    const normal = [nx / norm, ny / norm];
    const twiceProjection = 2 * (incoming[0] * normal[0] + incoming[1] * normal[1]);
    return { x, y, direction: incoming.map((value, axis) => value - twiceProjection * normal[axis]) };
  });
  return { focus, rays, rim: [-width / 2, width / 2] };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const inputs = ['width', 'depth', 'rays'];
  const ns = 'http://www.w3.org/2000/svg';
  function draw(tag, attrs, text) {
    const element = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    if (text !== undefined) element.textContent = text;
    plot.append(element);
    return element;
  }
  const format = value => value.toFixed(2);
  function render() {
    const [width, depth, count] = inputs.map(id => get(id).valueAsNumber);
    const tilt = get('tilt').valueAsNumber;
    const { focus, rays, rim } = traceMirror(width, depth, count, tilt);
    get('tilt-value').textContent = tilt + '°';
    for (const [id, value] of inputs.map((id, index) => [id, [width, depth, count][index]])) {
      get(id + '-value').textContent = id === 'rays' ? String(value) : format(value);
    }
    plot.replaceChildren();
    const highest = Math.max(depth, focus) + Math.max(1.2, Math.min(2.6, focus * .18));
    const scale = Math.min(455 / width, 230 / highest);
    const pixel = ([x, y]) => [300 + scale * x, 300 - scale * y];
    const line = (a, b, attrs) => {
      const [x1, y1] = pixel(a);
      const [x2, y2] = pixel(b);
      return draw('line', { x1, y1, x2, y2, ...attrs });
    };
    const mirror = x => depth * (2 * x / width) ** 2;
    const halfGridWidth = 243 / scale;
    const unit = Math.max(1, Math.ceil(highest / 6));
    for (let y = 0; y <= highest; y += unit) {
      line([-halfGridWidth, y], [halfGridWidth, y], { class: y === 0 ? 'axis' : 'grid' });
      draw('text', { x: 46, y: pixel([0, y])[1] + 4, 'text-anchor': 'end', class: 'muted', 'font-size': 12 }, y);
    }
    line([0, 0], [0, highest], { class: 'grid', 'stroke-dasharray': '4 5' });
    for (let x = Math.ceil(-halfGridWidth / 2) * 2; x <= halfGridWidth; x += 2) {
      const sx = pixel([x, 0])[0];
      draw('line', { x1: sx, x2: sx, y1: 300, y2: 306, stroke: 'var(--muted)' });
      draw('text', { x: sx, y: 323, 'text-anchor': 'middle', class: 'muted', 'font-size': 12 }, x);
    }
    draw('text', { x: 300, y: 346, 'text-anchor': 'middle', class: 'muted', 'font-size': 13 }, 'Rim direction · model units');
    for (const ray of rays) {
      const entry = [ray.x, ray.y];
      const sourceX = ray.x - (highest - ray.y) * Math.tan(tilt * Math.PI / 180);
      line([sourceX, highest], entry, { stroke: 'var(--secondary)', 'stroke-width': 1.7, opacity: .72, class: 'incoming-ray' });
      const [sx, sy] = pixel([(sourceX + ray.x) / 2, (highest + ray.y) / 2]);
      draw('path', { d: 'M ' + (sx - 3) + ' ' + (sy - 4) + ' l 3 4 3 -4', stroke: 'var(--secondary)', fill: 'none',
        transform: 'rotate(' + (-tilt) + ' ' + sx + ' ' + sy + ')' });
      const reflectedLength = tilt === 0 ? Math.hypot(ray.x, focus - ray.y) : Math.max(highest, width / 2);
      line(entry, [ray.x + ray.direction[0] * reflectedLength, ray.y + ray.direction[1] * reflectedLength],
        { stroke: 'var(--accent)', 'stroke-width': 2, opacity: .83 });
    }
    const arc = Array.from({ length: 101 }, (_, i) => {
      const x = rim[0] + width * i / 100;
      return pixel([x, mirror(x)]).join(',');
    }).join(' ');
    draw('polyline', { points: arc, fill: 'none', stroke: 'var(--text)', 'stroke-width': 3.5 });
    const [fx, fy] = pixel([0, focus]);
    if (get('guide').checked) {
      line([0, 0], [0, focus], { stroke: 'var(--accent)', opacity: .7, 'stroke-dasharray': '5 5' }).classList.add('focus-guide');
    }
    draw('circle', { cx: fx, cy: fy, r: 5, fill: 'var(--accent)', stroke: 'var(--plot)', 'stroke-width': 1.5 });
    draw('text', { x: fx + 10, y: fy - 10, class: 'accent-text', 'font-size': 15, 'font-weight': 750 }, tilt === 0 ? 'Focus' : 'On-axis focus');
    draw('text', { x: 58, y: 28, class: 'secondary-text', 'font-size': 13 }, 'Incoming');
    draw('text', { x: 137, y: 28, class: 'accent-text', 'font-size': 13 }, 'Reflected');
    const stats = get('stats');
    stats.replaceChildren(...[['Focus height', format(focus)], ['Rim width', format(width)], ['Rim depth', format(depth)]].map(([label, value]) => {
      const wrapper = document.createElement('div');
      for (const [tag, content] of [['dt', label], ['dd', value]]) {
        const node = document.createElement(tag);
        node.textContent = content;
        wrapper.append(node);
      }
      return wrapper;
    }));
    get('status').textContent = tilt === 0
      ? count + ' parallel rays meet ' + format(focus) + ' units above the mirror vertex.'
      : 'Off-axis rays tilt ' + tilt + '°. Their reflections spread instead of meeting at the marked on-axis focus.';
  }
  for (const input of [...inputs, 'guide', 'tilt']) get(input).addEventListener('input', render);
  render();
  document.documentElement.dataset.ready = 'true';
}
