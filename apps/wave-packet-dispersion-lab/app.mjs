export function velocities(k, dispersion) {
  const phase = dispersion * k;
  return { phase, group: 2 * phase };
}

export function markerPositions(time, k, dispersion) {
  const { phase, group } = velocities(k, dispersion);
  return { crest: phase * time, center: group * time };
}

export function spread(time, dispersion, sigma) {
  const chirp = 2 * dispersion * time / (sigma * sigma);
  const factor = Math.hypot(1, chirp);
  return { width: sigma * factor, peak: 1 / Math.sqrt(factor), chirp };
}

export function sample(x, time, k, dispersion, sigma = 2.6, spreading = false) {
  const { group } = velocities(k, dispersion);
  const displacement = x - group * time;
  const { width, peak, chirp } = spread(spreading ? time : 0, dispersion, sigma);
  const q = (displacement / width) ** 2 / 2;
  const envelope = peak * Math.exp(-q);
  const phase = k*x - dispersion*k*k*time + chirp*q - Math.atan(chirp)/2;
  return { envelope, signal: envelope * Math.cos(phase) };
}

function initialize() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const height = 390;
  const byId = id => document.getElementById(id);
  const sigma = byId('sigma'), spreading = byId('spreading');
  let probe = null, view;
  function resize() {
    const width = Math.max(300, canvas.clientWidth);
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width,0,0,canvas.height / height,0,0);
    redraw();
  }
  const kInput = document.getElementById('frequency');
  const dInput = document.getElementById('dispersion');
  const timeInput = document.getElementById('elapsed');
  const button = document.getElementById('play');
  const showMarkers = document.getElementById('show-markers');
  const markerReadout = document.getElementById('markers');
  const color = { signal:'#b786f3', envelope:'#64e0cf', ground:'#16172b', grid:'#41354e' };
  let frame = 0, origin = null;
  function redraw(t = +timeInput.value) {
    const k = +kInput.value, d = +dInput.value;
    const width = Math.max(300, canvas.clientWidth);
    const initial = +sigma.value;
    const packet = spread(spreading.checked ? t : 0,d,initial);
    byId('sigma-value').value = initial.toFixed(1);
    byId('width').textContent = packet.width.toFixed(2);
    byId('peak').textContent = packet.peak.toFixed(3);
    byId('model').textContent = spreading.checked ? 'Dispersing packet' : 'Fixed width';
    const settings = { frequency:k.toFixed(1), dispersion:d.toFixed(2), elapsed:t.toFixed(2)+' s' };
    for (const [key,value] of Object.entries(settings)) document.getElementById(key+'-value').value=value;
    const speeds = velocities(k,d);
    const positions = markerPositions(t, k, d);
    markerReadout.hidden = !showMarkers.checked;
    markerReadout.textContent = 'Envelope center · ' + positions.center.toFixed(2) + ' units | Reference crest · ' + positions.crest.toFixed(2) + ' units';
    document.getElementById('reading').textContent='Group '+speeds.group.toFixed(2)+' · Phase '+speeds.phase.toFixed(2)+' units/s';
    const left=30, right=width-22, zero=height/2;
    const maxTime = +timeInput.max;
    const extent = speeds.group*maxTime + spread(spreading.checked ? maxTime : 0,d,initial).width*2.5;
    const end = Math.max(24,Math.ceil(extent/4)*4);
    if (probe !== null) probe = Math.min(probe,end);
    const span = end + 10;
    view = {left, right, span, end, width};
    ctx.lineWidth = 1;
    const xpos = x => left + (x + 10) / span * (right-left);
    ctx.fillStyle=color.ground;ctx.fillRect(0,0,width,height);
    ctx.font='13px system-ui';
    for(let x=-8;x<=end;x+=width<480?8:4) {
      ctx.strokeStyle=color.grid;ctx.beginPath();ctx.moveTo(xpos(x),34);ctx.lineTo(xpos(x),height-42);ctx.stroke();
      ctx.fillStyle='#bdb1cb';ctx.fillText(String(x),xpos(x)-9,height-17);
    }
    ctx.beginPath();ctx.moveTo(left,zero);ctx.lineTo(right,zero);ctx.stroke();
    // Shade the Gaussian and retain the original width as a dotted reference.
    const wave = x => sample(x,t,k,d,initial,spreading.checked);
    const tint=ctx.createLinearGradient(0,zero-126,0,zero+126);
    tint.addColorStop(0,'#42e5d65e'); tint.addColorStop(.5,'#ab7fff22'); tint.addColorStop(1,'#42e5d65e');
    ctx.fillStyle=tint;ctx.beginPath();
    for(const sign of [1,-1]) {
      for(let i=0;i<=360;i++) {
        const x=-10+span*(sign===1?i:360-i)/360;
        ctx.lineTo(xpos(x),zero-sign*126*wave(x).envelope);
      }
    }
    ctx.fill();
    if(spreading.checked) {
      ctx.strokeStyle='#ffd28d';ctx.setLineDash([2,5]);ctx.lineWidth=1.5;ctx.beginPath();
      for(let i=0;i<=360;i++){
        const x=-10+span*i/360;
        ctx.lineTo(xpos(x),zero-126*sample(x,t,k,d,initial).envelope);
      }
      ctx.stroke();ctx.setLineDash([]);
    }
    byId('reference').hidden=!spreading.checked;
    for(const [key,sign] of [['envelope',1],['envelope',-1],['signal',1]]) {
      ctx.strokeStyle=color[key];ctx.lineWidth=key==='signal'?3:1.6;
      ctx.setLineDash(key==='envelope'?[6,5]:[]);
      ctx.beginPath();
      for(let i=0;i<=720;i++){
        const x=-10+i/720*span;
        const y=zero-126*wave(x)[key]*sign;
        if(i===0)ctx.moveTo(xpos(x),y);
        else ctx.lineTo(xpos(x),y);
      }
      ctx.stroke();ctx.setLineDash([]);
    }
    if (showMarkers.checked) {
      for (const [position, markerColor, row] of [[positions.center, color.envelope, 0], [positions.crest, color.signal, 1]]) {
        const x = xpos(position);
        ctx.strokeStyle = markerColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, 35 + row*18);
        ctx.lineTo(x, height - 46);
        ctx.stroke();
        ctx.fillStyle = markerColor;
        ctx.fillText(row ? 'Reference crest' : 'Envelope center', Math.min(x+5, right-115), 31 + row*18);
      }
    }
    const x = probe ?? positions.center;
    const point = wave(x);
    byId('probe').textContent = (probe === null ? 'Center' : 'Probe')+' · x '+x.toFixed(2)+' · Wave '+point.signal.toFixed(3)+' · Envelope '+point.envelope.toFixed(3);
    if(probe !== null && x<=end) {
      ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.beginPath();
      ctx.moveTo(xpos(x),54);ctx.lineTo(xpos(x),height-42);ctx.stroke();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(xpos(x),zero-126*point.signal,5,0,2*Math.PI);ctx.fill();
    }
  }
  function inspect(e) {
    const x = (e.clientX-canvas.getBoundingClientRect().left-canvas.clientLeft)*view.width/canvas.clientWidth;
    probe = Math.min(view.end,Math.max(-10,(x-view.left)*view.span/(view.right-view.left)-10));
    redraw();
  }
  canvas.addEventListener('pointermove',inspect);
  canvas.addEventListener('pointerdown',inspect);
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Escape'].includes(e.key)) return;
    e.preventDefault();
    probe=e.key==='Escape'?null:Math.min(view.end,Math.max(-10,(probe??markerPositions(+timeInput.value,+kInput.value,+dInput.value).center)+(e.key==='ArrowLeft'?-.1:.1)));
    redraw();
  });
  byId('center').onclick=()=>{probe=null;redraw();};
  byId('reset-lab').onclick=()=>{
    if(frame) button.click();
    byId('settings').reset(); probe=null; origin=null; redraw();
  };
  function animate(now) {
    origin ??= now-(+timeInput.value)*1000;
    const t = ((now-origin)/1000)%Number(timeInput.max);
    timeInput.value=t;
    redraw(t);
    frame=requestAnimationFrame(animate);
  }
  button.addEventListener('click',()=>{
    if(frame){cancelAnimationFrame(frame);frame=0;button.textContent='Play';}
    else{origin=null;frame=requestAnimationFrame(animate);button.textContent='Pause';}
  });
  document.getElementById('settings').addEventListener('input',event=>{
    if (event.target === timeInput) origin=null;
    redraw();
  });
  resize();
  new ResizeObserver(resize).observe(canvas);
}
if (typeof document !== 'undefined') initialize();
