import { mountNotebook } from './notebook.mjs';
import { acResponse, characteristics, dcResponse } from './model.mjs';
import { createChart, drawSchematic } from './plots.mjs';

const byId = id => document.getElementById(id);
const initial = { topology: 'RLC', output: 'R', R: 10, L: 0.1, C: 0.00001, volts: 5 };
const components = { R: 'Resistor', L: 'Inductor', C: 'Capacitor' };
const defaults = { R: 'R', RC: 'C', RL: 'R', RLC: 'R' };
const controls = ['r-slider', 'l-slider', 'c-slider', 'source-slider', 'frequency-slider'];
const fields = Object.fromEntries(controls.map(id => [id, byId(id)]));
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const display = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 });
const schematic = byId('schematic');
const tune = byId('match-frequency');
const showBand = byId('show-band');
let circuit = { ...initial };
let mode = 'sweep';
let frequency = characteristics(initial).resonance;
let inspect;
let renderFrame = 0;

function probe(x) {
  primary.setCursor(x);
  secondary.setCursor(x);
  byId('chart-reading').textContent = inspect(x);
}

const primary = createChart(byId('chart-primary'), probe);
const secondary = createChart(byId('chart-secondary'), probe);

function quantity(value, unit) {
  return `${display.format(Object.is(value, -0) ? 0 : value)} ${unit}`;
}

function unitScale(maximum, unit) {
  if (maximum >= 1 || maximum === 0) return { scale: 1, unit };
  if (maximum >= 0.001) return { scale: 1e3, unit: `m${unit}` };
  return { scale: 1e6, unit: `µ${unit}` };
}

function sample(domain, segments, log) {
  const [left, right] = domain;
  return Array.from({ length: segments + 1 }, (_, index) => {
    const progress = index / segments;
    return log ? left * (right / left) ** progress : left + (right - left) * progress;
  });
}

function renderLegend(id, traces) {
  byId(id).replaceChildren(...traces.map(({ label, color }) => {
    const item = document.createElement('span');
    const key = document.createElement('i');
    key.style.backgroundColor = color;
    key.setAttribute('aria-hidden', 'true');
    item.append(key, label);
    return item;
  }));
}

function setPlots(first, second) {
  for (const [name, canvas, chart, options] of [
    ['primary', byId('chart-primary'), primary, first], ['secondary', byId('chart-secondary'), secondary, second],
  ]) {
    byId(`${name}-title`).textContent = options.title;
    canvas.setAttribute('aria-label', `${options.title}. ${options.yLabel} by ${options.xLabel}. Use the arrow keys to inspect the chart.`);
    renderLegend(`${name}-key`, options.series);
    chart.update(options);
  }
}

function getPalette() {
  const styles = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.entries({ output: '#79e8d2', input: '#c29af3', secondary: '#89b7ff', marker: '#ffcf8b', resistor: '#ee91b5' })
    .map(([key, fallback]) => [key, styles.getPropertyValue(`--trace-${key}`).trim() || fallback]));
}

function sweep(info, colors) {
  const reference = info.resonance ?? info.cutoff;
  const band = showBand.checked ? info.halfPower : null;
  const left = Math.min(10, 10 ** Math.floor(Math.log10(Math.min(frequency, reference ?? frequency, band?.lower ?? frequency) / 1.1)));
  const right = Math.max(10000, 10 ** Math.ceil(Math.log10(Math.max(frequency, reference ?? frequency, band?.upper ?? frequency) * 1.1)));
  const domain = [left, right];
  const frequencies = [...sample(domain, 430, true), frequency];
  if (reference) frequencies.push(reference);
  if (info.halfPower) {
    const { lower, upper } = info.halfPower;
    frequencies.push(...sample([lower, upper], 128, true));
  }
  const rows = [...new Set(frequencies.filter(value => value >= left && value <= right))]
    .sort((a, b) => a - b).map(hz => ({ hz, ...acResponse(circuit, hz) }));
  const markers = reference ? [{ x: reference, label: info.resonance ? 'Resonance' : 'Corner frequency', color: colors.marker }] : [];
  if (band) {
    markers.push(
      { x: band.lower, label: 'Low half-power', color: colors.secondary },
      { x: band.upper, label: 'High half-power', color: colors.secondary },
    );
  }
  const common = { domain, log: true, xLabel: 'Frequency (Hz)', markers };
  const options = [
    { ...common, title: 'Voltage gain', yLabel: 'Gain (V/V)', series: [{ label: 'Output / source', color: colors.output, points: rows.map(row => [row.hz, row.gain]) }] },
    { ...common, title: 'Phase shift', yLabel: 'Phase (°)', series: [{ label: 'Output relative to source', color: colors.secondary, points: rows.map(row => [row.hz, row.phase * 180 / Math.PI]) }] },
  ];
  setPlots(...options);
  inspect = x => {
    const hz = x ?? frequency;
    const values = acResponse(circuit, hz);
    return `${quantity(hz, 'Hz')} · Gain ${quantity(values.gain, 'V/V')} · Phase ${quantity(values.phase * 180 / Math.PI, '°')} · Current ${quantity(values.current * 1000, 'mA peak')}`;
  };
  probe(frequency);
}

