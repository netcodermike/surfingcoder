import { display as showInsights } from './insights.js';
import { $, button, download, field, on, show } from './ui.js';
import { create, crossEntropy, predict, train, xor } from './dist/core.js';

$('controls').innerHTML = field('Learning rate','lr','number',.15,'min=".001" max="1" step="any"')
  + field('Epochs per step','epochs','number',1000,'min="1" max="10000"')
  + button('Train network','train') + button('Reset seed','reset') + button('Export weights','export');

const decision = $('canvas');
decision.setAttribute('aria-label','XOR decision boundary. Coordinates increase to the right and up.');
const historyPanel = document.createElement('section');
historyPanel.className = 'loss-panel';
const historyTitle = document.createElement('h3');
historyTitle.textContent = 'Training loss';
const lossChart = document.createElement('canvas');
lossChart.width = 1000;
lossChart.height = 250;
lossChart.setAttribute('aria-label','Cross-entropy loss versus completed epochs');
const lossText = document.createElement('p');
lossText.id = 'loss-summary';
historyPanel.append(historyTitle,lossChart,lossText);
decision.after(historyPanel);

const count = new Intl.NumberFormat('en');
const decimal = number => Number(number.toPrecision(5)).toString();
let model = create();
let history = [{epoch:0, loss:crossEntropy(model)}];

function chartColors() {
  const css = getComputedStyle(document.documentElement);
  const color = (name,fallback) => css.getPropertyValue('--' + name).trim() || fallback;
  return { background:color('canvas-bg','#0d1a24'), ink:color('ink','#d4e4ed'),
    line:color('accent','#a5e4cc'), grid:color('line','#415969') };
}

function drawDecision(colors) {
  const ctx = decision.getContext('2d');
  const left = 48, right = 986, top = 17, bottom = 324;
  ctx.fillStyle = colors.background;
  ctx.fillRect(0,0,decision.width,decision.height);
  for (let row = 0; row < 60; row++) for (let column = 0; column < 100; column++) {
    const x = column/99*2-1;
    const y = 1-row/59*2;
    const { y: probability } = predict(model,[x,y]);
    ctx.fillStyle = 'rgb(' + Math.round(56+124*probability) + ',' + Math.round(41+80*probability)
      + ',' + Math.round(76+156*probability) + ')';
    ctx.fillRect(left+column*(right-left)/100,top+row*(bottom-top)/60,(right-left)/100 + .5,(bottom-top)/60 + .5);
  }
  ctx.fillStyle = colors.ink;
  ctx.font = '20px system-ui';
  ctx.textAlign = 'center';
  for (const value of [-1,0,1]) {
    ctx.fillText(value, left + (right-left)*(value+1)/2 - (value===1?7:0), bottom+24);
    ctx.fillText(value, 24, bottom - (bottom-top)*(value+1)/2 + 6);
  }
}

function drawLoss(colors) {
  const ctx = lossChart.getContext('2d');
  const left=75, right=976, top=14, bottom=208;
  const xmax = Math.max(1,model.epochs);
  const ymax = Math.max(.01,...history.map(point=>point.loss));
  const x = epoch => left + (right-left)*epoch/xmax;
  const y = loss => bottom - (bottom-top)*loss/ymax;
  ctx.fillStyle = colors.background;
  ctx.fillRect(0,0,lossChart.width,lossChart.height);
  ctx.font = '20px system-ui';
  for (const fraction of [0,.5,1]) {
    const height = y(ymax*fraction);
    ctx.strokeStyle = colors.grid;
    ctx.beginPath();
    ctx.moveTo(left,height);
    ctx.lineTo(right,height);
    ctx.stroke();
    ctx.fillStyle = colors.ink;
    ctx.textAlign='right';
    ctx.fillText(decimal(ymax*fraction),left-8,height+7,left-12);
    ctx.textAlign = fraction===1 ? 'right' : 'center';
    ctx.fillText(count.format(Math.round(xmax*fraction)),x(xmax*fraction),bottom+30,right-left);
  }
  ctx.beginPath();
  for (const [index, point] of history.entries()) {
    if (index===0) ctx.moveTo(x(point.epoch),y(point.loss));
    else ctx.lineTo(x(point.epoch),y(point.loss));
  }
  ctx.strokeStyle = colors.line;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = colors.line;
  for (const point of history) {
    ctx.beginPath();
    ctx.arc(x(point.epoch),y(point.loss),4,0,Math.PI*2);
    ctx.fill();
  }
  const start = history[0].loss, latest = history.at(-1).loss;
  lossText.textContent = 'Cross-entropy · ' + decimal(start) + ' at 0 epochs · ' + decimal(latest) + ' at '
    + count.format(model.epochs) + ' epochs';
}

function draw() {
  const colors = chartColors();
  drawDecision(colors);
  drawLoss(colors);
  $('canvas').before(showInsights(...[xor.map(([x,y,target])=>[x,y,target,predict(model,[x,y]).y])]));
  $('metric').textContent = count.format(model.epochs) + ' epochs';
  show(xor.map(([x,y,target])=>x + ', ' + y + ' → ' + predict(model,[x,y]).y.toFixed(4) + ' · target ' + target).join('\n'));
}

on('train',()=>{
  const loss = train(model,$('epochs').valueAsNumber,$('lr').valueAsNumber);
  if (history.length >= 1001) history.splice(1,1);
  history.push({epoch:model.epochs,loss});
  draw();
});
on('reset',()=>{ model=create(); history=[{epoch:0,loss:crossEntropy(model)}]; draw(); });
on('export',()=>download('xor-network.json',model));
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
draw();
