import { $, field, select, button, on, show, audio, microphone } from './ui.js';
import { binForFrequency, heat, rowFrequency } from './src/core.js';

$('controls').innerHTML =
  field('Local audio','file','file','','accept="audio/*"') +
  select('FFT size','fft',['1024','2048','4096','8192']) +
  field('Maximum frequency (Hz)','max','number',8000,'min="100" max="20000"') +
  select('Frequency scale','axis',[['linear','Linear'],['log','Logarithmic']]) +
  button('Run silent demo','demo') + button('Use microphone','mic') + button('Stop input','stop');
$('fft').value = '4096';

const canvas = $('canvas');
const context = canvas.getContext('2d', { willReadFrequently: false });
const player = document.createElement('audio');
player.controls = true;
player.hidden = true;
const probe = document.createElement('p');
probe.id = 'frequency-probe';
$('visual').append(player, probe);
const cadence = 1 / 30;
const column = 6;
const colors = Array.from({ length: 256 }, (_, value) => `rgb(${heat(value).join(',')})`);
let current, mediaSource, url, frame, revision = 0, lower, maximum;

function clear() {
  context.fillStyle = '#0d1a24';
  context.fillRect(0, 0, canvas.width, canvas.height);
}

function stop(message = 'Input stopped.') {
  revision++;
  cancelAnimationFrame(frame);
  if (current) {
    current.stream?.getTracks().forEach(track => track.stop());
    for (const oscillator of current.oscillators ?? []) oscillator.stop();
    for (const node of [current.source, current.analyser, current.mute]) node?.disconnect();
    current = null;
  }
  player.pause();
  if (url) {
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(url);
    url = null;
  }
  player.hidden = true;
  $('status').textContent = message;
}

function axis() {
  const requested = $('max').valueAsNumber;
  const frequency = Number.isFinite(requested) ? Math.max(100, Math.min(20000, requested)) : 8000;
  maximum = Math.min(frequency, current ? current.analyser.context.sampleRate / 2 : frequency);
  lower = $('axis').value === 'log' ? 20 : 0;
  $('metric').textContent = `${lower}–${Math.round(maximum).toLocaleString()} Hz`;
  probe.textContent = 'Move over the waterfall to inspect frequency.';
  if (current) {
    const { analyser } = current;
    analyser.fftSize = Number($('fft').value);
    current.values = new Uint8Array(analyser.frequencyBinCount);
    current.bins = Array.from({ length: canvas.height }, (_, row) =>
      binForFrequency(rowFrequency(row, canvas.height, maximum, Boolean(lower)), analyser.context.sampleRate, analyser.fftSize));
    current.last = analyser.context.currentTime - cadence;
  }
  clear();
}

function drawFrame() {
  const state = current;
  if (!state) return;
  const { analyser, values, bins } = state;
  const elapsed = Math.floor((analyser.context.currentTime - state.last) / cadence);
  if (elapsed >= 1) {
    state.last += elapsed * cadence;
    const shift = Math.min(canvas.width, elapsed * column);
    if (shift < canvas.width) context.drawImage(canvas, -shift, 0);
    context.fillStyle = '#0d1a24';
    context.fillRect(canvas.width - shift, 0, shift, canvas.height);
    analyser.getByteFrequencyData(values);
    for (const [row, bin] of bins.entries()) {
      context.fillStyle = colors[values[bin]];
      context.fillRect(canvas.width - column, row, column, 1);
    }
  }
  frame = requestAnimationFrame(drawFrame);
}

function activate(state, message) {
  current = state;
  axis();
  drawFrame();
  $('status').textContent = message;
}

on('stop', () => stop());
on('mic', async () => {
  stop('Waiting for microphone access…');
  const attempt = revision;
  try {
    const sound = await audio();
    if (attempt !== revision) return;
    const stream = await microphone();
    if (attempt !== revision) { stream.getTracks().forEach(track => track.stop()); return; }
    const source = sound.createMediaStreamSource(stream), analyser = sound.createAnalyser();
    source.connect(analyser);
    activate({ source, analyser, stream }, 'Microphone active. Audio stays in your browser.');
  } catch (error) { if (attempt === revision) stop(error.message); }
});
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  stop('Opening audio…');
  const attempt = revision;
  try {
    const sound = await audio();
    if (attempt !== revision) return;
    url = URL.createObjectURL(file);
    player.src = url;
    player.hidden = false;
    mediaSource ??= sound.createMediaElementSource(player);
    const analyser = sound.createAnalyser();
    mediaSource.connect(analyser);
    analyser.connect(sound.destination);
    activate({ source: mediaSource, analyser }, 'Playing ' + file.name);
    await player.play();
  } catch (error) { if (attempt === revision) stop(error.message); }
});

on('demo', async () => {
  stop('Starting silent demo…');
  const attempt = revision;
  const sound = await audio();
  if (attempt !== revision) return;
  const analyser = sound.createAnalyser(), mute = sound.createGain();
  mute.gain.value = 0;
  analyser.connect(mute).connect(sound.destination);
  const oscillators = [1, 2.03].map((factor, i) => {
    const tone = sound.createOscillator();
    tone.type = i ? 'sine' : 'triangle';
    const gain = sound.createGain();
    gain.gain.value = i ? .22 : .45;
    tone.connect(gain).connect(analyser);
    const time = sound.currentTime;
    const sweep = Float32Array.from({ length: 300 }, (_, index) =>
      factor * 110 * 23 ** (.5 - .5 * Math.cos(2 * Math.PI * index / 299)));
    tone.frequency.value = sweep[0];
    for (let repeat = 0; repeat < 100; repeat++)
      tone.frequency.setValueCurveAtTime(sweep, time + 2.8 * repeat, 2.75);
    tone.start();
    return tone;
  });
  activate({ analyser, mute, oscillators }, 'Silent demo active · two sweeping tones');
});

for (const id of ['fft','max','axis']) $(id).addEventListener('change', axis);
canvas.addEventListener('pointermove', event => {
  const bounds = canvas.getBoundingClientRect();
  const row = (event.clientY - bounds.top) * (canvas.height - 1) / bounds.height;
  probe.textContent = 'Frequency at pointer · ' + Math.round(rowFrequency(row, canvas.height, maximum, Boolean(lower))).toLocaleString() + ' Hz';
});
canvas.addEventListener('pointerleave', () => { probe.textContent = 'Move over the waterfall to inspect frequency.'; });
show('High frequencies are at the top. New readings enter on the right. The display covers about five and a half seconds once it fills.');
window.addEventListener('pagehide', () => stop());
axis();
