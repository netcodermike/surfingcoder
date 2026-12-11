import { $, field, button, on, download, audio, plot } from './ui.js';
import * as core from './src/core.js';

const voices = ['Kick','Snare','Hat'];
const levelIds = voices.map(name => name.toLowerCase() + '-level');
const levelFields = voices.map((name,index) => field(name+' level',levelIds[index],'range',100,'min="0" max="100"')).join('');
$('controls').innerHTML = field('Tempo','tempo','number',110,'min="30" max="240"')
  + field('Swing','swing','range',15,'min="0" max="45"')
  + levelFields
  + button('Play','play') + button('Stop','stop') + button('Save pattern','save')
  + field('Load JSON pattern','load','file','','accept="application/json"');

let pattern = structuredClone(core.initial);
let playing = false;
let generation = 0;
let audioContext;
let shownStep = -1;
let fileVersion = 0;
const timers = new Set();

const cells = voices.map((name, row) => {
  const heading = document.createElement('h3');
  heading.className = 'voice-label';
  heading.textContent = name;
  const grid = document.createElement('div');
  grid.className = 'cells';
  const pads = Array.from({length:16}, (_, step) => {
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.textContent = step + 1;
    pad.setAttribute('aria-label', name + ' step ' + (step + 1));
    pad.onclick = () => {
      pattern[row][step] = 1-pattern[row][step];
      draw();
    };
    return pad;
  });
  grid.append(...pads);
  $('visual').append(heading,grid);
  return pads;
});
$('result-title').textContent = 'Drum pattern';

function draw() {
  cells.forEach((row,r) => row.forEach((pad,c) => {
    pad.classList.toggle('on', Boolean(pattern[r][c]));
    pad.setAttribute('aria-pressed',String(Boolean(pattern[r][c])));
  }));
  $('metric').textContent = pattern.flat().filter(Boolean).length + ' hits';
  plot(pattern[0].map((v,i)=>v+pattern[1][i]*.6+pattern[2][i]*.3));
}

function showStep(step) {
  for (const row of cells) {
    row[shownStep]?.classList.remove('current-step');
    row[step]?.classList.add('current-step');
  }
  shownStep = step;
}

function hit(voice) {
  const c = audioContext;
  const volume = Number($(levelIds[voice]).value)/100;
  if (!volume) return;
  if (voice === 0) {
    const osc=c.createOscillator(), gain=c.createGain(), now=c.currentTime;
    osc.frequency.setValueAtTime(150,now);
    osc.frequency.exponentialRampToValueAtTime(45,now+.13);
    gain.gain.setValueAtTime(.4*volume,now);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.2);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(now+.22);
    return;
  }
  const buffer=c.createBuffer(1,Math.round(c.sampleRate*.18),c.sampleRate);
  const data=buffer.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*Math.exp(-i/(voice===1 ? 1800 : 350));
  const source=c.createBufferSource(), gain=c.createGain();
  source.buffer=buffer;
  gain.gain.value=(voice===1?.2:.12)*volume;
  source.connect(gain).connect(c.destination);
  source.start();
}

function schedule(delay, job) {
  const timer = setTimeout(() => {
    timers.delete(timer);
    job();
  }, delay);
  timers.add(timer);
}

function stop(message = 'Stopped.') {
  playing = false;
  generation++;
  timers.forEach(clearTimeout);
  timers.clear();
  showStep(-1);
  $('play').disabled = false;
  $('stop').disabled = true;
  $('status').textContent = message;
}

function cycle(token) {
  if (generation !== token) return;
  const bpm = $('tempo').valueAsNumber;
  const swing = $('swing').valueAsNumber / 100;
  try {
    core.stepTime(0,bpm,swing);
  } catch (error) {
    stop(error.message);
    return;
  }
  for (let i=0;i<16;i++) schedule(core.stepTime(i,bpm,swing)*1000, () => {
    showStep(i);
    pattern.forEach((row,voice) => { if (row[i]) hit(voice); });
  });
  schedule(240/bpm*1000, () => cycle(token));
}

on('play', async () => {
  if (playing) return;
  core.stepTime(0,$('tempo').valueAsNumber,$('swing').valueAsNumber/100);
  playing = true;
  const token = ++generation;
  $('play').disabled = true;
  $('stop').disabled = false;
  try {
    audioContext = await audio();
    if (generation !== token) return;
    $('status').textContent = 'Playing. Changes to tempo and swing apply on the next bar.';
    cycle(token);
  } catch (error) {
    if (generation === token) stop(error.message);
  }
});
on('stop', () => stop());
window.addEventListener('pagehide', () => stop());
on('save', () => download('drum-pattern.json',pattern));
$('load').onchange = async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  const token = ++fileVersion;
  try {
    if (file.size > 16384) throw new RangeError('Choose a JSON drum pattern under 16 KB.');
    const source = await file.text();
    if (token !== fileVersion) return;
    pattern = core.validate(JSON.parse(source));
    draw();
    $('status').textContent = 'Pattern loaded.';
  } catch (error) {
    if (token === fileVersion) $('status').textContent = error.message;
  }
};
$('stop').disabled = true;
draw();