function timePlots(info, colors) {
  const response = mode === 'waveform' ? acResponse(circuit, frequency) : null;
  const span = response ? 3 / frequency : info.timeSpan;
  const time = unitScale(span, 's');
  const domain = [0, span * time.scale];
  const valueAt = x => {
    const t = x / time.scale;
    if (!response) return { ...dcResponse(circuit, t), source: circuit.volts };
    const angle = 2 * Math.PI * frequency * t;
    return {
      source: circuit.volts * Math.sin(angle),
      output: circuit.volts * response.gain * Math.sin(angle + response.phase),
      current: response.current * Math.sin(angle + response.currentPhase),
    };
  };
  const positions = sample(domain, response ? 420 : 640, false);
  if (info.damping === 'overdamped' && !response) {
    const fast = (circuit.L / circuit.R) * time.scale;
    positions.push(...sample([0, Math.min(domain[1], 8 * fast)], 200, false));
    positions.sort((a, b) => a - b);
  }
  const rows = positions.map(x => ({ x, ...valueAt(x) }));
  const current = unitScale(Math.max(...rows.map(row => Math.abs(row.current))), 'A');
  const common = { domain, log: false, xLabel: `Time (${time.unit})`, markers: [] };
  const voltage = [{ label: 'Source', color: colors.input, points: rows.map(row => [row.x, row.source]) },
    { label: `Output across ${circuit.output}`, color: colors.output, points: rows.map(row => [row.x, row.output]) }];
  if (!response) {
    for (const id of circuit.topology) {
      if (id === circuit.output) continue;
      voltage.push({ label: `Across ${id}`, color: { R: colors.resistor, L: colors.marker, C: colors.secondary }[id], points: rows.map(row => [row.x, row[id]]) });
    }
  }
  setPlots({ ...common, title: 'Voltage over time', yLabel: 'Voltage (V)', series: voltage },
    { ...common, title: 'Series current', yLabel: `Current (${current.unit})`, series: [
      { label: 'Loop current', color: colors.secondary, points: rows.map(row => [row.x, row.current * current.scale]) },
    ] });
  inspect = x => {
    const elapsed = x ?? 0;
    const values = valueAt(elapsed);
    return `${quantity(elapsed, time.unit)} · Source ${quantity(values.source, 'V')} · Output ${quantity(values.output, 'V')} · Current ${quantity(values.current * current.scale, current.unit)}`;
  };
  probe(null);
}

function setMetrics(info) {
  const values = [];
  if (info.resonance) values.push(['Series resonance', quantity(info.resonance, 'Hz')], ['Quality factor', display.format(info.quality)]);
  if (info.halfPower && mode === 'sweep' && showBand.checked) {
    values.push(['Half-power range', quantity(info.halfPower.lower, 'Hz') + ' to ' + quantity(info.halfPower.upper, 'Hz')],
      ['Bandwidth', quantity(info.halfPower.bandwidth, 'Hz')]);
  }
  if (info.cutoff) values.push(['Corner frequency', quantity(info.cutoff, 'Hz')]);
  if (info.tau && mode === 'step') {
    const time = unitScale(info.tau, 's');
    values.push([info.damping ? 'Decay time' : 'Time constant', quantity(info.tau * time.scale, time.unit)]);
  }
  if (info.damping) values.push(['Step response', info.damping[0].toUpperCase() + info.damping.slice(1)]);
  if (mode === 'step') {
    const max = circuit.topology.includes('C') ? 0 : circuit.volts / circuit.R;
    values.push(['Steady current', quantity(max * 1000, 'mA')]);
  } else {
    const ac = acResponse(circuit, frequency);
    values.push(['Current at drive', quantity(ac.current * 1000, 'mA peak')]);
    if (!info.resonance) values.push(['Impedance at drive', quantity(ac.impedance, 'Ω')]);
  }
  byId('metrics').replaceChildren(...values.map(([label, value]) => {
    const group = document.createElement('div');
    const name = document.createElement('dt');
    const result = document.createElement('dd');
    name.textContent = label;
    result.textContent = value;
    group.append(name, result);
    return group;
  }));
}

