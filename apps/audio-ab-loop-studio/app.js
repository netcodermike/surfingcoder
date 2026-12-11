import { $, button, field, on, show } from './ui.js';
import { formatTime, initialMarkers, loopBounds } from './dist/core.js';

$('controls').innerHTML=field('Local recording','file','file','','accept="audio/*"')
 +field('A marker (seconds)','a','number',0,'min="0" step="any"')
 +field('B marker (seconds)','b','number',10,'min="0" step="any"')
 +field('Playback speed','speed','range',100,'min="50" max="150"')
 +button('Set A at playhead','seta')+button('Set B at playhead','setb')
 +button('Loop selection','loop')+button('Stop loop','stop');
const player=document.createElement('audio');
player.controls=true;
player.preload='metadata';
const label=document.createElement('label');
label.textContent='Seek within the recording';
label.htmlFor='seek';
const seek=document.createElement('input');
seek.type='range';seek.id='seek';seek.min='0';seek.max='1';seek.step='any';seek.disabled=true;
$('visual').append(player,label,seek);
$('result-title').textContent='Recording timeline';
const canvas=$('canvas'),ctx=canvas.getContext('2d');
canvas.setAttribute('aria-label','Loop markers and recording playhead');
let owned=null, active=null, raf=0;

function validDuration(){
  return Number.isFinite(player.duration)&&player.duration>0;
}
function draw(){
  const style=getComputedStyle(document.documentElement);
  const theme=(key,value)=>style.getPropertyValue('--'+key).trim()||value;
  ctx.fillStyle=theme('canvas-bg','#0d1a24');
  ctx.fillRect(0,0,canvas.width,canvas.height);
  const left=68,right=932;
  ctx.strokeStyle=theme('line','#536877');
  ctx.lineWidth=4;
  ctx.beginPath();ctx.moveTo(left,165);ctx.lineTo(right,165);ctx.stroke();
  if(!validDuration())return;
  const x=time=>left+(right-left)*Math.max(0,Math.min(player.duration,time))/player.duration;
  const a=active?.a??$('a').valueAsNumber,b=active?.b??$('b').valueAsNumber;
  if(Number.isFinite(a)&&Number.isFinite(b)&&b>a){
    ctx.fillStyle='#61b99b';
    ctx.globalAlpha=.33;ctx.fillRect(x(a),115,x(b)-x(a),100);ctx.globalAlpha=1;
  }
  ctx.textAlign='center';
  ctx.font='bold 34px system-ui';
  for(const [name,value,color,y] of [['A',a,'#73ddc3',93],['B',b,'#cfa2f0',256],['Now',player.currentTime,'#ffd48a',306]]){
    if(!Number.isFinite(value))continue;
    const position=x(value);
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(position,115);ctx.lineTo(position,215);ctx.stroke();
    ctx.fillText(name+' · '+formatTime(value),Math.max(134,Math.min(866,position)),y);
  }
  seek.value=String(player.currentTime);
}
function report(){
  if(!validDuration()){show('Load a local recording to mark a practice loop.');return;}
  const text='Duration '+formatTime(player.duration)+' · Speed '+player.playbackRate.toFixed(2)+'×';
  show(text+(active?'\nActive loop '+formatTime(active.a)+'–'+formatTime(active.b):''));
}
function stop(){
  active=null;
  cancelAnimationFrame(raf);
  player.pause();
  draw();report();
}
function enforce(){
  if(active&&player.currentTime>=active.b)player.currentTime=active.a;
}
function tick(){
  if(!active||player.paused)return;
  enforce();draw();
  raf=requestAnimationFrame(tick);
}
function schedule(){
  cancelAnimationFrame(raf);
  if(active&&!player.paused)raf=requestAnimationFrame(tick);
}
$('file').onchange=()=>{
  const file=$('file').files[0];
  if(!file)return;
  stop();
  if(owned)URL.revokeObjectURL(owned);
  owned=URL.createObjectURL(file);
  player.src=owned;
  seek.disabled=true;
  $('result-title').textContent=file.name;
};
player.onloadedmetadata=()=>{
  if(!validDuration())return;
  const {a,b}=initialMarkers(player.duration);
  $('a').value=a;$('b').value=b;
  seek.max=String(player.duration);seek.disabled=false;
  $('metric').textContent=formatTime(player.duration);
  draw();report();
};
player.onerror=()=>{$('status').textContent='This recording could not be decoded.';};
player.ontimeupdate=()=>{enforce();draw();};
player.onplay=schedule;
player.onpause=()=>cancelAnimationFrame(raf);
player.onended=()=>{
  if(active){player.currentTime=active.a;player.play().catch(error=>{stop();$('status').textContent=error.message;});}
};
seek.oninput=()=>{if(validDuration())player.currentTime=seek.valueAsNumber;draw();};
canvas.addEventListener('click',event=>{
  if(!validDuration())return;
  const bounds=canvas.getBoundingClientRect();
  const x=(event.clientX-bounds.left)/bounds.width*canvas.width;
  player.currentTime=Math.max(0,Math.min(1,(x-68)/864))*player.duration;
  draw();
});
for(const [id,field] of [['seta','a'],['setb','b']])on(id,()=>{
  if(!validDuration())throw new Error('Choose an audio recording first.');
  $(field).value=player.currentTime;
  draw();
});
for(const id of ['a','b'])$(id).oninput=draw;
on('loop',async()=>{
  if(!validDuration())throw new Error('Choose a playable audio recording first.');
  const range=loopBounds($('a').valueAsNumber,$('b').valueAsNumber,player.duration);
  active=range;
  player.currentTime=range.a;
  try{await player.play();}catch(error){stop();throw error;}
  if(active===range){$('status').textContent='Loop active';draw();report();}
});
on('stop',()=>{stop();$('status').textContent='Stopped';});
$('speed').oninput=()=>{
  player.playbackRate=$('speed').valueAsNumber/100;
  player.preservesPitch=true;
  report();
};
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
addEventListener('pagehide',event=>{stop();if(!event.persisted&&owned)URL.revokeObjectURL(owned);});
draw();report();
