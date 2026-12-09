const TAU = 2 * Math.PI;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function chartStyle(canvas) {
  const style = getComputedStyle(canvas);
  const color = (key, fallback) => style.getPropertyValue(key).trim() || fallback;
  return {
    background: color("--chart-bg", "#191523"),
    grid: color("--chart-grid", "#463b55"),
    text: color("--chart-text", "#f0e9f6"),
    muted: color("--chart-muted", "#c6bacf"),
    accent: color("--chart-accent", color("--trace-output", "#d1a1f3")),
    font: style.fontFamily || "system-ui, sans-serif",
  };
}

function canvasSize(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const rasterWidth = Math.round(width * ratio);
  const rasterHeight = Math.round(height * ratio);
  if (canvas.width !== rasterWidth) canvas.width = rasterWidth;
  if (canvas.height !== rasterHeight) canvas.height = rasterHeight;
  return { width, height, ratio };
}

function watchCanvas(canvas, draw) {
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  window.addEventListener("resize", draw);
  const theme = new MutationObserver(draw);
  theme.observe(canvas.ownerDocument.documentElement, { attributeFilter: ["data-theme"] });
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, radius, fill = false) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  if (fill) ctx.fill();
  else ctx.stroke();
}

function tickLabel(value) {
  if (value === 0) return "0";
  const magnitude = Math.abs(value);
  const text = magnitude >= 1e5 || magnitude < 1e-3
    ? value.toExponential(1).replace(".0e", "e").replace("e+", "e")
    : Number(value.toPrecision(4)).toLocaleString("en-US", { maximumSignificantDigits: 4 });
  return text.replaceAll("-", "−");
}

function niceStep(span, intervals) {
  const approximate = span / intervals;
  const base = 10 ** Math.floor(Math.log10(approximate));
  const factor = approximate / base;
  const step = [1, 2, 2.5, 5, 10].find(candidate => candidate >= factor);
  return base * step;
}

function gridValues(low, high, step) {
  const first = Math.ceil(low / step - 1e-9);
  const last = Math.floor(high / step + 1e-9);
  return Array.from({ length: Math.max(0, Math.min(100, last - first + 1)) },
    (_, index) => (first + index) * step);
}

function xTicks(low, high, maximum, log) {
  if (!log) return gridValues(low, high, niceStep(high - low, maximum));
  const from = Math.ceil(Math.log10(low) - 1e-9);
  const to = Math.floor(Math.log10(high) + 1e-9);
  const decades = Math.max(1, Math.ceil((to - from + 1) / maximum));
  const powers = [];
  for (let exponent = from; exponent <= to; exponent += decades) powers.push(10 ** exponent);
  if (powers.length >= 3) return powers;
  return gridValues(low, high, niceStep(high - low, maximum))
    .filter(value => value > 0);
}

function yLimits(series, low, high, log, intervals) {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const { points } of series) {
    for (let index = 0; index < points.length; index++) {
      const [x, y] = points[index] || [];
      if (!Number.isFinite(x) || !Number.isFinite(y) || (log && x <= 0)) continue;
      // Include a sample adjacent to each edge so clipped lines still have a useful scale.
      if ((x < low && !(points[index + 1]?.[0] >= low)) ||
          (x > high && !(points[index - 1]?.[0] <= high))) continue;
      minimum = Math.min(minimum, y);
      maximum = Math.max(maximum, y);
    }
  }
  if (!Number.isFinite(minimum)) return { low: 0, high: 1, step: 0.25, hasData: false };
  if (minimum === maximum) {
    const pad = Math.abs(minimum) * 0.1 || 1;
    minimum -= pad;
    maximum += pad;
  }
  const step = niceStep(maximum - minimum, intervals);
  return { low: Math.floor(minimum / step) * step, high: Math.ceil(maximum / step) * step, step, hasData: true };
}

