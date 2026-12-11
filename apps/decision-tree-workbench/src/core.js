function counts(rows) {
  const totals = new Map();
  for (const row of rows) totals.set(row.label, (totals.get(row.label) ?? 0) + 1);
  return totals;
}

function gini(rows) {
  return 1 - [...counts(rows).values()].reduce((sum, count) => sum + (count / rows.length) ** 2, 0);
}

function majority(rows) {
  return [...counts(rows)].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

const validFeatures = features => Array.isArray(features) && features.length === 2 && features.every(Number.isFinite);

export function train(rows, depth = 3) {
  if (!rows.length || rows.some(row => !validFeatures(row.x) || typeof row.label !== 'string' || !row.label.trim())) {
    throw new RangeError('Need two numeric features and a label per row.');
  }
  if (!Number.isInteger(depth) || depth < 0) throw new RangeError('Depth must be a nonnegative whole number.');
  return buildTree(rows, depth);
}

function buildTree(rows, depth) {
  const leaf = { label: majority(rows), count: rows.length };
  const parentImpurity = gini(rows);
  if (depth === 0 || parentImpurity < 1e-10) return leaf;
  let best;
  for (const feature of [0, 1]) {
    const values = [...new Set(rows.map(row => row.x[feature]))].sort((a, b) => a - b);
    for (let index = 1; index < values.length; index++) {
      const lower = values[index - 1], upper = values[index];
      const midpoint = lower / 2 + upper / 2;
      // An interval between adjacent floating-point values can round to either endpoint.
      const threshold = midpoint >= lower && midpoint < upper ? midpoint : lower;
      const left = rows.filter(row => row.x[feature] <= threshold);
      const right = rows.filter(row => row.x[feature] > threshold);
      const impurity = (left.length * gini(left) + right.length * gini(right)) / rows.length;
      if (!best || impurity < best.impurity) best = { feature, threshold, left, right, impurity };
    }
  }
  if (!best || best.impurity >= parentImpurity - 1e-10) return leaf;
  return { ...leaf, feature: best.feature, threshold: best.threshold,
    left: buildTree(best.left, depth - 1), right: buildTree(best.right, depth - 1) };
}

function follow(tree, values, steps) {
  let node = tree;
  while (node.left) {
    const { feature, threshold } = node;
    const value = values[feature];
    const direction = value <= threshold ? 'left' : 'right';
    steps?.push({ feature, threshold, value, direction });
    node = node[direction];
  }
  return node;
}

export function predict(tree, values) {
  if (!validFeatures(values)) throw new RangeError('Query features must be finite.');
  return follow(tree, values).label;
}

export function explain(tree, values) {
  if (!validFeatures(values)) throw new RangeError('Query features must be finite.');
  const steps = [];
  const leaf = follow(tree, values, steps);
  return { label: leaf.label, count: leaf.count, steps };
}

export function parse(text) {
  const lines = text.trim().split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) throw new RangeError('Enter at least one training example.');
  return lines.map(line => {
    const [a,b,label,...extra] = line.split(',').map(value => value.trim());
    if (!a || !b || !label || extra.length) throw new RangeError('Each line needs feature1, feature2, and a label.');
    const x = [Number(a), Number(b)];
    if (!validFeatures(x)) throw new RangeError('Training features must be finite numbers.');
    return { x, label };
  });
}
