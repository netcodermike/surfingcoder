import { $, audio, button, field, on, plot, select, show } from './ui.js';
import { fadeLevel, noise } from './src/core.js';

const channels = ['surf', 'rain', 'wind', 'drone'];
const mixes = { coast: [55, 30, 15, 12], rain: [9, 72, 16, 7], drone: [18, 13, 9, 58] };
$('controls').innerHTML = select('Mix preset', 'preset', [
  ['coast', 'Coastal'], ['rain', 'Rain shower'], ['drone', 'Low drone'], ['', 'Custom'],
]) + channels.map((name, index) => field(name + ' layer', name, 'range', mixes.coast[index], 'min="0" max="100"')).join('')
  + field('Sleep fade (minutes; 0 = unlimited)', 'minutes', 'number', 0, 'min="0" max="180"')
  + button('Start soundscape', 'start') + button('Stop', 'stop');

let request = 0;
let playing;

function stop(message = 'Stopped.') {
  request++;
  if (playing) {
    clearInterval(playing.timer);
    for (const node of playing.nodes) {
      if (typeof node.stop === 'function') node.stop();
      node.disconnect();
    }
    playing = undefined;
  }
  $('status').textContent = message;
}

function updateGains() {
  if (!playing) return;
  const { context, layers } = playing;
  for (const name of channels) layers[name].gain.setTargetAtTime(+$(name).value / 100 * .45, context.currentTime, .08);
}

for (const name of channels) $(name).addEventListener('input', () => {
  $('preset').value = '';
  updateGains();
});
$('preset').addEventListener('change', () => {
  const ratio = mixes[$('preset').value];
  if (!ratio) return;
  channels.forEach((name, index) => { $(name).value = ratio[index]; });
  updateGains();
});

on('stop', () => stop());
on('start', async () => {
  stop('Starting soundscape…');
  const token = request;
  const context = await audio();
  if (token !== request) return;
  const buffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  buffer.copyToChannel(noise(buffer.length), 0);
  const master = context.createGain();
  master.gain.value = .6;
  master.connect(context.destination);
  const session = playing = { context, nodes: [master], layers: {} };
  for (const [index, name] of channels.entries()) {
    const gain = session.layers[name] = context.createGain();
    gain.gain.value = +$(name).value / 100 * .45;
    gain.connect(master);
    session.nodes.push(gain);
    let source;
    if (name === 'drone') {
      source = context.createOscillator();
      source.frequency.value = 110;
      source.type = 'sine';
      source.connect(gain);
    } else {
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = [.7, 2.2, .4][index];
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = [600, 2400, 300][index];
      source.connect(filter).connect(gain);
      session.nodes.push(filter);
    }
    source.start();
    session.nodes.push(source);
  }
  const started = context.currentTime;
  session.timer = setInterval(() => {
    const elapsed = context.currentTime - started;
    const duration = $('minutes').validity.valid ? +$('minutes').value * 60 : 0;
    master.gain.value = .6 * fadeLevel(elapsed, duration);
    $('metric').textContent = Math.floor(elapsed / 60) + 'm';
    plot(Array.from({length:160}, (_, index) => Math.sin(index * .07 + elapsed) * Math.sin(index * .2) * master.gain.value));
    if (duration > 0 && elapsed >= duration) stop('Sleep fade complete.');
  }, 250);
  $('status').textContent = 'Playing four synthesized layers.';
});

$('metric').textContent = 'Breathe';
show('Mix four synthesized sounds, or choose a preset. The mix stays in this tab.');
plot(Array.from({length:100}, (_, index) => Math.sin(index * .15) * Math.sin(index * .03)));
window.addEventListener('pagehide', () => stop());
