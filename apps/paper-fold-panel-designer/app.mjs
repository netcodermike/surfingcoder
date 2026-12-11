export function planSheet({ width, height, count, trim, margin, kind, tuck = 'left' }) {
  if (!Number.isFinite(width) || width < 60 || width > 1200 ||
      !Number.isFinite(height) || height < 40 || height > 850 ||
      !Number.isInteger(count) || count < 2 || count > 8 ||
      (kind === 'roll' && (!Number.isFinite(trim) || trim < 0 || trim > 18 || !['left', 'right'].includes(tuck))) ||
      !Number.isFinite(margin) || margin < 0 || margin > 30 ||
      !['roll', 'accordion'].includes(kind)) throw new RangeError('Choose dimensions and fold settings within their ranges.');

  const reductions = Array.from({ length: count }, (_, index) =>
    kind === 'roll' ? trim * Math.max(0, count - 2 - index) : 0);
  if (kind === 'roll' && tuck === 'right') reductions.reverse();
  const base = (width + reductions.reduce((total, reduction) => total + reduction, 0)) / count;
  let start = 0;
  const panels = reductions.map((reduction, index) => {
    const end = index === count - 1 ? width : start + base - reduction;
    const panel = { start, width: end - start, end };
    start = end;
    return panel;
  });
  if (panels.some(panel => panel.width <= 0)) {
    throw new RangeError('The roll clearance leaves a panel with no width. Try fewer panels or a smaller clearance.');
  }
  if (panels.some(panel => panel.width <= margin * 2) || height <= margin * 2) {
    throw new RangeError('The safety margins meet. Reduce the margin or increase the paper size.');
  }
  return { width, height, margin, kind, panels, tuck: kind === 'roll' ? tuck : null };
}

const ns = 'http://www.w3.org/2000/svg';
const mm = value => Number(value.toFixed(2)).toString();

function marks(document, parent, plan, x, y, factor, preview) {
  const node = (tag, attrs, content) => {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (content !== undefined) element.textContent = content;
    parent.append(element);
    return element;
  };
  const width = plan.width * factor;
  const height = plan.height * factor;
  const margin = plan.margin * factor;
  const ink = preview ? 'currentColor' : '#2d2236';
  const fold = preview ? 'var(--accent)' : '#a0571c';
  node('rect', { x, y, width, height, fill: preview ? 'var(--panel)' : 'white', stroke: ink, 'stroke-width': preview ? 1.4 : .25 });
  plan.panels.forEach((panel, index) => {
    const px = x + panel.start * factor;
    const pw = panel.width * factor;
    if (margin > 0) node('rect', {
      x: px + margin, y: y + margin, width: pw - margin * 2, height: height - margin * 2,
      fill: preview ? 'var(--accent)' : 'none', 'fill-opacity': .08, stroke: fold,
      'stroke-opacity': .48, 'stroke-dasharray': preview ? '3 4' : '1 1', 'stroke-width': preview ? 1 : .25,
    });
    if (index > 0) node('line', {
      x1: px, x2: px, y1: y, y2: y + height, stroke: fold,
      'stroke-width': preview ? 2 : .28, 'stroke-dasharray': preview ? '8 5' : '2 1',
    });
    const label = preview ? 'Panel ' + (index + 1) : String(index + 1);
    const size = preview ? 15 : Math.min(4.5, pw / 5);
    node('text', {
      x: px + pw / 2, y: y + height / 2 - size / 2, 'text-anchor': 'middle', 'font-size': size,
      fill: ink, 'font-family': 'sans-serif',
    }, pw >= (preview ? 60 : 15) ? label : String(index + 1));
    if (pw > (preview ? 63 : 22)) node('text', {
      x: px + pw / 2, y: y + height / 2 + size, 'text-anchor': 'middle',
      'font-size': size * .84, fill: ink, opacity: .75, 'font-family': 'sans-serif',
    }, mm(panel.width) + ' mm');
  });
  if (preview) {
    node('text', { x: x + width / 2, y: y + height + 38, 'text-anchor': 'middle', 'font-size': 18 },
      mm(plan.width) + ' × ' + mm(plan.height) + ' mm');
    node('text', { x: 360, y: y - 15, 'text-anchor': 'middle', 'font-size': 13, class: 'label' },
      plan.kind === 'roll' ? (plan.tuck === 'left' ? 'TUCK EDGE  →  OUTER COVER' : 'OUTER COVER  ←  TUCK EDGE') :
        'EQUAL PANELS  ·  ALTERNATING FOLDS');
  }
}

function init() {
  const byId = id => document.getElementById(id);
  const plot = byId('plot');
  const status = byId('status');
  const stats = byId('stats');
  let current;

  function draw() {
    const kind = byId('fold').value;
    byId('trim').disabled = kind === 'accordion';
    byId('tuck').disabled = kind === 'accordion';
    plot.replaceChildren();
    stats.replaceChildren();
    try {
      current = planSheet({
        kind, width: byId('width').valueAsNumber, height: byId('height').valueAsNumber,
        count: byId('panels').valueAsNumber, trim: byId('trim').valueAsNumber,
        margin: byId('margin').valueAsNumber,
        tuck: byId('tuck').value,
      });
      const factor = Math.min(624 / current.width, 298 / current.height);
      marks(document, plot, current, (720 - current.width * factor) / 2, (370 - current.height * factor) / 2, factor, true);
      const folds = current.panels.slice(0, -1).map(panel => mm(panel.end));
      status.textContent = 'Fold marks from the left edge · ' + folds.join(', ') + ' mm.';
      const widths = current.panels.map(panel => panel.width);
      const widest = Math.max(...widths);
      const shortened = widest - Math.min(...widths);
      for (const [label, value] of [
        ['Panels', current.panels.length],
        ['Outer width', mm(widest) + ' mm'],
        ['Tuck allowance', mm(shortened) + ' mm'],
      ]) {
        const entry = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = label;
        detail.textContent = value;
        entry.append(term, detail);
        stats.append(entry);
      }
    } catch (error) {
      current = null;
      status.textContent = error.message;
    }
    byId('save').disabled = !current;
  }

  for (const id of ['fold', 'width', 'height', 'panels', 'trim', 'margin', 'tuck']) byId(id).addEventListener('input', draw);
  byId('save').addEventListener('click', () => {
    if (!current) return;
    const exportSvg = document.createElementNS(ns, 'svg');
    exportSvg.setAttribute('width', current.width + 'mm');
    exportSvg.setAttribute('height', current.height + 'mm');
    exportSvg.setAttribute('viewBox', '0 0 ' + current.width + ' ' + current.height);
    marks(document, exportSvg, current, 0, 0, 1, false);
    const xml = new XMLSerializer().serializeToString(exportSvg);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fold-panel-plan.svg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  draw();
}

if (typeof document !== 'undefined') {
  init();
  document.documentElement.dataset.ready = 'true';
}
