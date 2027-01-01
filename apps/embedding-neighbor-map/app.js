import { display as showInsights } from './insights.js';
import { $, area, button, download, field, on, select, show } from './ui.js';
import { buildMap } from './src/core.js';

const sample = 'Ocean waves reach the coast\nCoastal waves carry swell energy\nDatabase indexes improve queries\nQuery planners choose database indexes\nA guitar string vibrates at a frequency';
$('controls').innerHTML = area('One document per line','docs',sample)
  + field('Minimum similarity (%)','cutoff','number',0,'min="0" max="100" step="any"')
  + select('Highlight a document','focus',[['all','All documents']])
  + button('Build neighbor map','build') + button('Export vectors','export');
$('docs').maxLength = 24000;

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const focus = $('focus');
let model;

function paint() {
  const records = model.documents;
  const selected = focus.value === 'all' ? null : Number(focus.value);
  $('canvas').after(showInsights(...[model,selected??0]));
  const style = getComputedStyle(document.documentElement);
  const theme = (key, fallback) => style.getPropertyValue('--' + key).trim() || fallback;
  ctx.fillStyle = theme('canvas-bg', '#0d1a24');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const centerX = canvas.width / 2, centerY = canvas.height / 2;
  const points = records.map((_,i) => {
    const angle = 2 * Math.PI * i / records.length - Math.PI / 2;
    return [centerX + Math.cos(angle) * 390, centerY + Math.sin(angle) * 135];
  });
  const edges = new Map();
  for (let index = 0; index < records.length; index++) {
    const matches = records[index].matches;
    if (selected !== null && index !== selected) continue;
    for (const match of selected === null ? matches.slice(0,1) : matches) {
      const key = index < match.index ? index + '-' + match.index : match.index + '-' + index;
      edges.set(key,{index, match});
    }
  }
  for (const {index,match} of edges.values()) {
    ctx.strokeStyle = theme('accent', '#a5e4cc');
    ctx.globalAlpha = .34 + .66 * match.similarity;
    ctx.lineWidth = 1.5 + 7 * match.similarity;
    ctx.beginPath();
    ctx.moveTo(...points[index]);
    ctx.lineTo(...points[match.index]);
    ctx.stroke();
  }

  const active = selected === null ? null : new Set([selected, ...records[selected].matches.map(item=>item.index)]);
  const radius = records.length <= 20 ? 18 : records.length <= 45 ? 10 : 5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  points.forEach(([x,y],i) => {
    const isSelected = i === selected;
    const nodeRadius = isSelected ? 23 : radius;
    ctx.globalAlpha = !active || active.has(i) ? 1 : .22;
    ctx.fillStyle = isSelected ? '#f8cd86' : theme('accent', '#a5e4cc');
    ctx.beginPath();
    ctx.arc(x,y,nodeRadius,0,Math.PI*2);
    ctx.fill();
    if (records.length <= 45 || active?.has(i)) {
      ctx.fillStyle = isSelected ? '#172638' : theme('chart-marker-text', '#102923');
      ctx.font = nodeRadius >= 18 ? 'bold 17px system-ui' : 'bold 12px system-ui';
      ctx.fillText(i+1,x,y);
    }
  });
  ctx.globalAlpha = 1;
  canvas.setAttribute('aria-label', selected === null
    ? 'Document graph. Lines join the strongest matching documents.'
    : 'Document graph highlighting document ' + (selected + 1) + ' and its matching documents.');
  show(records.flatMap((record,index) => {
    if (selected !== null && selected !== index) return [];
    const matches = record.matches.length
      ? record.matches.map(match => '   ' + (match.similarity*100).toFixed(1) + '% → ' + (match.index+1) + '. ' + match.text).join('\n')
      : '   No matching documents at this threshold.';
    return [(index+1) + '. ' + record.text + '\n' + matches];
  }).join('\n\n'));
}

function build() {
  const text = $('docs').value;
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const minimum = $('cutoff').valueAsNumber;
  if (lines.length < 2 || lines.length > 100 || text.length > 24000) {
    throw new RangeError('Use 2–100 documents with up to 24,000 characters in total.');
  }
  const previous = focus.value;
  model = buildMap(lines,minimum/100);
  focus.replaceChildren(new Option('All documents','all'), ...lines.map((line,index)=>
    new Option((index+1) + '. ' + line.slice(0,54),index)));
  focus.value = previous === 'all' || Number(previous) < lines.length ? previous : 'all';
  $('export').disabled=false;
  $('metric').textContent = model.vocab.length + ' terms';
  $('status').textContent = 'Lexical similarity compares shared terms. Line thickness follows cosine similarity.';
  paint();
}
on('build',build);
focus.addEventListener('change',paint);
// A changed dataset must be rebuilt before it can be exported.
$('controls').addEventListener('input',event=>{
  if(event.target.id==='focus')return;
  $('export').disabled=true;
  $('status').textContent='Inputs changed. Rebuild to update the chart and enable export.';
});
on('export',()=>download('tfidf-vectors.json',{
  documents:model.documents.map(document=>document.text), vocab:model.vocab, values:model.values
}));
new MutationObserver(()=>{if (model) paint();}).observe(document.documentElement,{
  attributes:true,attributeFilter:['data-theme']
});
build();
