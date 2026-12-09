import { depthAt } from './model.mjs';

const intervals = 60;
const canvases = new WeakMap();
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rgb = channels => `rgb(${channels.map(Math.round).join(' ')})`;
const mix = (from, to, amount) => from.map((value, index) => value + (to[index] - value) * amount);
const colors = {
  trough: [36, 104, 156], surface: [41, 151, 165], crest: [111, 224, 201],
  deepBed: [70, 49, 88], shallowBed: [153, 109, 126], gauge: '#ffd1a1',
  rim: '#73918e', floor: '#cba4ce', label: '#e9dfed',
};

function surfaceContext(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return null;
  const dpr = clamp(globalThis.devicePixelRatio || 1, 1, 2);
  const pixelsWide = Math.round(width * dpr);
  const pixelsHigh = Math.round(height * dpr);
  if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
  if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
  let context = canvases.get(canvas);
  if (!context) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    context = { ctx, elevation: new Float64Array(intervals + 1), depths: new Float64Array(intervals + 1) };
    canvases.set(canvas, context);
  }
  const { ctx } = context;
  ctx.setTransform(pixelsWide / width, 0, 0, pixelsHigh / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ...context, width, height };
}

function polygon(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) ctx.lineTo(...points[index]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, points, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) ctx.lineTo(...points[index]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function label(ctx, text, x, y, color, width, height) {
  const half = ctx.measureText(text).width / 2 + 3;
  const px = clamp(x, half, width - half);
  const py = clamp(y, 10, height - 12);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#181424';
  ctx.strokeText(text, px, py);
  ctx.fillStyle = color;
  ctx.fillText(text, px, py);
}

function dimension(ctx, a, b, offset, text, width, height) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const normal = Math.hypot(dx, dy);
  if (normal < 1) return;
  const ux = -dy / normal;
  const uy = dx / normal;
  const shift = (point, amount) => [point[0] + ux * amount, point[1] + uy * amount];
  const start = shift(a, offset);
  const end = shift(b, offset);
  stroke(ctx, [start, end], '#a9a1b2');
  stroke(ctx, [shift(start, -3), shift(start, 3)], '#a9a1b2');
  stroke(ctx, [shift(end, -3), shift(end, 3)], '#a9a1b2');
  const [tx, ty] = shift([(start[0] + end[0]) / 2, (start[1] + end[1]) / 2], Math.sign(offset) * 9);
  label(ctx, text, tx, ty, colors.label, width, height);
}

