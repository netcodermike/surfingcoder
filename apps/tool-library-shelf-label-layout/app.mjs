import { mountNotebook } from './notebook.mjs';
export const papers = { a4: [210, 297], letter: [215.9, 279.4], landscape: [297, 210] };

export function readLabels(source) {
  if (typeof source !== 'string') throw new TypeError('Labels must be text.');
  const labels = source.split(/\r?\n/).filter(line => line.trim()).map(line => line.split('|').map(text => text.trim()));
  if (labels.length > 150 || labels.some(lines => lines.length > 4 || !lines[0] || lines.some(line => [...line].length > 96))) {
    throw new RangeError('Use up to 150 labels, 4 lines per label, and 96 characters per line.');
  }
  return labels;
}

export function packLabels(paper, { width, height, margin, gap, skip = 0 }, labels) {
  if (!Object.hasOwn(papers, paper) || ![width, height, margin, gap].every(Number.isFinite) ||
      width < 18 || height < 15 || margin < 3 || gap < 0) throw new RangeError('Use positive label sizes and margins.');
  const [w, h] = papers[paper];
  const columns = Math.floor((w - 2 * margin + gap + 1e-8) / (width + gap));
  const rows = Math.floor((h - 2 * margin + gap + 1e-8) / (height + gap));
  if (columns < 1 || rows < 1) throw new RangeError('A label does not fit inside the paper margins.');
  const capacity = columns * rows;
  if (!Number.isInteger(skip) || skip < 0 || skip >= capacity) {
    throw new RangeError('Skip fewer than ' + capacity + ' positions on the first sheet.');
  }
  const pages = Array.from({ length: Math.max(1, Math.ceil((labels.length + skip) / capacity)) }, () => []);
  labels.forEach((lines, index) => {
    const slot = index + skip;
    const position = slot % capacity;
    pages[Math.floor(slot / capacity)].push({
      lines,
      x: margin + (position % columns) * (width + gap),
      y: margin + Math.floor(position / columns) * (height + gap),
    });
  });
  return { w, h, columns, rows, capacity, pages };
}

