import { $, field, select, button, on, show, download, audio, plot, notes, hz, note } from './ui.js';
import { forms, progression, voicing } from './src/core.js';

$('controls').innerHTML = select('Key','key',notes.map((name,index) => [index,name])) +
  select('Blues form','form',Object.keys(forms)) + field('Tempo (BPM)','bpm','number',90,'min="35" max="220"') +
  select('Choruses','choruses',[1,2,3,4]) + button('Play chart','play') + button('Stop','stop') + button('Export chart','export');
const status = message => { $('status').textContent = message; };
let chart, active, generation = 0;

function highlight(bar) {
  for (const button of $('visual').querySelectorAll('button')) {
    if (Number(button.dataset.bar) === bar) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  }
}

function stopPlayback() {
  generation++;
  if (active) {
    const now = active.context.currentTime;
    clearInterval(active.timer);
    active.master.gain.setTargetAtTime(0, now, .01);
    for (const oscillator of active.voices) oscillator.stop(now + .04);
    active = null;
  }
  $('stop').disabled = true;
  highlight(null);
}

function draw() {
  stopPlayback();
  chart = progression(Number($('key').value), $('form').value);
  const grid = document.createElement('div');
  grid.className = 'pads blues-bars';
  for (const entry of chart) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.bar = entry.bar;
    const label = document.createElement('small');
    label.textContent = 'Bar ' + entry.bar;
    const chord = document.createElement('b');
    chord.textContent = notes[entry.root] + entry.quality;
    chip.append(label, chord);
    chip.onclick = () => play([entry], 1, true).catch(error => { stopPlayback(); status(error.message); });
    grid.append(chip);
  }
  $('visual').replaceChildren(grid);
  $('metric').textContent = notes[Number($('key').value)] + ' blues';
  show(chart.map(entry => `${String(entry.bar).padStart(2)}  ${notes[entry.root]}${entry.quality}  ${voicing(entry.root,entry.quality).map(note).join(' · ')}`).join('\n'));
  plot(chart.map(entry => entry.root - 6));
  status('Select a bar to hear its chord.');
}

async function play(bars, choruses, single = false) {
  stopPlayback();
  const run = generation;
  const tempo = $('bpm').valueAsNumber;
  if (!Number.isFinite(tempo) || tempo < 35 || tempo > 220) throw Error('Enter a tempo from 35 to 220 BPM.');
  const sound = await audio();
  if (run !== generation) return;
  const beat = 60 / tempo, barLength = single ? 2 * beat : 4 * beat;
  const master = sound.createGain();
  master.connect(sound.destination);
  const voices = [];
  const sequence = Array.from({ length: choruses }, () => bars).flat();
  const start = sound.currentTime + .04;
  for (const [index, entry] of sequence.entries()) {
    for (const [string, midi] of voicing(entry.root, entry.quality).entries()) {
      const voice = sound.createOscillator(), envelope = sound.createGain();
      voice.type = 'triangle';
      voice.frequency.value = hz(midi);
      const at = start + index * barLength + string * .013;
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(.08, at + .02);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + barLength * .72);
      voice.connect(envelope).connect(master);
      voice.start(at);
      voice.stop(at + barLength * .74);
      voices.push(voice);
    }
  }
  active = { context: sound, master, voices };
  $('stop').disabled = false;
  function tick() {
    const index = Math.max(0, Math.floor((sound.currentTime - start) / barLength));
    if (index >= sequence.length) {
      stopPlayback();
      status('Playback finished.');
      return;
    }
    const entry = sequence[index];
    highlight(entry.bar);
    status(single ? `Bar ${entry.bar} · ${notes[entry.root]}${entry.quality}` :
      `Chorus ${Math.floor(index / bars.length) + 1} / ${choruses} · bar ${entry.bar} / 12`);
  }
  active.timer = setInterval(tick, 55);
  tick();
}

for (const id of ['key','form']) $(id).addEventListener('change', draw);
on('play', () => play(chart, Number($('choruses').value)));
on('stop', () => { stopPlayback(); status('Stopped.'); });
on('export', () => download('blues-chart.json', chart));
window.addEventListener('pagehide', stopPlayback);
draw();
