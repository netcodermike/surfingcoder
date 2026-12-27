export function point(xRate, yRate, phase, t) {
  return { x: Math.sin(xRate*t+(phase % 360)*Math.PI/180), y: Math.sin(yRate*t) };
}

export function repeatPeriod(xRate, yRate) {
  if (![xRate,yRate].every(rate=>Number.isSafeInteger(rate) && rate>0)) throw new RangeError('Frequency multipliers must be positive integers.');
  while (yRate) [xRate,yRate]=[yRate,xRate%yRate];
  return 2*Math.PI/xRate;
}

function initialize() {
  const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
  const get=id=>document.getElementById(id);
  const {width,height}=canvas;
  function redraw() {
    const xRate=+get('x-rate').value, yRate=+get('y-rate').value, phase=+get('phase').value;
    const progress=get('trace-progress').valueAsNumber;
    const period=repeatPeriod(xRate,yRate);
    const steps=Math.max(1,Math.round(980*progress/100));
    get('x-rate-value').value=xRate;
    get('y-rate-value').value=yRate;
    get('phase-value').value=phase+'°';
    get('trace-value').value=progress+'%';
    get('reading').textContent=xRate+' × '+yRate+' · '+phase+'° phase · repeats in '+period.toFixed(3)+' rad';
    const fill=ctx.createRadialGradient(width/2,height/2,15,width/2,height/2,width*.6);
    fill.addColorStop(0,'#221e3a');fill.addColorStop(1,'#11111e');
    ctx.fillStyle=fill;ctx.fillRect(0,0,width,height);
    ctx.strokeStyle='#4f3c68';ctx.lineWidth=1;ctx.beginPath();
    ctx.moveTo(32,height/2);ctx.lineTo(width-32,height/2);
    ctx.moveTo(width/2,32);ctx.lineTo(width/2,height-32);ctx.stroke();
    let previous=point(xRate,yRate,phase,0);
    ctx.lineWidth=3;
    ctx.lineCap='round';
    for(let i=1;i<=steps && progress>0;i++){
      const next=point(xRate,yRate,phase,i/steps*period*progress/100);
      ctx.strokeStyle='hsl('+(178+145*i/980)+' 86% 73%)';
      ctx.beginPath();
      ctx.moveTo(width/2+previous.x*(width*.42),height/2-previous.y*(height*.39));
      ctx.lineTo(width/2+next.x*(width*.42),height/2-next.y*(height*.39));
      ctx.stroke();
      previous=next;
    }
    ctx.fillStyle='#fff1b9';
    ctx.beginPath();
    ctx.arc(width/2+previous.x*(width*.42),height/2-previous.y*(height*.39),5,0,2*Math.PI);
    ctx.fill();
  }
  get('settings').addEventListener('input',redraw);
  get('save').addEventListener('click',()=>{
    const anchor=document.createElement('a');
    anchor.href=canvas.toDataURL('image/png');
    anchor.download='lissajous-phase.png';
    anchor.click();
  });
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
  mountComparison("Frequency portraits", "Compare reduced frequency ratios and phase shifts. Look for the same shape at higher rates.", () => {
    const x = value('x-rate'), y = value('y-rate');
    let a = x, b = y;
    while (b) [a,b] = [b,a%b];
    return ['Reduced ratio ' + x/a + ':' + y/a, read('reading'), a, 'Common frequency factor'];
  });
}