export function fitText(text, width, preferred, minSize = 1.8) {
  const letters = [...text];
  const estimate = letters.length * .72;
  const size = Math.max(minSize, Math.min(preferred, width / Math.max(1, estimate)));
  const maxLetters = Math.max(1, Math.floor(width / (size * .72) + 1e-8));
  const clipped = letters.length > maxLetters;
  return { size, clipped, text: clipped ? letters.slice(0, maxLetters - 1).join('') + '…' : text };
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const plot = get('plot');
  const NS = 'http://www.w3.org/2000/svg';
  const stats = get('stats');
  const sheet = get('sheet');
  const save = get('save');
  let validSheet = null;

  function shape(parent, tag, attributes, content) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (content !== undefined) node.textContent = content;
    parent.append(node);
    return node;
  }
  function showStats(entries) {
    stats.replaceChildren(...entries.map(([title, value]) => {
      const item = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = title;
      dd.textContent = value;
      item.append(dt, dd);
      return item;
    }));
  }
  function draw() {
    try {
      const dimensions = Object.fromEntries(['width', 'height', 'margin', 'gap', 'skip'].map(key => [key, get(key).valueAsNumber]));
      const { width, height, margin } = dimensions;
      const labels = readLabels(get('labels').value);
      const data = packLabels(get('paper').value, dimensions, labels);
      const sheetIndex = Math.min(Number(sheet.value), data.pages.length - 1);
      sheet.replaceChildren(...data.pages.map((_, index) => new Option('Sheet ' + (index + 1), String(index))));
      sheet.value = sheetIndex;
      const color = ['#9d6824', '#366557', '#345388', '#783e72'];
      plot.setAttribute('viewBox', '0 0 ' + data.w + ' ' + data.h);
      const artwork = shape(plot, 'g', { 'font-family': 'system-ui, sans-serif' });
      plot.replaceChildren(artwork);
      shape(artwork, 'rect', { width: data.w, height: data.h, fill: '#fff9ec' });
      shape(artwork, 'rect', {
        x: margin, y: margin, width: data.w - 2 * margin, height: data.h - 2 * margin,
        fill: 'none', stroke: '#ad9d7d', 'stroke-width': .28, 'stroke-dasharray': '1.1 .9',
      });
      let clipped = 0;
      for (const [index, label] of data.pages[sheetIndex].entries()) {
        const left = label.x;
        const top = label.y;
        const center = get('align').value === 'center';
        const textLeft = left + (center ? width * .5 : 4);
        shape(artwork, 'rect', { x: left, y: top, width, height, rx: .9, stroke: '#3e3b4a', 'stroke-width': .22, fill: '#fffdf7' });
        shape(artwork, 'rect', { x: left + 1.5, y: top + 2, width: 1.25, height: height - 4, fill: color[index % color.length] });
        const preferred = Math.min(6, height / (label.lines.length + 1.65));
        const heights = label.lines.map((text, line) => {
          const fit = fitText(text, width - 8, preferred * (line === 0 ? 1 : .69));
          if (fit.clipped) clipped++;
          return fit;
        });
        const pitch = preferred * 1.11;
        const y = top + height / 2 - (heights.length - 1) * pitch / 2;
        heights.forEach(({ text, size }, line) => {
          const caption = shape(artwork, 'text', {
            x: textLeft, y: y + line * pitch, fill: line === 0 ? '#211b2b' : '#514960',
            'font-size': size, 'dominant-baseline': 'middle', 'text-anchor': center ? 'middle' : 'start',
            'font-weight': line === 0 ? 750 : 500,
            style: 'fill:' + (line === 0 ? '#211b2b' : '#514960'),
          }, text);
          if (caption.getComputedTextLength() > width - 8) {
            caption.setAttribute('lengthAdjust', 'spacingAndGlyphs');
            caption.setAttribute('textLength', width - 8);
          }
        });
      }
      const pageText = 'Sheet ' + (sheetIndex + 1) + ' of ' + data.pages.length + ' · ' + data.columns + ' columns × ' + data.rows + ' rows.';
      get('status').textContent = clipped ? pageText + ' ' + clipped + ' long lines shortened to fit.' : pageText;
      showStats([['Per sheet', data.capacity], ['Filled', data.pages[sheetIndex].length], ['Sheets', data.pages.length]]);
      validSheet = { data, artwork, sheetIndex };
      save.disabled = false;
    } catch (error) {
      validSheet = null;
      plot.replaceChildren();
      stats.replaceChildren();
      get('status').textContent = error.message;
      save.disabled = true;
    }
  }
  for (const key of ['paper', 'width', 'height', 'margin', 'gap', 'skip', 'align', 'labels', 'sheet']) {
    get(key).addEventListener('input', draw);
  }
  save.addEventListener('click', () => {
    if (!validSheet) return;
    const { data, artwork, sheetIndex } = validSheet;
    const exportRoot = document.createElementNS(NS, 'svg');
    exportRoot.setAttribute('width', data.w + 'mm');
    exportRoot.setAttribute('height', data.h + 'mm');
    exportRoot.setAttribute('viewBox', '0 0 ' + data.w + ' ' + data.h);
    exportRoot.append(artwork.cloneNode(true));
    const file = new Blob([new XMLSerializer().serializeToString(exportRoot)], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tool-shelf-labels-' + (sheetIndex + 1) + '.svg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  draw();
  document.documentElement.dataset.ready = 'true';
}

if (typeof document !== 'undefined') {
  mountNotebook("Label stock planner", "Compare paper formats, margins and skipped slots before printing sheets.", "tool-library-shelf-label-layout", () => {
    const fields = {};
    const labels = {
      "Paper": "paper",
      "Width": "width",
      "Height": "height",
      "Margin": "margin",
      "Gap": "gap",
      "Used slots": "skip",
      "Alignment": "align",
      "Sheet": "sheet",
      "Print notes": "status"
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
