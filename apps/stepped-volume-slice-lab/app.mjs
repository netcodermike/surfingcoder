const rules = {
  left: (profile, low) => profile(low),
  middle: (profile, low, high) => profile((low + high) / 2),
  right: (profile, low, high) => profile(high),
  trapezoid: (profile, low, high) => (profile(low) + profile(high)) / 2,
};
const solids = {
  cone: { profile: t => t * t, factor: 1 / 3 },
  sphere: { profile: t => 4 * t * (1 - t), factor: 2 / 3 },
  paraboloid: { profile: t => t, factor: .5 },
};

export function volumeSlices(shape, radius, height, count, rule) {
  if (!Object.hasOwn(solids, shape) || !Object.hasOwn(rules, rule) ||
      !Number.isFinite(radius) || radius < 1 || radius > 30 ||
      (shape !== 'sphere' && (!Number.isFinite(height) || height < 1 || height > 60)) ||
      !Number.isInteger(count) || count < 2 || count > 30) throw new RangeError('Choose valid dimensions, a slice count, and a sample rule.');
  const usedHeight = shape === 'sphere' ? 2 * radius : height;
  const { profile, factor } = solids[shape];
  const thickness = usedHeight / count;
  const slices = Array.from({ length: count }, (_, index) => {
    const bottom = index / count;
    const top = (index + 1) / count;
    return { bottom, top, radius: radius * Math.sqrt(rules[rule](profile, bottom, top)) };
  });
  const estimate = Math.PI * thickness * slices.reduce((sum, item) => sum + item.radius ** 2, 0);
  const exact = Math.PI * radius ** 2 * usedHeight * factor;
  function radiusAt(fraction) {
    if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) throw new RangeError('Choose a profile position from 0 to 1.');
    return radius * Math.sqrt(profile(fraction));
  }
  return { height: usedHeight, estimate, exact, difference: estimate - exact, slices, radiusAt };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const namespace = 'http://www.w3.org/2000/svg';
  const center = 292;
  const x = ratio => ratio * 142;
  const y = fraction => 300 - fraction * 220;
  const heightField = get('height');
  let freeHeight = heightField.value;
  function svg(tag, attributes, label) {
    const node = document.createElementNS(namespace, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    plot.append(node);
    return node;
  }
  function line(x1, y1, x2, y2, additional = {}) {
    svg('line', { x1, y1, x2, y2, stroke: 'var(--line)', ...additional });
  }
  function draw() {
    const shape = get('solid').value;
    const radius = get('radius').valueAsNumber;
    const count = Number(get('slices').value);
    if (shape === 'sphere') {
      if (!heightField.disabled) freeHeight = heightField.value;
      if (Number.isFinite(radius)) heightField.value = 2 * radius;
    } else if (heightField.disabled) {
      heightField.value = freeHeight;
    }
    heightField.disabled = shape === 'sphere';
    get('slice-count').textContent = count;
    plot.replaceChildren();
    const output = get('stats');
    output.replaceChildren();
    let result;
    try {
      result = volumeSlices(shape, radius, heightField.valueAsNumber, count, get('rule').value);
    } catch (error) {
      get('status').textContent = error.message;
      return;
    }
    for (let i = 0; i <= 4; i++) {
      const position = i / 4;
      line(76, y(position), 512, y(position), { 'stroke-dasharray': '3 4' });
      svg('text', { x: 61, y: y(position) + 5, 'text-anchor': 'end', class: 'muted', 'font-size': 15 },
        Number((result.height * position).toFixed(2)));
    }
    line(76, y(0), 76, y(1), { stroke: 'var(--muted)', 'stroke-width': 1.5 });
    for (const item of result.slices) {
      const width = x(item.radius / radius);
      const depth = Math.max(.4, width * .15);
      const top = y(item.top), bottom = y(item.bottom);
      svg('path', { d: 'M ' + (center - width) + ' ' + top + ' V ' + bottom + ' A ' + Math.max(.1, width) + ' ' +
        depth + ' 0 0 0 ' + (center + width) + ' ' + bottom + ' V ' + top + ' Z',
      fill: 'var(--secondary)', 'fill-opacity': .26, stroke: 'var(--secondary)', 'stroke-opacity': .48, class: 'slice' });
      if (width > 1) svg('ellipse', { cx: center, cy: top, rx: width, ry: depth,
        fill: 'var(--panel)', 'fill-opacity': .55, stroke: 'var(--secondary)', 'stroke-opacity': .58 });
    }
    for (const side of [-1, 1]) {
      const points = Array.from({ length: 65 }, (_, i) => {
        const fraction = i / 64;
        return [center + side * x(result.radiusAt(fraction) / radius), y(fraction)].join(',');
      }).join(' ');
      svg('polyline', { points, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.2 });
    }
    svg('text', { x: 101, y: 42, class: 'accent-text', 'font-size': 16 }, 'Exact profile');
    svg('text', { x: 351, y: 42, class: 'secondary-text', 'font-size': 16 }, count + ' circular slices');
    const relative = result.difference / result.exact * 100;
    const roundedPercent = Math.abs(relative) < .005 ? 0 : relative;
    const percent = (roundedPercent > 0 ? '+' : '') + roundedPercent.toFixed(2) + '%';
    const significant = value => Number(value.toFixed(3));
    output.innerHTML = '<div><dt>Slice estimate</dt><dd>' + significant(result.estimate) + '</dd></div><div><dt>Exact volume</dt><dd>' +
      significant(result.exact) + '</dd></div><div><dt>Signed error</dt><dd>' + percent + '</dd></div>';
    get('status').textContent = 'Volumes are in cubic units. The plotted vertical span is ' + result.height + ' units.';
  }
  for (const field of ['solid', 'radius', 'height', 'slices', 'rule']) get(field).addEventListener('input', draw);
  draw();
  document.documentElement.dataset.ready = 'true';
}
