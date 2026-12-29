import { instruments, tabFor, tabNotes, tabText } from './src/tabs.js';
import { $, field, select, button, on, show, download, audio, plot, notes, hz, note } from './ui.js';
import { forms, progression } from './src/core.js';

$('controls').innerHTML = select('Instrument','instrument',Object.entries(instruments).map(([id,m])=>[id,m.label])) +
  select('Key','key',notes.map((name,index) => [index,name])) +
  select('Blues form','form',Object.keys(forms)) + field('Tempo (BPM)','bpm','number',90,'min="35" max="220"') +
  select('Choruses','choruses',[1,2,3,4]) + button('Play chart','play') + button('Stop','stop') + button('Download tab','tab-export') + button('Export chart','export');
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
  const instrument = $('instrument').value;
  const model = instruments[instrument];
  $('result-title').textContent = model.label + ' · ' + model.strings.join(' ');
  const guide = document.createElement('p');
  guide.className = 'tab-guide';
  guide.textContent = 'First string on top · 0 open · x mute. ' + ({
    guitar: 'Standard tuning. Lowercase e is the high E.',
    banjo: 'Open G tuning. Skip the short fifth string.',
    mandolin: 'Standard tuning. Fret both strings of each pair together.'
  })[instrument];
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
    const staff = document.createElement('span');
    staff.className = 'tab-staff';
    staff.setAttribute('aria-hidden','true');
    const frets = tabFor(instrument, entry);
    const instructions = frets.map((fret,i) => {
      const string = model.strings.at(-1-i);
      const row = document.createElement('span');
      row.className = 'tab-string';
      row.innerHTML = `<small>${string}</small><span>${fret}</span>`;
      staff.append(row);
      const action = fret === 'x' ? 'mute' : fret === '0' ? 'open' : 'fret '+fret;
      return `string ${i+1} ${string} ${action}`;
    });
    chip.setAttribute('aria-label',[label.textContent,chord.textContent,...instructions].join(', '));
    chip.append(label, chord, staff);
    chip.onclick = () => play([entry], 1, true).catch(error => { stopPlayback(); status(error.message); });
    grid.append(chip);
  }
  $('visual').replaceChildren(guide,grid);
  $('metric').textContent = notes[Number($('key').value)] + ' blues';
  show(chart.map(entry => `${String(entry.bar).padStart(2)}  ${notes[entry.root]}${entry.quality}  ${tabNotes(instrument,entry).map(note).join(' · ')}`).join('\n'));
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
    for (const [string, midi] of tabNotes($('instrument').value,entry).entries()) {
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

for (const id of ['key','form','instrument']) $(id).addEventListener('change', draw);
on('play', () => play(chart, Number($('choruses').value)));
on('stop', () => { stopPlayback(); status('Stopped.'); });
on('tab-export', () => {
  const instrument = $('instrument').value;
  const title = $('metric').textContent + ' · ' + $('form').value;
  const text = tabText(instrument,chart,entry => notes[entry.root]+entry.quality);
  download('blues-'+instrument+'.txt', title+'\n'+text, 'text/plain;charset=utf-8');
});
on('export', () => download('blues-chart.json', chart));
window.addEventListener('pagehide', stopPlayback);
draw();
