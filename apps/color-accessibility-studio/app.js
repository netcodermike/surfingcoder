import { display as showInsights } from './insights.js';
import { $, button, download, field, on, select, show } from './ui.js';
import { assess, formatContrast, luminance, suggestForeground } from './dist/core.js';

$('controls').innerHTML=field('Foreground color','fg','color','#a879e8')
  + field('Background color','bg','color','#27222f')
  + select('Foreground suggestion target','target',[
    ['4.5','AA normal text · 4.5:1'],['7','AAA normal text · 7:1'],['3','AA large text · 3:1'],
  ])
  + button('Apply suggested foreground','apply')
  + button('Swap colors','swap') + button('Export CSS tokens','export');

const canvas=$('canvas');
canvas.hidden=true;
const metric=$('metric'), preview=$('visual'), hint=$('status'), apply=$('apply');
const sample=document.createElement('div');
sample.className='panel color-sample';
const large=document.createElement('h3');
large.textContent='Large text at 28 pixels';
const regular=document.createElement('p');
regular.textContent='This body text uses your foreground and background. Try a different pair to see how legibility changes.';
sample.append(large,regular);
const scale=document.createElement('div');
scale.className='luminance-comparison';
const lumas=['Foreground','Background'].map(name=>{
  const group=document.createElement('div'), caption=document.createElement('span');
  caption.textContent=name;
  const strength=document.createElement('meter');
  strength.min=0;
  strength.max=1;
  strength.setAttribute('aria-label',name+' relative luminance');
  group.append(caption,strength);
  scale.append(group);
  return strength;
});
preview.append(sample,scale);
let suggestion;

function draw() {
  const foreground=$('fg').value, background=$('bg').value;
  const target=Number($('target').value);
  const result=assess(foreground,background);
  metric.textContent=formatContrast(result.ratio)+' : 1';
  sample.style.color=foreground;
  sample.style.background=background;
  lumas[0].value=luminance(foreground);
  lumas[1].value=luminance(background);
  suggestion=suggestForeground(foreground,background,target);
  apply.disabled=!suggestion||suggestion===foreground;
  hint.textContent=!suggestion?'This background makes the selected target unreachable.'
    : suggestion===foreground?'The current foreground meets the selected target.'
      :'Suggested foreground '+suggestion.toUpperCase()+' · '+formatContrast(assess(suggestion,background).ratio)+' : 1';
  $('visual').after(showInsights(...[foreground,background,target,assess,formatContrast]));
  const pass=value=>value?'PASS':'FAIL';
  show([
    'AA normal text · '+pass(result.normalAA),
    'AAA normal text · '+pass(result.normalAAA),
    'AA large text · '+pass(result.largeAA),
    'AAA large text · '+pass(result.largeAAA),
    '',
    'WCAG 2.2 contrast. Large text means at least 18pt regular or 14pt bold.',
  ].join('\n'));
}

$('fg').addEventListener('input',draw);
$('bg').addEventListener('input',draw);
$('target').addEventListener('change',draw);
on('apply',()=>{if(suggestion){$('fg').value=suggestion;draw();}});
on('swap',()=>{
  const previous=$('fg').value;
  $('fg').value=$('bg').value;
  $('bg').value=previous;
  draw();
});
on('export',()=>download('color-tokens.css',':root {\n  --foreground: '+$('fg').value+';\n  --background: '+$('bg').value+';\n}\n','text/css'));
draw();