function render() {
  renderFrame = 0;
  const info = characteristics(circuit);
  const colors = getPalette();
  for (const [id, value, unit] of [
    ['r-value', circuit.R, 'Ω'], ['l-value', circuit.L * 1000, 'mH'], ['c-value', circuit.C * 1e6, 'µF'],
    ['source-value', circuit.volts, mode === 'step' ? 'V' : 'V peak'], ['frequency-value', frequency, 'Hz'],
  ]) {
    byId(id).textContent = quantity(value, unit);
    fields[id.replace('-value', '-slider')].setAttribute('aria-valuetext', quantity(value, unit));
  }
  fields['l-slider'].closest('.control').hidden = !circuit.topology.includes('L');
  fields['c-slider'].closest('.control').hidden = !circuit.topology.includes('C');
  fields['frequency-slider'].closest('.control').hidden = mode === 'step';
  byId('band-option').hidden = mode !== 'sweep' || !info.halfPower;
  tune.hidden = mode === 'step' || !(info.resonance ?? info.cutoff);
  tune.textContent = info.resonance ? 'Tune to resonance' : 'Tune to corner';
  const reference = info.resonance ?? info.cutoff ?? frequency;
  const frequencySlider = fields['frequency-slider'];
  frequencySlider.min = Math.min(-1, Math.floor(Math.log10(Math.min(reference, frequency))));
  frequencySlider.max = Math.max(6, Math.ceil(Math.log10(Math.max(reference, frequency))));
  frequencySlider.value = Math.log10(frequency);
  for (const button of modeButtons) button.setAttribute('aria-pressed', button.dataset.mode === mode);
  byId('circuit-note').textContent = info.resonance
    ? 'Series current peaks at resonance. Across the resistor, the voltage gain peaks there too.'
    : info.cutoff ? 'The corner frequency is where the output gain is 1/√2 of its passband value.'
      : 'With a single resistor, the output follows the source and has zero phase shift.';
  schematic.setAttribute('aria-label', `Series ${circuit.topology.split('').join('–')} circuit, output measured across the ${components[circuit.output].toLowerCase()}`);
  drawSchematic(schematic, circuit, mode);
  setMetrics(info);
  if (mode === 'sweep') sweep(info, colors);
  else timePlots(info, colors);
}

function queueRender() {
  if (!renderFrame) renderFrame = requestAnimationFrame(render);
}

function setOutputs() {
  byId('measure').replaceChildren(...[...circuit.topology].map(value => new Option(components[value], value)));
  byId('measure').value = circuit.output;
}

function reset() {
  circuit = { ...initial };
  frequency = characteristics(initial).resonance;
  mode = 'sweep';
  showBand.checked = false;
  byId('circuit').value = circuit.topology;
  setOutputs();
  fields['r-slider'].value = Math.log10(circuit.R);
  fields['l-slider'].value = Math.log10(circuit.L * 1000);
  fields['c-slider'].value = Math.log10(circuit.C * 1e6);
  fields['source-slider'].value = circuit.volts;
  fields['frequency-slider'].value = Math.log10(frequency);
  queueRender();
}

byId('circuit').addEventListener('change', event => {
  circuit.topology = event.target.value;
  circuit.output = defaults[circuit.topology];
  setOutputs();
  queueRender();
});
byId('measure').addEventListener('change', event => {
  circuit.output = event.target.value;
  queueRender();
});
for (const [key, id, map] of [
  ['R', 'r-slider', value => 10 ** value], ['L', 'l-slider', value => 10 ** value / 1000],
  ['C', 'c-slider', value => 10 ** value / 1e6], ['volts', 'source-slider', value => value],
]) fields[id].addEventListener('input', event => {
  circuit[key] = map(event.target.valueAsNumber);
  queueRender();
});
fields['frequency-slider'].addEventListener('input', event => {
  frequency = 10 ** event.target.valueAsNumber;
  queueRender();
});
for (const button of modeButtons) button.addEventListener('click', () => {
  mode = button.dataset.mode;
  queueRender();
});
tune.addEventListener('click', () => {
  const info = characteristics(circuit);
  frequency = info.resonance ?? info.cutoff;
  fields['frequency-slider'].value = Math.log10(frequency);
  queueRender();
});
showBand.addEventListener('change', queueRender);
byId('reset').addEventListener('click', reset);
new ResizeObserver(() => drawSchematic(schematic, circuit, mode)).observe(schematic);
new MutationObserver(queueRender).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
reset();

if (typeof document !== 'undefined') {
  mountNotebook("Circuit experiments", "Vary resistance at fixed capacitance and inductance to compare bandwidth and resonance.", "circuit-response-lab", () => {
    const fields = {};
    const labels = {
      "Circuit": "circuit",
      "Output": "measure",
      "Resistance": "r-value",
      "Inductance": "l-value",
      "Capacitance": "c-value",
      "Source": "source-value",
      "Frequency": "frequency-value"
    };
    for (const [name,id] of Object.entries(labels)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.matches('input,textarea') && !node.disabled && (!node.validity.valid || (node.type === 'number' && !node.value))) return null;
      fields[name] = node.tagName === 'SELECT' ? node.selectedOptions[0]?.textContent ?? '—'
        : (node.value ?? node.innerText).trim();
    }
    const statsPanel = document.querySelector('#stats,#metrics');
    if (statsPanel) {
      for (const term of statsPanel.querySelectorAll('dt')) {
        fields[term.textContent.trim()] = term.nextElementSibling.textContent.trim();
      }
      if (!statsPanel.querySelector('dt')) return null;
    }
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
