import { $, audio, button, field, on, show, theme } from './ui.js';
import { events, sharedHits } from './src/core.js';

$('controls').innerHTML =
  field('Upper cycle hits', 'a', 'number', 3, 'min="1" max="32" required') +
  field('Lower cycle hits', 'b', 'number', 4, 'min="1" max="32" required') +
  field('Quarter-note BPM', 'tempo', 'number', 100, 'min="30" max="240" required') +
  '<label><input type="checkbox" id="accent" checked> Accent shared hits</label>' +
  button('Play 4 cycles', 'play') + button('Stop', 'stop');

let playback;
function settings() {
  const inputs = ['a', 'b', 'tempo'].map($);
  if (inputs.some(input => !input.validity.valid)) throw Error('Enter 1–32 hits per voice and a tempo of 30–240 BPM.');
  const [a, b, bpm] = inputs.map(input => input.valueAsNumber);
  return { a, b, seconds: 240 / bpm, accent: $('accent').checked };
}

function draw() {
  try {
    const { a, b } = settings();
    const hits = sharedHits(a, b);
    $('metric').textContent = a + ' : ' + b;
    $('visual').textContent = hits.length + (hits.length === 1 ? ' shared hit' : ' shared hits') + ' per cycle';
    const canvas = $('canvas'), ctx = canvas.getContext('2d');
    const x = t => 72 + t * (canvas.width - 120);
    ctx.fillStyle = theme('canvas-bg');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '24px system-ui';
    ctx.fillStyle = theme('ink');
    ctx.fillText('High', 20, 89);
    ctx.fillText('Low', 20, 259);
    for (const position of hits) {
      ctx.fillStyle = '#765b9e';
      ctx.fillRect(x(position) + 16, 36, 2, canvas.height - 72);
    }
    for (const event of events(a, b)) {
      ctx.fillStyle = event.voice ? '#719dea' : theme('accent');
      ctx.fillRect(x(event.time) + 13, event.voice ? 286 : 115, 8, 34);
    }
    show(events(a, b).map(e => (e.voice ? 'Low' : 'High') + ' · ' + (e.time * 100).toFixed(1) + '% through cycle').join('\n'));
    $('status').textContent = '';
  } catch (error) {
    $('status').textContent = error.message;
  }
}

function stop() {
  if (!playback) return;
  if (playback.bus) playback.bus.disconnect();
  playback = undefined;
}

on('play', async () => {
  const { a, b, seconds, accent } = settings();
  stop();
  const session = playback = {};
  const context = await audio();
  if (playback !== session) return;
  const bus = session.bus = context.createGain();
  bus.connect(context.destination);
  const start = context.currentTime + .05;
  const shared = sharedHits(a, b);
  const notes = events(a, b, 4);
  for (const event of notes) {
    const tone = context.createOscillator(), gain = context.createGain();
    const when = start + event.time * seconds;
    const common = shared.some(hit => Math.abs((event.time % 1) - hit) < 1e-9);
    tone.frequency.value = event.voice ? 330 : 880;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(accent && common ? .2 : .1, when + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, when + .088);
    tone.connect(gain).connect(bus);
    tone.onended = () => {
      tone.disconnect();
      gain.disconnect();
      if (event === notes.at(-1) && session === playback) {
        stop();
        $('status').textContent = 'Four cycles complete.';
      }
    };
    tone.start(when);
    tone.stop(when + .09);
  }
  $('status').textContent = 'Playing four cycles.';
});
on('stop', () => { stop(); $('status').textContent = 'Stopped.'; });
window.addEventListener('pagehide', stop);
for (const key of ['a', 'b', 'tempo']) $(key).addEventListener('input', draw);
draw();