export function createChart(canvas, onInspect) {
  const ctx = canvas.getContext("2d");
  const background = canvas.ownerDocument.createElement("canvas");
  const plot = background.getContext("2d");
  let options;
  let geometry;
  let cursor = null;

  if (!canvas.hasAttribute("tabindex")) canvas.tabIndex = 0;
  if (!canvas.hasAttribute("aria-keyshortcuts"))
    canvas.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight Home End Escape");

  function repaint() {
    if (!geometry) return;
    const { ratio, left, right, top, bottom, position, theme, low, high } = geometry;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(background, 0, 0);
    if (cursor == null || cursor < low || cursor > high) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    const x = position(cursor);
    ctx.strokeStyle = theme.text;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    line(ctx, x, top, x, bottom);
    ctx.restore();
  }

  function render() {
    if (!options || !ctx || !plot || !canvas.clientWidth || !canvas.clientHeight) return;
    const { series = [], xLabel = "", yLabel = "", log = false, domain, markers = [] } = options;
    let [low, high] = domain || [];
    if (!Number.isFinite(low) || !Number.isFinite(high) || low >= high || (log && low <= 0))
      [low, high] = log ? [1, 10] : [0, 1];
    const { width, height, ratio } = canvasSize(canvas);
    const theme = chartStyle(canvas);
    background.width = canvas.width;
    background.height = canvas.height;
    plot.setTransform(ratio, 0, 0, ratio, 0, 0);
    plot.fillStyle = theme.background;
    plot.fillRect(0, 0, width, height);
    plot.font = `12px ${theme.font}`;

    const y = yLimits(series, low, high, log, Math.max(2, Math.floor((height - 62) / 37)));
    const yTicks = gridValues(y.low, y.high, y.step);
    const tickWidth = yTicks.reduce((max, value) => Math.max(max, plot.measureText(tickLabel(value)).width), 0);
    const left = Math.max(width < 400 ? 50 : 60, Math.ceil(tickWidth + 17));
    const right = Math.max(left + 1, width - 22);
    const top = yLabel || markers.length ? 26 : 14;
    const bottom = Math.max(top + 1, height - (xLabel ? 44 : 28));
    const axisLow = log ? Math.log(low) : low;
    const axisHigh = log ? Math.log(high) : high;
    const toAxis = value => log ? Math.log(value) : value;
    const position = value => left + (toAxis(value) - axisLow) / (axisHigh - axisLow) * (right - left);
    const ordinate = value => bottom - (value - y.low) / (y.high - y.low) * (bottom - top);
    const valueAt = fraction => {
      if (fraction <= 0) return low;
      if (fraction >= 1) return high;
      const axis = axisLow + fraction * (axisHigh - axisLow);
      return log ? Math.exp(axis) : axis;
    };
    geometry = { width, height, ratio, left, right, top, bottom, low, high, position, valueAt, theme };

    plot.textBaseline = "middle";
    plot.strokeStyle = theme.grid;
    plot.lineWidth = 1;
    plot.fillStyle = theme.muted;
    plot.textAlign = "right";
    for (const value of yTicks) {
      const row = ordinate(value);
      plot.lineWidth = value === 0 ? 1.5 : 1;
      line(plot, left, row, right, row);
      plot.fillText(tickLabel(value), left - 8, row);
    }

    plot.lineWidth = 1;
    let nextLabel = -Infinity;
    const maximumTicks = Math.max(2, Math.floor((right - left) / 62));
    plot.textAlign = "center";
    for (const value of xTicks(low, high, maximumTicks, log)) {
      const column = position(value);
      if (column < left - 0.5 || column > right + 0.5) continue;
      line(plot, column, top, column, bottom);
      const label = tickLabel(value);
      const halfWidth = plot.measureText(label).width / 2;
      const center = clamp(column, halfWidth + 3, width - halfWidth - 3);
      if (center - halfWidth < nextLabel) continue;
      plot.fillText(label, center, bottom + 15);
      nextLabel = center + halfWidth + 10;
    }

    plot.fillStyle = theme.text;
    if (xLabel) plot.fillText(xLabel, (left + right) / 2, height - 12, right - left);
    plot.textAlign = "left";
    if (yLabel) plot.fillText(yLabel, left, 11, right - left);

    plot.save();
    plot.beginPath();
    plot.rect(left, top, right - left, bottom - top);
    plot.clip();
    plot.lineCap = "round";
    plot.lineJoin = "round";
    for (const { color, points } of series) {
      plot.strokeStyle = color || theme.accent;
      plot.lineWidth = 2.25;
      plot.beginPath();
      let connected = false;
      for (const point of points) {
        const [x, yValue] = point || [];
        if (!Number.isFinite(x) || !Number.isFinite(yValue) || (log && x <= 0)) {
          connected = false;
          continue;
        }
        const column = position(x);
        const row = ordinate(yValue);
        if (connected) plot.lineTo(column, row);
        else plot.moveTo(column, row);
        connected = true;
      }
      plot.stroke();
    }
    plot.restore();

    const markerLabels = [];
    for (const marker of markers) {
      if (!Number.isFinite(marker.x) || marker.x < low || marker.x > high) continue;
      const column = position(marker.x);
      plot.strokeStyle = marker.color || theme.accent;
      plot.setLineDash([3, 4]);
      line(plot, column, top, column, bottom);
      plot.setLineDash([]);
      if (!marker.label) continue;
      const labelWidth = Math.min(right - left - 12, plot.measureText(marker.label).width);
      const labelX = clamp(column + 6, left + 6, right - labelWidth - 6);
      if (markerLabels.some(([start, end]) => labelX < end + 6 && labelX + labelWidth > start - 6))
        continue;
      markerLabels.push([labelX, labelX + labelWidth]);
      plot.fillStyle = theme.background;
      plot.fillRect(labelX - 3, top + 4, labelWidth + 6, 17);
      plot.fillStyle = marker.color || theme.accent;
      plot.fillText(marker.label, labelX, top + 12, labelWidth);
    }
    if (!y.hasData) {
      plot.textAlign = "center";
      plot.fillStyle = theme.muted;
      plot.fillText("No data in this range", (left + right) / 2, (top + bottom) / 2);
    }
    repaint();
  }

  function setCursor(x) {
    const next = Number.isFinite(x) ? x : null;
    if (next === cursor) return;
    cursor = next;
    repaint();
  }

  function inspect(x) {
    setCursor(x);
    onInspect?.(cursor);
  }

  function inspectPointer(event) {
    if (!geometry) return;
    const bounds = canvas.getBoundingClientRect();
    const { left, right, top, bottom, width, height, valueAt } = geometry;
    const x = (event.clientX - bounds.left) * width / bounds.width;
    const y = (event.clientY - bounds.top) * height / bounds.height;
    if (x < left || x > right || y < top || y > bottom) {
      if (cursor !== null) inspect(null);
      return;
    }
    inspect(valueAt((x - left) / (right - left)));
  }

  canvas.addEventListener("pointermove", event => {
    if (event.pointerType !== "touch") inspectPointer(event);
  });
  canvas.addEventListener("pointerup", event => {
    if (event.pointerType === "touch") inspectPointer(event);
  });
  canvas.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") inspect(null);
  });
  canvas.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      inspect(null);
      event.preventDefault();
      return;
    }
    if (!geometry) return;
    const { left, right, low, high, position, valueAt } = geometry;
    let value;
    if (event.key === "Home") value = low;
    else if (event.key === "End") value = high;
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const fraction = cursor === null || cursor < low || cursor > high
        ? 0.5 : (position(cursor) - left) / (right - left);
      const step = (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 0.1 : 0.02);
      value = valueAt(clamp(fraction + step, 0, 1));
    } else return;
    inspect(value);
    event.preventDefault();
  });
  watchCanvas(canvas, render);
  return {
    update(nextOptions) {
      options = nextOptions;
      render();
    },
    setCursor,
  };
}

