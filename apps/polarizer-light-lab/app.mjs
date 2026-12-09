export function transmitted(input, angle) {
  if (!Number.isFinite(input) || input < 0 || !Number.isFinite(angle)) throw new RangeError('Use a finite nonnegative intensity and finite angle.');
  const axis = angle % 180;
  return Math.abs(axis) === 90 ? 0 : input * Math.cos(axis * Math.PI / 180) ** 2;
}

export function targetAngles(percent) {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new RangeError('Use a target from 0 to 100 percent.');
  const first = Math.acos(Math.sqrt(percent / 100)) * 180 / Math.PI;
  return [first, 180 - first];
}

if (typeof document !== 'undefined') {
  const by = id => document.getElementById(id);
  const ctx = document.querySelector('canvas').getContext('2d');
  const angle = by('angle'), incoming = by('incoming');
  const target = by('transmission-target');
  function paint() {
    const a = +angle.value, start = +incoming.value, result = transmitted(start, a);
    by('angle-value').textContent = a + '°';
    by('incoming-value').textContent = start + '%';
    by('reading').textContent = result.toFixed(1) + '% transmitted';
    ctx.fillStyle = '#191428';
    ctx.fillRect(0, 0, 760, 410);
    for (const [x, radians, label] of [[190,0,'Incident polarization'],[570,a*Math.PI/180,'Filter axis']]) {
      ctx.strokeStyle = '#695775';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, 90, 43, 0, 2*Math.PI); ctx.stroke();
      ctx.strokeStyle = x < 300 ? '#fbcb8b' : '#ca9afa';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 33*Math.sin(radians),90 + 33*Math.cos(radians));
      ctx.lineTo(x + 33*Math.sin(radians),90 - 33*Math.cos(radians));
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '17px system-ui';
      ctx.fillStyle = '#ead7f7';
      ctx.fillText(label,x,158);
    }
    const x = v => 77 + v*3.45, y = v => 346 - v*1.45;
    ctx.font = '15px system-ui';
    for (const level of [0,25,50,75,100]) {
      ctx.strokeStyle = '#40344d'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x(0),y(level)); ctx.lineTo(x(180),y(level)); ctx.stroke();
      ctx.fillStyle = '#d1bedc'; ctx.fillText(level+'%',45,y(level)+4);
    }
    for (const value of [0,45,90,135,180]) ctx.fillText(value+'°',x(value),373);
    ctx.strokeStyle = '#92dbc9'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i=0;i<=180;i++) ctx.lineTo(x(i),y(transmitted(start,i)));
    ctx.stroke();
    const targetPercent = target.valueAsNumber;
    const [first,second] = targetAngles(targetPercent);
    const targetY = y(start * targetPercent / 100);
    ctx.save();
    ctx.setLineDash([7,5]);
    ctx.strokeStyle = '#d7a4f8';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x(0),targetY); ctx.lineTo(x(180),targetY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d7a4f8';
    for (const solution of new Set([first,second])) {
      ctx.beginPath(); ctx.arc(x(solution),targetY,4,0,2*Math.PI); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#ffd18f';
    ctx.beginPath(); ctx.arc(x(a), y(result), 6, 0, 2*Math.PI); ctx.fill();
    by('target-value').value = targetPercent + '%';
    by('target-reading').textContent = `${targetPercent}% of the input at ${first.toFixed(1)}°${first === second ? '' : ` or ${second.toFixed(1)}°`}`;
  }
  by('settings').addEventListener('input', paint);
  paint();
}
