import { instruments, tabFor, tabNotes, tabText } from './src/tabs.js?v=genres1';
import { keyboards, fingering, isBlack, fingerText, keyboardText } from './src/keyboard.js?v=genres1';
import { $, field, select, button, on, show, download, audio, plot, hz } from './ui.js?v=genres1';
import { genres, forms, progression, keys, pitch, chordName } from './src/core.js?v=genres1';

const instrumentChoices = [...Object.entries(instruments).map(([id,m])=>[id,m.label]), ...Object.entries(keyboards)];
const control = html => '<div class="choice">'+html+'</div>';
const setting = html => '<div class="setting">'+html+'</div>';
$('controls').innerHTML =
  control(select('Genre','genre',Object.keys(genres))) + control(select('Progression','form',[])) +
  control(select('Instrument','instrument',instrumentChoices)) +
  control(select('Key','key',keys.map((name,index)=>[index,name]))) +
  '<label id="bass-control" hidden><input type="checkbox" id="bass" checked> Left-hand bass</label>' +
  setting(field('Tempo (BPM)','bpm','number',90,'min="35" max="220"')) +
  setting(select('Cycles','choruses',[1,2,3,4])) +
  '<div class="actions">'+button('Play chart','play')+button('Stop','stop')+'</div>' +
  '<div class="actions export">'+button('Download tab','tab-export')+button('Export chart','export')+'</div>';

const status = message => { $('status').textContent = message; };
const key = () => Number($('key').value);
const instrument = () => $('instrument').value;
const isKeyboard = () => Object.hasOwn(keyboards,instrument());
const name = entry => chordName(key(),$('form').value,entry);
const hands = entry => fingering(entry,$('bass').checked);
const title = () => [$('genre').value,$('form').value,'Key of '+keys[key()]].join(' · ');
let chart, active, generation = 0;

function pitches(entry) {
  if (!isKeyboard()) return tabNotes(instrument(),entry);
  const {left,right} = hands(entry);
  return [...(left ? [left.midi] : []),...right.map(n=>n.midi)];
}

