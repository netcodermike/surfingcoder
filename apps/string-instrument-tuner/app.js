import { $, audio, button, field, microphone, note, on, select, show, tone } from './ui.js';
import { estimatePitch, parseTuning, pitchInfo, tunings } from './dist/core.js';

$('controls').innerHTML=select('Instrument','instrument',Object.keys(tunings))
 +field('A4 reference (Hz)','reference','number',440,'min="400" max="480" step="any"')
 +field('Custom MIDI string notes (optional)','custom','text','','placeholder="40,45,50,55,59,64"')
 +select('Reference string','string',tunings.Guitar.map(m=>[m,note(m)]))
 +select('Tuning mode','tuning-mode',[['chromatic','Nearest chromatic note'],['selected','Selected string']])
 +button('Play selected string','reference-tone')+button('Start microphone','start')+button('Stop microphone','stop');
$('result-title').textContent='Pitch and tuning';
$('canvas').hidden=true;
const scale=document.createElement('div');
scale.className='tuning-scale';
scale.innerHTML='<div class="tuning-track" aria-hidden="true"><i></i></div><div class="tuning-labels"><span>−50¢</span><span>In tune</span><span>+50¢</span></div>';
$('visual').append(scale);
const marker=scale.querySelector('i');
let stream,source,analyser,raf,latest=null,revision=0;

function reference() {
  const hz=$('reference').valueAsNumber;
  if(!Number.isFinite(hz)||hz<400||hz>480)throw new RangeError('Choose an A4 reference from 400 to 480 Hz.');
  return hz;
}

function rebuild() {
  try {
    const custom=$('custom').value.trim();
    const strings=custom?parseTuning(custom):tunings[$('instrument').value];
    const chosen=$('string').value;
    $('string').replaceChildren(...strings.map(midi=>new Option(note(midi),midi)));
    if(strings.includes(Number(chosen)))$('string').value=chosen;
    $('status').textContent='';
    draw();
  } catch(error){$('status').textContent=error.message;}
}

function draw() {
  try {
    const a4=reference(), target=$('tuning-mode').value==='selected'?Number($('string').value):undefined;
    $('metric').textContent=target===undefined?'—':note(target);
    marker.hidden=latest===null;
    if(latest===null){
      show(target===undefined?'Play a single steady note near the microphone.'
        :'Target '+note(target)+' · '+(a4*2**((target-69)/12)).toFixed(2)+' Hz');
      return;
    }
    const info=pitchInfo(latest,a4,target);
    const { cents }=info;
    $('metric').textContent=note(info.midi);
    marker.style.left=Math.max(0,Math.min(100,cents+50))+'%';
    show(latest.toFixed(2)+' Hz · '+(cents>=0?'+':'')+cents.toFixed(1)+' cents\n'
      +(Math.abs(cents)<5?'In tune':cents<0?'Tune up':'Tune down'));
  } catch(error){marker.hidden=true;show(error.message);}
}

function stop(announce=true) {
  revision++;
  cancelAnimationFrame(raf);
  source?.disconnect();
  stream?.getTracks().forEach(track=>track.stop());
  stream=source=analyser=null;
  latest=null;
  $('stop').disabled=true;
  if(announce)$('status').textContent='Microphone stopped.';
  draw();
}

$('start').onclick=async()=>{
  stop(false);
  const request=revision;
  $('stop').disabled=false;
  $('status').textContent='Waiting for microphone access…';
  try{
    const granted=await microphone();
    if(request!==revision){granted.getTracks().forEach(track=>track.stop());return;}
    stream=granted;
    const context=await audio();
    if(request!==revision)return;
    analyser=context.createAnalyser();
    analyser.fftSize=8192;
    source=context.createMediaStreamSource(stream);
    source.connect(analyser);
    const raw=new Float32Array(8192), downsampled=new Float32Array(2048);
    let last=0;
    function frame(now){
      if(request!==revision)return;
      if(now-last>=120){
        last=now;
        analyser.getFloatTimeDomainData(raw);
        for(let index=0;index<downsampled.length;index++){
          const i=index*4;
          downsampled[index]=(raw[i]+raw[i+1]+raw[i+2]+raw[i+3])/4;
        }
        latest=estimatePitch(downsampled,context.sampleRate/4);
        draw();
      }
      raf=requestAnimationFrame(frame);
    }
    raf=requestAnimationFrame(frame);
    $('status').textContent='Microphone active · Audio stays on this device.';
  }catch(error){
    if(request===revision){stop(false);$('status').textContent=error.message;}
  }
};
for(const id of ['instrument','custom'])$(id).addEventListener('change',rebuild);
for(const id of ['reference','string','tuning-mode'])$(id).addEventListener('input',draw);
on('reference-tone',()=>{
  const custom=$('custom').value.trim();
  if(custom)parseTuning(custom);
  return tone(reference()*2**((Number($('string').value)-69)/12),0,1);
});
$('stop').onclick=()=>stop();
addEventListener('pagehide',()=>stop(false));
stop(false);
