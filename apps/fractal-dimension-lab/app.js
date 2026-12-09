import { range, fmt, badge, table, surface, chart, colors } from './ui.js';

const fractals = {
  line: { name: 'Diagonal line', base: 2, positions: [[0, 0], [1, 1]] },
  carpet: { name: 'Sierpiński carpet', base: 3,
    positions: range(9).filter(index => index !== 4).map(index => [index % 3, Math.floor(index / 3)]) },
  cantor: { name: 'Cantor dust', base: 3, positions: [[0, 0], [0, 2], [2, 0], [2, 2]] },
  gasket: { name: 'Sierpiński triangle', base: 2, positions: [[0, 0], [1, 0], [0, 1]] },
};

export function fractalData(kind, depth) {
  if (!Object.hasOwn(fractals, kind) || !Number.isInteger(depth) || depth < 1 || depth > 5) {
    throw new RangeError('Choose a known shape and 1–5 whole iterations.');
  }
  const { base, positions } = fractals[kind];
  const counts = [[1, 1]];
  let points = [[0, 0]];
  for (let level = 1; level <= depth; level++) {
    points = points.flatMap(([x, y]) => positions.map(([i, j]) => [x * base + i, y * base + j]));
    counts.push([base ** level, points.length]);
  }
  return { points, counts, dimension: Math.log(positions.length) / Math.log(base) };
}

export function fitDimension(counts) {
  if (counts.length < 2 || counts.some(pair => pair.length !== 2 || pair.some(value => !Number.isFinite(value) || value <= 0))) {
    throw new RangeError('Use two or more scales with positive box counts.');
  }
  const points = counts.map(([scale, count]) => [Math.log(scale), Math.log(count)]);
  const mean = axis => points.reduce((total, point) => total + point[axis], 0) / points.length;
  const xMean = mean(0), yMean = mean(1);
  const variance = points.reduce((total, [x]) => total + (x - xMean) ** 2, 0);
  if (!variance) throw new RangeError('Use at least two different box scales.');
  const slope = points.reduce((total, [x, y]) => total + (x - xMean) * (y - yMean), 0) / variance;
  return { slope, intercept: yMean - slope * xMean };
}

export const app = {
  title: 'Fractal Dimension Lab',
  description: 'Count occupied boxes across scales and compare slopes with self-similar reference dimensions.',
  controls: [
    { key: 'kind', label: 'Shape', value: 'carpet', options: Object.entries(fractals).map(([key, shape]) => [key, shape.name]), type: 'select', live: true },
    { key: 'depth', label: 'Iterations', value: 4, min: 1, max: 5, step: 1, type: 'range' },
    { key: 'fit', label: 'Scales for fit', value: 'all', options: [['all', 'All scales'], ['fine', 'Three finest scales']], type: 'select', live: true },
  ],
  method: 'Count the occupied grid boxes at each scale and fit a straight line to log(count) against log(1 / box size). For these aligned shapes the reference slope is log(copies) divided by log(scale factor).',
  check() {
    const f = fractalData('carpet', 3);
    if (f.points.length !== 512 || Math.abs(fitDimension(f.counts).slope - f.dimension) > 1e-12) {
      throw Error('Incorrect Sierpiński carpet box count or fitted dimension.');
    }
  },
  render(parent, { kind, depth, fit }) {
    const { points, counts, dimension } = fractalData(kind, depth);
    const [scale] = counts.at(-1);
    const chosen = fit === 'fine' ? counts.slice(-3) : counts;
    const { slope, intercept } = fitDimension(chosen);
    badge(parent, 'Estimated dimension ' + fmt(slope) + ' · Reference ' + fmt(dimension) + ' · ' + chosen.length + ' scales fitted');
    const { ctx, width, height } = surface(parent, fractals[kind].name + ' occupied boxes', 260);
    const size = height - 24, unit = size / scale;
    ctx.fillStyle = colors[0];
    for (const [x, y] of points) ctx.fillRect((width - size) / 2 + x * unit, 12 + y * unit, unit, unit);
    chart(parent, 'Box counts across scales', [
      { name: 'Fit', points: [chosen[0], chosen.at(-1)].map(([size]) => {
        const x = Math.log(size);
        return [x, slope * x + intercept];
      }), color: colors[1] },
      { name: 'Measured boxes', points: counts.map(([size, count]) => [Math.log(size), Math.log(count)]), dots: true, color: colors[0] },
    ], { xLabel: 'log(1 / box size)', yLabel: 'log(count)' });
    const included = new Set(chosen.map(([size]) => size));
    table(parent, ['Scale', 'Occupied boxes', 'In fit'], counts.map(([size, count]) => [size, count, included.has(size) ? 'Yes' : 'No']));
  },
};
