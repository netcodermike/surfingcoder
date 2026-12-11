import { $, audio, button, hz, on, select, show } from './ui.js';
import { intervals, notesFor, pools, question, score } from './dist/core.js';

$('controls').innerHTML=select('Playback mode','mode',['Ascending','Descending','Harmonic'])
 +select('Interval set','pool',[['full','All 12 intervals'],['foundations','Foundations'],['seconds','Seconds and thirds']])
 +button('New question','new')+button('Listen again','again')+button('Reset score','reset');
$('canvas').hidden=true;
$('result-title').textContent='Identify the interval';
const pads=document.createElement('div');
pads.className='pads interval-pads';
$('visual').append(pads);
let current, heard=false, answered=false, correct=0, total=0, streak=0, best=0, voices=[], generation=0;

function stop() {
  generation++;
  for (const voice of voices) { try { voice.stop(); } catch {} }
  voices=[];
}

function draw() {
  $('metric').textContent=correct+' / '+total;
  show('Session accuracy '+score(correct,total)+'% · Streak '+streak+' · Best '+best);
  for (const option of pads.children) option.disabled=!heard||answered;
}

function setPool() {
  stop();
  current=question(Math.random(),Math.random(),pools[$('pool').value]);
  heard=answered=false;
  pads.replaceChildren(...pools[$('pool').value].map(interval=>{
    const option=document.createElement('button');
    option.type='button';option.dataset.answer=interval;option.textContent=intervals[interval];
    option.addEventListener('click',()=>{
      if (!heard||answered) return;
      answered=true; total++;
      const ok=interval===current.interval;
      if(ok){correct++;streak++;best=Math.max(best,streak);}else streak=0;
      $('status').textContent=(ok?'Correct · ':'Answer · ')+intervals[current.interval];
      option.classList.toggle('correct',ok);
      option.classList.toggle('wrong',!ok);
      draw();
    });
    return option;
  }));
  $('status').textContent='Play the question before choosing an answer.';
  draw();
}

async function play() {
  stop();
  const revision=generation, pitches=notesFor(current,$('mode').value);
  const context=await audio();
  if (revision!==generation) return;
  const start=context.currentTime+.02;
  for (const {midi,delay} of pitches) {
    const osc=context.createOscillator(),gain=context.createGain(),when=start+delay;
    osc.frequency.value=hz(midi);
    gain.gain.setValueAtTime(0,when);
    gain.gain.linearRampToValueAtTime(.1,when+.018);
    gain.gain.exponentialRampToValueAtTime(.001,when+.59);
    osc.connect(gain).connect(context.destination);
    osc.start(when);osc.stop(when+.64);voices.push(osc);
  }
  heard=true;
  if (!answered) $('status').textContent='Choose the interval you heard.';
  draw();
}

$('pool').addEventListener('change',setPool);
$('mode').addEventListener('change',()=>{
  stop();heard=false;
  $('status').textContent='Listen again to hear the new playback mode.';
  draw();
});
on('new',async()=>{setPool();await play();});
on('again',play);
on('reset',()=>{correct=total=streak=best=0;setPool();});
addEventListener('pagehide',stop);
setPool();
