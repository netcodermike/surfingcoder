export function fringeSpacing(pitch, angle, second = pitch) {
  if (![pitch,second].every(value => Number.isFinite(value) && value>0) || !Number.isFinite(angle)) {
    throw new RangeError('Use positive line pitches and a finite relative angle.');
  }
  const remainder = Math.abs(angle % 180);
  const half = Math.min(remainder,180-remainder) * Math.PI / 360;
  const firstRate=1/pitch, secondRate=1/second;
  const separation=Math.hypot((firstRate-secondRate)*Math.cos(half),(firstRate+secondRate)*Math.sin(half));
  return separation === 0 ? Infinity : 1 / separation;
}

function initialize() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const angleInput = document.getElementById('angle');
  const pitchInput = document.getElementById('pitch');
  const independent = document.getElementById('independent-pitch');
  const secondInput = document.getElementById('second-pitch');
  const {width, height} = canvas;
  function redraw() {
    const angle = +angleInput.value, pitch = +pitchInput.value;
    const second = independent.checked ? +secondInput.value : pitch;
    document.getElementById('second-pitch-label').hidden = !independent.checked;
    document.getElementById('second-pitch-value').value = second + ' px';
    const spacing = fringeSpacing(pitch, angle, second);
    ctx.fillStyle = '#211830';
    ctx.fillRect(0, 0, width, height);
    for (const [rotation, hue, screenPitch] of [[-angle/2, '#d6a0e6c9', pitch], [angle/2, '#89f2d9a3', second]]) {
      ctx.save();
      ctx.translate(width/2, height/2);
      ctx.rotate(rotation*Math.PI/180);
      ctx.strokeStyle = hue;
      ctx.lineWidth = Math.max(2, screenPitch*0.3);
      ctx.beginPath();
      for (let x = 0; x <= width; x += screenPitch) {
        ctx.moveTo(x,-width);
        ctx.lineTo(x,width);
        if (x) { ctx.moveTo(-x,-width); ctx.lineTo(-x,width); }
      }
      ctx.stroke();
      ctx.restore();
    }
    document.getElementById('angle-value').value = angle + '°';
    document.getElementById('pitch-value').value = pitch + ' px';
    document.getElementById('reading').textContent = Number.isFinite(spacing)
      ? 'Fringe spacing ' + spacing.toFixed(1) + ' px'
      : 'Parallel screens · no finite fringe spacing';
  }
  document.getElementById('settings').addEventListener('input', redraw);
  redraw();
}
if (typeof document !== 'undefined') initialize();
