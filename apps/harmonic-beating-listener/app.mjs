export const beatRate = (first,second) => Math.abs(first-second);
export function envelope(first, second, time, relativeLevel = 1) {
  if (!Number.isFinite(relativeLevel) || relativeLevel < 0 || relativeLevel > 1) {
    throw new RangeError('Relative level must be between zero and one.');
  }
  const cosine = Math.cos(Math.PI * beatRate(first, second) * time);
  return Math.hypot(1 - relativeLevel, 2 * Math.sqrt(relativeLevel) * cosine) / (1 + relativeLevel);
}

function initialize() {
  const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
  const get=id=>document.getElementById(id);
  const {width,height}=canvas;
  const left=40, span=width-78, center=height/2;
  function redraw() {
    const first=+get('first').value, second=+get('second').value;
    for(const [key,value] of [['first',first],['second',second]]) get(key+'-value').value=value+' Hz';
    const difference = beatRate(first, second), mix = +get('mix').value;
    const extent = difference ? Math.min(1.25, 6 / difference) : 1.25;
    const milliseconds = extent < .1;
    get('mix-value').value = Math.round(mix * 100) + '%';
    get('reading').textContent = (mix ? 'Beat rate ' + difference + ' Hz' : 'Second tone muted') +
      ' · Envelope minimum ' + Math.round(100 * (1 - mix) / (1 + mix)) + '%';
    ctx.fillStyle='#17162a';ctx.fillRect(0,0,width,height);
    ctx.font='16px system-ui';
    for(let i=0;i<=5;i++) {
      const x=left+i/5*span;
      ctx.strokeStyle='#463650';ctx.beginPath();ctx.moveTo(x,29);ctx.lineTo(x,height-46);ctx.stroke();
      const label = milliseconds ? (1000 * extent * i / 5).toFixed(1) + ' ms' : (extent * i / 5).toFixed(2) + ' s';
      ctx.fillStyle='#d3c4d9';ctx.fillText(label,x-19,height-18);
    }
    ctx.strokeStyle='#e3b8ff';ctx.beginPath();
    for(let i=0;i<=250;i++){
      const t=extent*i/250, amp=118*envelope(first,second,t,mix);
      const x=left+i/250*span;
      ctx.moveTo(x,center-amp);ctx.lineTo(x,center+amp);
    }
    ctx.globalAlpha=.32;ctx.stroke();ctx.globalAlpha=1;
    const fn=t=>118*envelope(first,second,t,mix);
    ctx.strokeStyle='#78e3cb';ctx.lineWidth=2.2;
    for(const sign of [-1,1]){
      ctx.beginPath();
      for(let i=0;i<=480;i++){
        const x=left+i/480*span,y=center+sign*fn(i/480*extent);
        if(i===0)ctx.moveTo(x,y);
        else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  let audio;
  const play=get('listen');
  play.addEventListener('click',async()=>{
    play.disabled=true;
    try{
      audio??=new AudioContext();
      await audio.resume();
      const time=audio.currentTime, end=time+3;
      const gain=audio.createGain();
      gain.gain.setValueAtTime(0,time);
      gain.gain.linearRampToValueAtTime(.08,time+.06);
      gain.gain.setValueAtTime(.08,end-.06);
      gain.gain.linearRampToValueAtTime(0,end);
      gain.connect(audio.destination);
      for(const id of ['first','second']){
        const tone=audio.createOscillator();
        tone.frequency.value=+get(id).value;
        const level = audio.createGain();
        level.gain.value = id === 'first' ? 1 : +get('mix').value;
        tone.connect(level).connect(gain);
        tone.onended = () => { tone.disconnect(); level.disconnect(); };
        tone.start(time);tone.stop(end);
      }
      setTimeout(()=>{gain.disconnect();play.disabled=false;},3100);
    }catch(error){
      play.disabled=false;get('reading').textContent=error.message;
    }
  });
  get('settings').addEventListener('input',redraw);
  redraw();
}
if (typeof document !== 'undefined') initialize();

// Freeze the rendered result rather than re-running a stochastic or animated model.
function mountComparison(title, suggestion, describe) {
  const plot = document.querySelector('main canvas');
  if (!plot) return;
  const host = document.createElement('section');
  host.setAttribute('aria-label', title);
  host.style.cssText = 'display:block;width:min(94%,68rem);margin:1rem auto 2rem;box-sizing:border-box';
  document.querySelector('main').after(host);
  const panel = host.attachShadow({mode:'open'});
  panel.innerHTML = `
    <style>
      :host{font:inherit}
      article{background:#211b2c;color:#faf6ff;border:1px solid #554569;border-radius:16px;padding:clamp(14px,2vw,24px)}
      h2{font-size:1.16rem;margin:0} p{margin:.5rem 0;color:#decfe9;line-height:1.5}
      nav,div{display:flex;gap:.65rem;flex-wrap:wrap;margin-top:.8rem}
      button{font:inherit;font-weight:650;cursor:pointer;min-height:44px;background:#d5acff;color:#211132;border:1px solid transparent;border-radius:9px;padding:.55rem 1rem}
      button+button{background:#93e8db}button:last-child{background:none;border-color:#806993;color:white}
      button:disabled{opacity:.45;cursor:default}button:focus-visible{outline:3px solid #ffe08e;outline-offset:3px}
      figure{flex:1 1 21rem;min-width:0;margin:0;background:#17131e;border-radius:10px;overflow:hidden}
      canvas{width:100%;height:auto;display:block}figcaption{padding:.8rem;overflow-wrap:anywhere;line-height:1.55;white-space:pre-line}
      b{color:#dfbaff}figure+figure b{color:#93e8db}
      output{display:block;margin-top:.7rem;font-size:.94em;overflow-wrap:anywhere}
    </style>
    <article><h2></h2><p></p>
      <nav aria-label="Capture controls"><button>Capture A</button><button disabled>Capture B</button><button disabled>Clear pair</button></nav>
      <output aria-live="polite"></output><div></div>
    </article>`;
  const find = selector => panel.querySelector(selector);
  find('h2').textContent = title;
  find('p').textContent = suggestion;
  const [first, second, clear] = panel.querySelectorAll('button');
  const results = find('div'), status = find('output');
  let baseline;
  function capture(slot) {
    const error = document.getElementById('error');
    if (error && error.textContent.trim() && !error.hidden) {
      status.textContent = 'Resolve the input error before capturing.';
      return;
    }
    const data = describe();
    const frame = document.createElement('canvas');
    frame.width = plot.width;
    frame.height = plot.height;
    frame.getContext('2d').drawImage(plot, 0, 0);
    frame.setAttribute('aria-hidden','true');
    const entry = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const label = document.createElement('b');
    label.textContent = slot + '  ·  ' + data[0];
    caption.append(label, '\n' + data[1]);
    entry.append(frame, caption);
    if (slot === 'A') {
      baseline = data;
      results.replaceChildren(entry);
      second.disabled = clear.disabled = false;
      status.textContent = 'A saved. Change the experiment above, then capture B. A new A replaces both.';
    } else {
      if (results.children.length > 1) results.lastChild.remove();
      results.append(entry);
      const delta = data[2] - baseline[2];
      status.textContent = Number.isFinite(delta) && baseline[3] === data[3]
        ? 'B − A · ' + data[3] + ' ' + (delta > 0 ? '+' : '') + Number(delta.toPrecision(5))
        : 'Pair saved. Capture B again to try another variation.';
    }
  }
  first.onclick = () => capture('A');
  second.onclick = () => capture('B');
  clear.onclick = () => {
    results.replaceChildren();
    baseline = null;
    second.disabled = clear.disabled = true;
    status.textContent = 'Pair cleared. The active experiment is unchanged.';
  };
}

if (typeof document !== 'undefined') {
  const field = id => document.getElementById(id);
  const value = id => Number(field(id).value);
  const read = id => field(id).textContent.trim();
  mountComparison("Tuning studies", "Compare the signed interval in cents alongside the beat rate.", () => {
    const cents = 1200*Math.log2(value('second')/value('first'));
    return [cents.toFixed(2) + ' cents', value('first') + ' → ' + value('second') + ' Hz · ' + read('reading'), cents, 'Interval (cents)'];
  });
}
