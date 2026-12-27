export function echoes(delay, feedback, wet = 1) {
  if (!Number.isFinite(delay * 13) || delay <= 0 || !Number.isFinite(feedback) || feedback < 0 || feedback > 1 ||
      !Number.isFinite(wet) || wet < 0 || wet > 1) throw new RangeError('Use positive delay and feedback and echo level from 0 to 1.');
  const result = [];
  for (let index = 0; index < 14; index++) {
    const gain = index ? wet * feedback ** index : 1;
    if (gain < .02) break;
    result.push({time:index*delay, gain});
  }
  return result;
}

function initialize() {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const {width,height} = canvas;
  const delay = document.getElementById('delay');
  const feedback = document.getElementById('feedback');
  const wet = document.getElementById('wet');
  const play = document.getElementById('listen');
  const values = () => echoes(+delay.value/1000, +feedback.value/100, +wet.value/100);
  function redraw() {
    const marks=values();
    ctx.fillStyle='#241a30'; ctx.fillRect(0,0,width,height);
    const left=38, base=height-54, w=width-76, duration=Math.max(.5,marks.at(-1).time);
    ctx.font='18px system-ui';
    ctx.strokeStyle='#594665';
    for(let i=0;i<=4;i++){
      const x=left+w*i/4;
      ctx.beginPath();ctx.moveTo(x,28);ctx.lineTo(x,base);ctx.stroke();
      ctx.fillStyle='#cab7d7';ctx.fillText((duration*i/4).toFixed(1)+' s',x-17,base+25);
    }
    marks.forEach(({time,gain},index)=>{
      const x=left+time/duration*w, y=base-gain*220;
      ctx.strokeStyle=index?'#ee9cbc':'#82e5d3';
      ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x,base);ctx.lineTo(x,y);ctx.stroke();
      ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.fill();
    });
    document.getElementById('delay-value').value=delay.value+' ms';
    document.getElementById('feedback-value').value=feedback.value+'%';
    document.getElementById('wet-value').value=wet.value+'%';
    document.getElementById('reading').textContent=(marks.length-1)+((marks.length === 14) ? ' plotted echoes (preview limit)' : ' plotted echoes');
  }
  let audio;
  play.addEventListener('click',async ()=>{
    const marks=values();
    play.disabled=true;
    try {
      audio ??= new AudioContext();
      await audio.resume();
      const start=audio.currentTime+.04;
      for(const {time,gain} of marks){
        const sample=audio.createOscillator(), envelope=audio.createGain(), when=start+time;
        sample.frequency.setValueAtTime(480,when);
        sample.frequency.exponentialRampToValueAtTime(120,when+.06);
        envelope.gain.setValueAtTime(gain*.24,when);
        envelope.gain.exponentialRampToValueAtTime(.001,when+.07);
        sample.connect(envelope).connect(audio.destination);
        sample.onended = () => { sample.disconnect(); envelope.disconnect(); };
        sample.start(when);
        sample.stop(when+.08);
      }
      setTimeout(()=>{play.disabled=false;},(marks.at(-1).time+.2)*1000);
    } catch(error) {
      play.disabled=false;
      document.getElementById('reading').textContent=error.message;
    }
  });
  document.getElementById('settings').addEventListener('input',redraw);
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
  mountComparison("Echo tails", "Compare the last displayed repeat as feedback changes. The preview caps at 13 repeats.", () => {
    const marks = echoes(value('delay'),value('feedback')/100,value('wet')/100);
    const end = marks.at(-1).time;
    return ['Last plotted onset ' + end + ' ms', read('reading') + ' · ' + value('delay') + ' ms · feedback ' + value('feedback') + '% · wet ' + value('wet') + '%', end, 'Last onset (ms)'];
  });
}