export function drawBasin3d(canvas, basin, widthMetres, azimuthDegrees) {
  const view = surfaceContext(canvas);
  if (!view) return;
  const { ctx, width, height, elevation, depths } = view;
  const settings = basin.settings;
  const length = settings.length;
  const halfWidth = widthMetres / 2;
  const depthStretch = clamp(Math.min(length, widthMetres * 4) / (settings.depth * 7), 1.8, 8);
  let allowableGain = 6;
  for (let row = 0; row <= intervals; row++) {
    const fraction = row / intervals;
    depths[row] = depthAt(settings, fraction * length);
    elevation[row] = basin.at(fraction);
    if (elevation[row] < 0) allowableGain = Math.min(allowableGain, .85 * depths[row] / -elevation[row]);
  }
  const camera = azimuthDegrees * Math.PI / 180;
  const ca = Math.cos(camera), sa = Math.sin(camera);
  const pitch = 34 * Math.PI / 180;
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const coordinates = (x, y, z) => [x * ca - y * sa, (x * sa + y * ca) * sp - z * cp];

  // Fit the fixed basin box so the view does not rescale while a wave passes.
  const fitting = [0, length].flatMap(x => [-halfWidth, halfWidth].flatMap(y => [
    coordinates(x, y, -settings.depth * depthStretch),
    coordinates(x, y, Math.max(.2, settings.amplitude * 8) * depthStretch),
  ]));
  const minX = Math.min(...fitting.map(point => point[0]));
  const maxX = Math.max(...fitting.map(point => point[0]));
  const minY = Math.min(...fitting.map(point => point[1]));
  const maxY = Math.max(...fitting.map(point => point[1]));
  const marginX = width < 395 ? 23 : 40;
  const scale = Math.min(Math.max(10, width - 2 * marginX) / (maxX - minX), Math.max(10, height - 64) / (maxY - minY));
  const dx = width / 2 - scale * (minX + maxX) / 2;
  const dy = height / 2 - scale * (minY + maxY) / 2 - 5;
  const project = (x, y, z) => {
    const [px, py] = coordinates(x, y, z);
    return [dx + px * scale, dy + py * scale];
  };

  const bedNear = [], bedFar = [], near = [], far = [], middle = [];
  for (let row = 0; row <= intervals; row++) {
    const x = row / intervals * length;
    const bed = -depths[row] * depthStretch;
    const water = elevation[row] * allowableGain * depthStretch;
    bedNear.push(project(x, halfWidth, bed));
    bedFar.push(project(x, -halfWidth, bed));
    near.push(project(x, halfWidth, water));
    far.push(project(x, -halfWidth, water));
    middle.push(project(x, 0, water));
  }
  const amplitude = Math.max(.025, settings.amplitude * 1.5);
  const nearEnd = sa < 0 ? 0 : intervals;
  const farEnd = intervals - nearEnd;

  const endPanel = (row, fill) => polygon(ctx, [far[row], near[row], bedNear[row], bedFar[row]], fill);
  polygon(ctx, [...far, ...bedFar.slice().reverse()], '#445068');
  endPanel(farEnd, '#434d6a');
  for (let row = 0; row < intervals; row++) {
    const low = depths[row] / settings.depth;
    polygon(ctx, [bedFar[row], bedFar[row + 1], bedNear[row + 1], bedNear[row]], rgb(mix(colors.shallowBed, colors.deepBed, low)));
  }

  ctx.globalAlpha = .78;
  for (let row = 0; row < intervals; row++) {
    const level = (elevation[row] + elevation[row + 1]) / (2 * amplitude);
    const color = level < 0 ? mix(colors.surface, colors.trough, clamp(-level, 0, 1)) : mix(colors.surface, colors.crest, clamp(level, 0, 1));
    polygon(ctx, [far[row], far[row + 1], near[row + 1], near[row]], rgb(color));
  }
  ctx.globalAlpha = 1;
  stroke(ctx, far, '#8fced4', 1.2);
  stroke(ctx, middle, '#b1f0de88');
  for (let row = 0; row <= intervals; row += 5) stroke(ctx, [far[row], near[row]], '#b1f0de3d');
  endPanel(nearEnd, settings.boundary === 'wall' ? '#505477b5' : '#365c7678');
  polygon(ctx, [...near, ...bedNear.slice().reverse()], '#35657b72');
  stroke(ctx, near, '#a2f0df', 1.7);
  stroke(ctx, bedNear, colors.floor, 1.6);
  stroke(ctx, [far[0], near[0]], colors.rim, 1.2);
  stroke(ctx, [far[intervals], near[intervals]], colors.rim, settings.boundary === 'wall' ? 2.5 : 1.2);

  const gaugeFraction = settings.gauge / 100;
  const gaugeX = gaugeFraction * length;
  const gaugeSurface = basin.at(gaugeFraction) * allowableGain * depthStretch;
  const gauge = project(gaugeX, 0, gaugeSurface);
  ctx.setLineDash([4, 3]);
  stroke(ctx, [project(gaugeX, -halfWidth, gaugeSurface), project(gaugeX, halfWidth, gaugeSurface)], '#ffe3b791');
  stroke(ctx, [gauge, project(gaugeX, 0, -depthAt(settings, gaugeX) * depthStretch)], colors.gauge, 1.2);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(...gauge, 4.5, 0, 2 * Math.PI);
  ctx.fillStyle = colors.gauge;
  ctx.fill();
  ctx.strokeStyle = '#432d44';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `${width < 395 ? 10 : 12}px system-ui`;
  const inlet = project(0, 0, 0);
  label(ctx, 'Wavemaker', inlet[0], inlet[1] - 15, colors.label, width, height);
  label(ctx, `Gauge ${Number(gaugeX.toFixed(1))} m`, gauge[0], gauge[1] - 14, colors.gauge, width, height);
  dimension(ctx, project(0, halfWidth, 0), project(length, halfWidth, 0), 14, `Length ${length} m`, width, height);
  const endX = nearEnd === 0 ? 0 : length;
  dimension(ctx, project(endX, -halfWidth, 0), project(endX, halfWidth, 0), nearEnd === 0 ? 12 : -12,
    `Width ${widthMetres} m`, width, height);
}
