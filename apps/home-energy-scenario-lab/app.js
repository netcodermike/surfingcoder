import { display as showInsights } from './insights.js';
import { $, download } from './ui.js';
import { energy, parse } from './dist/core.js';

const currency = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const measure = value => value >= 1e6 ? value.toExponential(2) : currency.format(value);

function drawBars(baseline, scenario) {
  const max = baseline.rows.reduce((largest, row) => Math.max(largest, row.kwh), 0) || 1;
  const bars = document.createDocumentFragment();
  for (const [index,row] of baseline.rows.entries()) {
    const alternative = scenario.rows[index];
    const item = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = row.name;
    item.append(title);
    for (const [name, estimate] of [['Baseline', row], ['Reduced use', alternative]]) {
      const line = document.createElement('div');
      line.className = 'use-bar';
      const caption = document.createElement('span');
      caption.textContent = name;
      const track = document.createElement('span');
      track.className = 'use-track';
      const bar = document.createElement('span');
      bar.className = name === 'Baseline' ? 'baseline' : 'scenario';
      bar.style.width = (100 * (estimate.kwh / max)) + '%';
      track.append(bar);
      track.setAttribute('aria-hidden', 'true');
      const value = document.createElement('strong');
      value.textContent = measure(estimate.kwh) + ' kWh';
      line.append(caption, track, value);
      item.append(line);
    }
    bars.append(item);
  }
  $('visual').replaceChildren(bars);
}

function compare() {
  const items = parse($('items').value);
  const rate = $('rate').valueAsNumber;
  const days = $('days').valueAsNumber;
  const dailyCharge = $('daily-charge').valueAsNumber;
  const reduction = $('reduction').valueAsNumber;
  const baseline = energy(items, rate, days, dailyCharge);
  const scenario = energy(items.map(item => ({ ...item, hours: item.hours * (1 - reduction / 100) })),
    rate, days, dailyCharge);
  $('metric').textContent = measure(baseline.kwh) + ' → ' + measure(scenario.kwh) + ' kWh';
  $('output').textContent = [
    'Baseline cost: ' + measure(baseline.cost),
    'Reduced-use cost: ' + measure(scenario.cost),
    'Fixed charge in each estimate: ' + measure(baseline.fixedCost),
    'Usage savings: ' + measure(baseline.usageCost - scenario.usageCost),
  ].join('\n');
  $('visual').before(showInsights(...[baseline.rows,scenario.rows,days]));
  drawBars(baseline, scenario);
  $('status').textContent = 'Values use the same period and currency as the inputs.';
  return { days, rate, dailyCharge, reduction, baseline, scenario };
}

function run(action) {
  try {
    const report = compare();
    action?.(report);
  } catch (error) {
    $('metric').textContent = $('output').textContent = '';
    document.querySelector('.insight')?.remove();
    $('visual').replaceChildren();
    $('status').textContent = error.message;
  }
}

$('reduction').addEventListener('input', () => {
  $('reduction-label').value = $('reduction').value + '%';
});
$('compare').addEventListener('click', () => run());
$('export').addEventListener('click', () => run(report => download('energy-scenario.json', report)));
run();