function el(tag,cls,text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showKeyboard(entry) {
  const {left,right} = hands(entry);
  const keysView = el('div','piano');
  keysView.setAttribute('aria-hidden','true');
  let white = 0;
  for (let midi=60; midi<84; midi++) {
    const black = isBlack(midi);
    const key = el('span',black?'black':'white');
    key.style.left = (100*(white-(black ? .31 : 0))/14)+'%';
    if (!black) white++;
    const pressed = right.find(t=>t.midi===midi);
    if (pressed) {
      key.classList.add('pressed');
      key.textContent = pressed.finger;
    } else if (midi%12===0) key.textContent = pitch(midi);
    keysView.append(key);
  }
  const head = el('div','hand-notes');
  head.append(el('strong','',`Bar ${entry.bar} · ${name(entry)}`),
    el('span','','RH '+right.map(t=>fingerText(t,entry,name(entry))).join('  ')));
  if (left) head.append(el('span','bass-note','LH '+fingerText(left,entry,name(entry))));
  $('keyboard').replaceChildren(head,keysView);
}

function barButton(entry) {
  const chip = el('button','chip');
  chip.type = 'button';
  chip.dataset.bar = entry.bar;
  const degree = forms[$('form').value][entry.bar-1].label;
  chip.append(el('small','',entry.bar+' · '+degree),el('b','',name(entry)));
  const instructions = ['Bar '+entry.bar,name(entry)];
  if (isKeyboard()) {
    const {left,right} = hands(entry);
    const line = el('span','fingers');
    for (const tone of right) {
      const row = el('span','finger');
      row.append(el('span','',pitch(tone.midi,entry,name(entry))),el('span','digit',tone.finger));
      line.append(row);
    }
    if (left) line.append(el('span','bass-note','LH '+pitch(left.midi,entry,name(entry))+' · '+left.finger));
    chip.append(line);
    instructions.push('Right hand '+right.map(t=>fingerText(t,entry,name(entry))).join(', '));
    if (left) instructions.push('Left hand '+fingerText(left,entry,name(entry)));
  } else {
    const staff = el('span','tab-staff');
    tabFor(instrument(),entry).forEach((fret,i)=>{
      const string = instruments[instrument()].strings.at(-1-i);
      const row = el('span','tab-string');
      row.append(el('small','',string),el('span','',fret));
      staff.append(row);
      const action = fret === 'x' ? 'mute' : fret === '0' ? 'open' : 'fret '+fret;
      instructions.push(`string ${i+1} ${string} ${action}`);
    });
    chip.append(staff);
  }
  chip.setAttribute('aria-label',instructions.join(', '));
  chip.onclick = () => play([entry],1,true).catch(error=>{ stopPlayback(); status(error.message); });
  return chip;
}

function highlight(bar) {
  for (const chip of $('visual').querySelectorAll('button')) {
    if (Number(chip.dataset.bar) === bar) chip.setAttribute('aria-current','true');
    else chip.removeAttribute('aria-current');
  }
  if (bar && isKeyboard()) showKeyboard(chart[bar-1]);
}

function changeGenre() {
  const names = genres[$('genre').value];
  $('form').replaceChildren(...names.map(n=>new Option(n,n)));
  draw();
}

function draw() {
  stopPlayback();
  const form = $('form').value;
  chart = progression(key(),form);
  const model = instruments[instrument()];
  $('metric').textContent = `${keys[key()]} · ${$('genre').value} · ${chart.length} bars`;
  $('result-title').textContent = form;
  $('bass-control').hidden = $('keyboard').hidden = !isKeyboard();
  $('tab-export').textContent = isKeyboard() ? 'Fingerings ↓' : 'Download tab';
  $('output-title').textContent = isKeyboard() ? keyboards[instrument()] :
    model.label+' · '+[...model.strings].join(' ');
  $('guide').textContent = isKeyboard() ?
    'Suggested fingers · 1 thumb to 5 little finger. Right hand on the keys, optional left-hand bass in gold.' :
    'First string on top · 0 open · x mute. '+model.hint;
  if (isKeyboard()) showKeyboard(chart[0]);
  $('visual').replaceChildren(...chart.map(barButton));
  show(chart.map(entry => `${String(entry.bar).padStart(2)}  ${name(entry).padEnd(7)} ${pitches(entry).map(m=>pitch(m,entry,name(entry))).join(' · ')}`).join('\n'));
  plot(chart.map(entry => entry.root-5.5),undefined,5.5);
  status('Select any bar to hear the chord.');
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


function addTone(sound,master,voices,midi,at,duration) {
  const id = instrument();
  const voice = sound.createOscillator();
  const envelope = sound.createGain();
  voice.type = id === 'electric' ? 'sine' : id === 'organ' ? 'square' : 'triangle';
  voice.frequency.value = hz(midi);
  const level = id === 'organ' ? .024 : id === 'twelve' ? .042 : .08;
  envelope.gain.setValueAtTime(.0001,at);
  envelope.gain.exponentialRampToValueAtTime(level,at+.016);
  if (id === 'organ') envelope.gain.setValueAtTime(level,at+duration*.82);
  envelope.gain.exponentialRampToValueAtTime(.0001,at+duration);
  voice.connect(envelope).connect(master);
  voice.start(at);
  voice.stop(at+duration+.01);
  voices.push(voice);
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
  const strum = isKeyboard() ? 0 : .013;
  const pairSize = instrument()==='twelve' ? 2 : 1;
  const sequence = Array.from({ length: choruses }, () => bars).flat();
  const start = sound.currentTime + .04;
  for (const [index, entry] of sequence.entries()) {
    pitches(entry).forEach((midi,i)=>{
      const delay = Math.floor(i/pairSize)*strum;
      addTone(sound,master,voices,midi,start+index*barLength+delay,barLength*.78);
    });
  }
  active = { context: sound, master, voices };
  $('stop').disabled = false;
  let previousIndex = -1;
  function tick() {
    const index = Math.max(0, Math.floor((sound.currentTime - start) / barLength));
    if (index >= sequence.length) {
      stopPlayback();
      status('Playback finished.');
      return;
    }
    if (index === previousIndex) return;
    previousIndex = index;
    const entry = sequence[index];
    highlight(entry.bar);
    status(single ? `Bar ${entry.bar} · ${name(entry)}` :
      `Cycle ${Math.floor(index / bars.length) + 1} / ${choruses} · bar ${entry.bar} / ${bars.length}`);
  }
  active.timer = setInterval(tick, 55);
  tick();
}

$('genre').addEventListener('change',changeGenre);
for (const id of ['key','form','instrument','bass']) $(id).addEventListener('change',draw);
on('play', () => play(chart, Number($('choruses').value)));
on('stop', () => { stopPlayback(); status('Stopped.'); });
const filename = () => ['atlas',$('genre').value,$('form').value,keys[key()],instrument()].join('-').toLowerCase().replace(/[^a-z0-9♭♯]+/g,'-');
on('tab-export', () => {
  const text = isKeyboard() ?
    keyboards[instrument()]+'\n'+keyboardText(chart,name,$('bass').checked) : tabText(instrument(),chart,name);
  download(filename()+'.txt',title()+'\n'+text,'text/plain;charset=utf-8');
  status('Practice sheet downloaded.');
});
on('export', () => {
  download(filename()+'.json',chart);
  status('Chart downloaded.');
});
window.addEventListener('pagehide',stopPlayback);
changeGenre();
