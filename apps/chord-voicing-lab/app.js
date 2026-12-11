import { $, audio, button, download, hz, note, notes, on, select, show } from './ui.js';
import { chord, motion, qualities } from './dist/core.js';

const roots=notes.map((name,index)=>[index,name]);
const names=Object.keys(qualities);
$('controls').innerHTML=select('First root','root',roots)+select('First quality','quality',names)
  +select('First bass position','inversion',[['0','Root position']])
  +select('Second root','root2',roots)+select('Second quality','quality2',names)
  +select('Second bass position','inversion2',[['0','Root position']])
  +button('Compare voicings','compare')+button('Play sequence','play')+button('Export notes','export');
$('root2').value='5';
$('quality').value='Major7';
$('quality2').value='Major7';
$('result-title').textContent='Voice motion from low to high';

let pair, playing=[], generation=0;
const canvas=$('canvas');
const ctx=canvas.getContext('2d');
canvas.setAttribute('aria-label','Pitch diagram. Lines connect corresponding voices in the two chords.');

function refreshInversion(quality,id) {
  const field=$(id), previous=Number(field.value);
  const count=qualities[$(quality).value].length;
  const labels=['Root position','1st inversion','2nd inversion','3rd inversion','4th inversion'];
  field.replaceChildren(...labels.slice(0,count).map((label,index)=>new Option(label,index)));
  field.value=Math.min(previous,count-1);
}

function plotVoices(lines,pair) {
  const style=getComputedStyle(document.documentElement);
  const theme=(name,fallback)=>style.getPropertyValue('--'+name).trim()||fallback;
  const [left,right]=[165,835];
  const all=pair.flat();
  const low=Math.min(...all)-2, high=Math.max(...all)+2;
  const y=midi=>315-(midi-low)/(high-low)*270;
  ctx.fillStyle=theme('canvas-bg','#0d1a24');
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle=theme('line','#486172');
  ctx.lineWidth=1;
  ctx.textAlign='center';
  ctx.font='bold 19px system-ui';
  for (const [index,x] of [left,right].entries()) {
    ctx.beginPath();ctx.moveTo(x,36);ctx.lineTo(x,328);ctx.stroke();
    ctx.fillStyle=theme('ink','#eaf2f3');
    ctx.fillText(index?'Second chord':'First chord',x,26);
  }
  const palette=['#49bfae','#c4a1f2','#f6c279','#93bcff','#eea3cb'];
  for (const [index,entry] of lines.entries()) {
    const color=palette[index%palette.length];
    const {from,to}=entry;
    if (from!==null&&to!==null) {
      ctx.beginPath();ctx.moveTo(left,y(from));ctx.lineTo(right,y(to));
      ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
    }
    for (const [x,midi,direction] of [[left,from,-1],[right,to,1]]) {
      if (midi===null) continue;
      ctx.fillStyle=color;
      ctx.beginPath();ctx.arc(x,y(midi),8,0,Math.PI*2);ctx.fill();
      ctx.textAlign=direction===1?'left':'right';
      ctx.font='bold 17px system-ui';
      ctx.fillText(note(midi),x+direction*18,y(midi)+6);
    }
  }
}

function draw() {
  for (const [quality,id] of [['quality','inversion'],['quality2','inversion2']]) refreshInversion(quality,id);
  pair=[chord(Number($('root').value),$('quality').value,Number($('inversion').value)),
    chord(Number($('root2').value),$('quality2').value,Number($('inversion2').value))];
  const lines=motion(...pair);
  $('metric').textContent=notes[Number($('root').value)]+' → '+notes[Number($('root2').value)];
  show(pair.map((notes,index)=>(index+1)+': '+notes.map(note).join(' · ')).join('\n')+'\n\n'+lines.map(line=>{
    if (line.from===null) return 'Entered · '+note(line.to);
    if (line.to===null) return 'Released · '+note(line.from);
    return note(line.from)+' → '+note(line.to)+' ('+(line.semitones>0?'+':'')+line.semitones+' semitones)';
  }).join('\n'));
  plotVoices(lines,pair);
}

function stop() {
  generation++;
  for (const osc of playing) { try { osc.stop(); } catch {} }
  playing=[];
}

async function audition() {
  stop();
  const request=generation, snapshot=pair;
  const context=await audio();
  if (request!==generation) return;
  const start=context.currentTime+.02;
  for (const [index,notes] of snapshot.entries()) for (const midi of notes) {
    const oscillator=context.createOscillator(), gain=context.createGain(), at=start+index*1.05;
    oscillator.type='triangle';
    oscillator.frequency.value=hz(midi);
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(.04,at+.025);
    gain.gain.exponentialRampToValueAtTime(.001,at+.85);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at+.9);
    playing.push(oscillator);
  }
}

for (const id of ['root','quality','inversion','root2','quality2','inversion2']) $(id).addEventListener('change',()=>{stop();draw();});
on('compare',draw);
on('play',audition);
on('export',()=>download('voicings.json',pair));
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
addEventListener('pagehide',stop);
draw();
