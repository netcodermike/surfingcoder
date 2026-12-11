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
