import { $, audio, button, field, on, select, show } from './ui.js';
import { nextIndex,safeStream } from './dist/core.js';

$('controls').innerHTML=field('Local audio files','files','file','','multiple accept="audio/*"')
 +field('Radio stream URL','url','url','','placeholder="https://…/stream.mp3"')
 +button('Add stream','add')+button('Play / pause','play')+button('Previous track','previous')+button('Next track','next')
 +field('Volume','volume','range',65,'min="0" max="100"')+select('Queue order','order',['Sequential','Shuffle'])
 +'<p><a href="https://somafm.com/">Browse SomaFM internet radio ↗</a></p>';
const local=document.createElement('audio'),radio=document.createElement('audio');
for(const player of [local,radio]){player.controls=true;player.preload='none';player.volume=.65;$('visual').append(player);}
radio.hidden=true;
const trackLabel=document.createElement('label');
trackLabel.textContent='Queue track';trackLabel.htmlFor='queue-track';
const picker=document.createElement('select');picker.id='queue-track';
const remove=document.createElement('button');remove.id='remove-track';remove.type='button';remove.textContent='Remove selected track';
$('visual').prepend(trackLabel,picker,remove);

const canvas=$('canvas'),ctx=canvas.getContext('2d');
canvas.setAttribute('aria-label','Live frequency spectrum for local audio');
let queue=[],index=-1,player=local,revision=0,raf=0,analyser,frequencyStep=0;

function draw(){
  const selected=queue[index];
  $('metric').textContent=queue.length+(queue.length===1?' track':' tracks');
  $('result-title').textContent=selected?.name??'Playback queue';
  picker.replaceChildren(...(queue.length?queue.map((track,i)=>new Option((i+1)+'. '+track.name,i)):[new Option('No tracks','')]));
  picker.disabled=remove.disabled=!queue.length;
  if(selected)picker.value=index;
  show(!selected?'Add local audio files or a direct radio stream.':selected.local
    ?'Local file · Spectrum updates during playback.':'Radio stream · Spectrum is available for local files.');
}

function paintSpectrum(bins) {
  const styles=getComputedStyle(document.documentElement);
  const tint=(key,fallback)=>styles.getPropertyValue('--'+key).trim()||fallback;
  ctx.fillStyle=tint('canvas-bg','#0d1a24');
  ctx.fillRect(0,0,canvas.width,canvas.height);
  const left=54, right=946, top=25, bottom=306;
  ctx.strokeStyle=tint('line','#395b67');
  ctx.lineWidth=2;
  for(const fraction of [0,.25,.5,.75,1]){
    const y=bottom-(bottom-top)*fraction;
    ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
  }
  if(!bins) return;
  const step=(right-left)/bins.length;
  ctx.fillStyle=tint('accent','#a5e4cc');
  for(const [index,value] of bins.entries()){
    const height=(bottom-top)*value/255;
    ctx.fillRect(left+index*step,bottom-height,Math.max(1,step-3),height);
  }
  ctx.fillStyle=tint('ink','#eaf2f3');ctx.font='20px system-ui';
  for(const fraction of [0,.25,.5,.75,1]){
    ctx.textAlign=fraction===1?'right':fraction===0?'left':'center';
    ctx.fillText(Math.round(frequencyStep*bins.length*fraction)+' Hz',left+(right-left)*fraction,bottom+25);
  }
}

function stopSpectrum(){
  cancelAnimationFrame(raf);raf=0;
  paintSpectrum();
}
async function spectrum(){
  try{
    const context=await audio();
    if(player!==local||local.paused)return;
    if(!analyser){
      analyser=context.createAnalyser();analyser.fftSize=512;
      context.createMediaElementSource(local).connect(analyser);
      analyser.connect(context.destination);
      frequencyStep=context.sampleRate/analyser.fftSize;
    }
    const data=new Uint8Array(analyser.frequencyBinCount);
    function frame(){
      if(player!==local||local.paused){stopSpectrum();return;}
      analyser.getByteFrequencyData(data);
      paintSpectrum(data.subarray(0,64));
      raf=requestAnimationFrame(frame);
    }
    cancelAnimationFrame(raf);frame();
  }catch{stopSpectrum();}
}

function selectTrack(next){
  if(next===index)return;
  revision++;
  player.pause();
  stopSpectrum();
  index=next;
  const track=queue[index];
  if(!track){
    for(const item of [local,radio]){item.removeAttribute('src');item.load();}
    player=local;local.hidden=false;radio.hidden=true;
    draw();return;
  }
  player=track.local?local:radio;
  local.hidden=player!==local;radio.hidden=player!==radio;
  player.src=track.url;
  draw();
}

async function play(){
  const current=player, token=revision;
  if(index<0){$('status').textContent='Add a track or stream first.';return;}
  try{
    await current.play();
    if(revision===token)$('status').textContent='Playing · '+queue[index].name;
  }catch(error){
    if(revision===token)$('status').textContent=error.message;
  }
}

function move(next){
  if(next<0)return;
  selectTrack(next);
  return play();
}
$('files').onchange=()=>{
  for(const file of $('files').files)queue.push({name:file.name,url:URL.createObjectURL(file),local:true});
  $('files').value='';
  if(!queue.length)return;
  if(index<0)selectTrack(0);else draw();
};
on('add',()=>{
  const url=safeStream($('url').value);
  queue.push({name:new URL(url).hostname+' radio',url,local:false});
  $('url').value='';
  if(index<0)selectTrack(0);else draw();
});
on('play',()=>{
  if(player.paused||index<0)return play();
  player.pause();
  $('status').textContent='Paused';
});
on('next',()=>move(nextIndex(index,queue.length,$('order').value==='Shuffle')));
on('previous',()=>queue.length?move((index-1+queue.length)%queue.length):undefined);
picker.onchange=()=>{selectTrack(Number(picker.value));$('status').textContent='Track selected';};
on('remove-track',()=>{
  if(index<0)return;
  const removed=queue[index];
  player.pause();
  player.removeAttribute('src');
  player.load();
  const next=Math.min(index,queue.length-2);
  queue.splice(index,1);
  index=-2;
  selectTrack(next);
  if(removed.local)URL.revokeObjectURL(removed.url);
  $('status').textContent='Removed '+removed.name;
});
for(const item of [local,radio]){
  item.onended=()=>{if(item===player)$('next').click();};
  item.onerror=()=>{
    if(item===player&&item.hasAttribute('src'))$('status').textContent='Unable to play this source. Check its format, HTTPS, and availability.';
  };
}
local.onplay=spectrum;
local.onpause=stopSpectrum;
$('volume').oninput=()=>{local.volume=radio.volume=$('volume').valueAsNumber/100;};
new MutationObserver(()=>paintSpectrum()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
addEventListener('pagehide',event=>{
  player.pause();stopSpectrum();
  if(!event.persisted)for(const track of queue){if(track.local)URL.revokeObjectURL(track.url);}
});
draw();paintSpectrum();
