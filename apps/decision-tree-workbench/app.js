import { display as showInsights } from './insights.js';
import { $, area, button, download, field, on, show } from './ui.js';
import { explain, parse, predict, train } from './src/core.js';

$('controls').innerHTML = area('Training CSV · feature 1, feature 2, label', 'data',
  '1,2,calm\n2,1,calm\n2,3,calm\n6,7,active\n7,5,active\n8,9,active')
  + field('Maximum depth', 'depth', 'number', 3, 'min="1" max="8"')
  + field('Query feature 1', 'x', 'number', 4, 'step="any"')
  + field('Query feature 2', 'y', 'number', 3, 'step="any"')
  + button('Train and classify', 'train') + button('Export tree', 'export');

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const colors = ['#594073','#4b456f','#85537f','#957645'];
const format = new Intl.NumberFormat('en', { maximumSignificantDigits: 5 });
let state;

function add(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function axis(values) {
  const scale = Math.max(1e-300, ...values.map(Math.abs));
  const normalized = values.map(value => value / scale);
  const minimum = Math.min(...normalized), maximum = Math.max(...normalized);
  const pad = .08 * (maximum - minimum || 1);
  const low = minimum - pad, span = maximum - minimum + 2 * pad;
  return {
    fraction: value => (value / scale - low) / span,
    at: fraction => Math.min(Number.MAX_VALUE, Math.max(-Number.MAX_VALUE, (low + span * fraction) * scale)),
  };
}

function paint({tree, rows, query}) {
  const labels = [...new Set(rows.map(row => row.label))];
  const [xAxis, yAxis] = query.map((value,index) => axis([...rows.map(row => row.x[index]), value]));
  const styles = getComputedStyle(document.documentElement);
  ctx.fillStyle = styles.getPropertyValue('--canvas-bg').trim() || '#0d1a24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const left = 118, right = 982, top = 16, bottom = 315;
  const width = right - left, height = bottom - top;
  for (let j = 0; j < 36; j++) for (let i = 0; i < 90; i++) {
    const value = predict(tree, [xAxis.at((i + .5) / 90), yAxis.at(1 - (j + .5) / 36)]);
    ctx.fillStyle = colors[labels.indexOf(value) % colors.length];
    ctx.fillRect(left + i * width / 90, top + j * height / 36, width / 90 + .5, height / 36 + .5);
  }
  function dot(values, color, radius) {
    const [x, y] = [left + width * xAxis.fraction(values[0]), bottom - height * yAxis.fraction(values[1])];
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#17243b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  for (const row of rows) dot(row.x, '#f5d8a2', 7);
  dot(query, '#ffffff', 10);

  ctx.fillStyle = styles.getPropertyValue('--ink').trim() || '#eaf2f3';
  ctx.font = '19px system-ui';
  for (const fraction of [0, .25, .5, .75, 1]) {
    ctx.textAlign = 'right';
    ctx.fillText(format.format(yAxis.at(fraction)), left - 10, bottom - height * fraction + 6, left - 12);
    ctx.textAlign = fraction === 1 ? 'right' : 'center';
    ctx.fillText(format.format(xAxis.at(fraction)), left + width * fraction, bottom + 28, 135);
  }
}

function draw() {
  const rows = parse($('data').value);
  const depth = $('depth').valueAsNumber;
  if (rows.length > 500 || !Number.isInteger(depth) || depth < 1 || depth > 8) {
    throw new RangeError('Use up to 500 training rows and a depth from 1 to 8.');
  }
  const query = [$('x').valueAsNumber, $('y').valueAsNumber];
  if (!query.every(Number.isFinite)) throw new RangeError('Enter both finite query values.');
  const tree = train(rows, depth);
  const result = explain(tree, query);
  state = { rows, tree, query };
  $('metric').textContent = result.label;
  const trail = $('visual');
  trail.replaceChildren();
  add(trail, 'h3', 'Prediction path');
  const list = add(trail, 'ol', '');
  for (const step of result.steps) {
    const comparison = step.direction === 'left' ? '≤' : '>';
    add(list, 'li', 'Feature ' + (step.feature + 1) + ' · ' + format.format(step.value)
      + ' ' + comparison + ' ' + format.format(step.threshold) + ' · ' + step.direction);
  }
  add(trail, 'p', 'Leaf predicts ' + result.label + ' from ' + result.count + ' training examples.');
  $('export').disabled=false;
  $('canvas').after(showInsights(...[rows.map(row=>[row.label,predict(tree,row.x)])]));
  show(tree);
  paint(state);
  $('status').textContent = 'Chart · feature 1 across, feature 2 up. Gold marks training examples and white marks the query.';
}

on('train', draw);
// A changed dataset must be rebuilt before it can be exported.
$('controls').addEventListener('input',event=>{
  if(event.target.id==='focus')return;
  $('export').disabled=true;
  $('status').textContent='Inputs changed. Rebuild to update the chart and enable export.';
});
on('export', () => download('decision-tree.json', state.tree));
new MutationObserver(() => { if (state) paint(state); }).observe(document.documentElement, {
  attributes: true, attributeFilter: ['data-theme']
});
draw();