function siLabel(value, unit) {
  const prefixes = [[1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"]];
  const [factor, prefix] = prefixes.find(([magnitude]) => Math.abs(value) >= magnitude) || [1, ""];
  return `${tickLabel(value / factor)} ${prefix}${unit}`;
}

function drawPart(ctx, key, x, y, width) {
  const start = x - width / 2;
  const end = x + width / 2;
  ctx.beginPath();
  ctx.moveTo(start, y);
  if (key === "r") {
    for (let index = 1; index < 12; index++)
      ctx.lineTo(start + index * width / 12, y + (index % 2 ? -5 : 5));
    ctx.lineTo(end, y);
  } else if (key === "l") {
    const radius = width / 8;
    for (let index = 0; index < 4; index++)
      ctx.arc(start + (2 * index + 1) * radius, y, radius, Math.PI, 0);
  } else {
    ctx.lineTo(x - 5, y);
    ctx.moveTo(x - 5, y - 9);
    ctx.lineTo(x - 5, y + 9);
    ctx.moveTo(x + 5, y - 9);
    ctx.lineTo(x + 5, y + 9);
    ctx.moveTo(x + 5, y);
    ctx.lineTo(end, y);
  }
  ctx.stroke();
}

const schematics = new WeakMap();
const partNames = { r: "resistor", l: "inductor", c: "capacitor" };
const partUnits = { r: "Ω", l: "H", c: "F" };

function renderSchematic(canvas, circuit, mode) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !canvas.clientWidth || !canvas.clientHeight) return;
  const { width, height, ratio } = canvasSize(canvas);
  const theme = chartStyle(canvas);
  const topology = String(circuit.topology).toLowerCase();
  const output = String(circuit.output).toLowerCase();
  const parts = ["r", "l", "c"].filter(key => topology.includes(key));
  if (parts.length === 0) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = `600 12px ${theme.font}`;

  const left = 32;
  const right = width - 23;
  const top = Math.max(33, height * 0.3);
  const bottom = height - 22;
  const spacing = (right - left) / (parts.length + 1);
  const partWidth = clamp(spacing * 0.6, 28, 54);
  const sourceY = (top + bottom) / 2;
  const sourceRadius = Math.min(15, (bottom - top) / 3);
  ctx.strokeStyle = theme.muted;
  ctx.fillStyle = theme.text;
  ctx.lineWidth = 1.7;

  ctx.beginPath();
  ctx.moveTo(left, sourceY - sourceRadius);
  ctx.lineTo(left, top);
  let x = left;
  for (const key of parts) {
    x += spacing;
    ctx.lineTo(x - partWidth / 2, top);
    ctx.moveTo(x + partWidth / 2, top);
  }
  ctx.lineTo(right, top);
  ctx.lineTo(right, bottom);
  ctx.lineTo(left, bottom);
  ctx.lineTo(left, sourceY + sourceRadius);
  ctx.stroke();

  circle(ctx, left, sourceY, sourceRadius);
  if (mode === "step") {
    line(ctx, left - 4, sourceY - 5, left + 4, sourceY - 5);
    line(ctx, left, sourceY - 9, left, sourceY - 1);
    line(ctx, left - 4, sourceY + 6, left + 4, sourceY + 6);
  } else {
    ctx.beginPath();
    for (let index = 0; index <= 20; index++) {
      const phase = index / 20;
      const px = left - 9 + 18 * phase;
      const py = sourceY - Math.sin(TAU * phase) * 4.5;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillText(siLabel(circuit.volts, "V"), left, bottom + 11, 56);

  x = left;
  for (const key of parts) {
    x += spacing;
    const selected = key === output;
    ctx.strokeStyle = ctx.fillStyle = selected ? theme.accent : theme.text;
    ctx.lineWidth = selected ? 2.5 : 1.7;
    drawPart(ctx, key, x, top, partWidth);
    ctx.fillText(`${key.toUpperCase()} · ${siLabel(circuit[key.toUpperCase()], partUnits[key])}`, x, top - 18, spacing - 4);
    if (selected) {
      circle(ctx, x - partWidth / 2, top, 3, true);
      circle(ctx, x + partWidth / 2, top, 3, true);
      ctx.fillText("Vout", x, top + 19);
    }
  }
  const arrangement = parts.map(key => partNames[key]).join(", ");
  const source = mode === "step" ? "DC step" : "AC";
  canvas.setAttribute("aria-label",
    `${siLabel(circuit.volts, "V")} ${source} source and ${arrangement} in series. Output across the ${partNames[output]}.`);
}

export function drawSchematic(canvas, circuit, mode) {
  let state = schematics.get(canvas);
  if (!state) {
    state = {};
    schematics.set(canvas, state);
    watchCanvas(canvas, () => renderSchematic(canvas, state.circuit, state.mode));
  }
  state.circuit = circuit;
  state.mode = mode;
  renderSchematic(canvas, circuit, mode);
}
