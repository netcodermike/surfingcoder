function checkBaseline(baseline) {
  if (!Number.isFinite(baseline) || baseline <= 0 || baseline > 2) throw new RangeError('Choose a baseline above 0 and at most 2 AU.');
}

export function observe(distancePc, baseline = 2) {
  if (!Number.isFinite(distancePc) || distancePc <= 0) throw new Error("Enter a positive distance in parsecs.");
  checkBaseline(baseline);
  const angle = 1 / distancePc;
  const separation = baseline / distancePc, lightYears = 3.262 * distancePc;
  if (![angle, separation, lightYears].every(Number.isFinite) || separation === 0) throw new RangeError('Distance is outside the measurable numeric range.');
  return {angle, separation, lightYears, first: -separation / 2, second: separation / 2};
}

export function inferDistance(separation, baseline = 2) {
  if (!Number.isFinite(separation) || separation <= 0) throw new Error("Enter a positive apparent separation.");
  checkBaseline(baseline);
  const distance = baseline / separation;
  if (!Number.isFinite(distance) || distance === 0) throw new RangeError('Separation is outside the measurable numeric range.');
  return distance;
}

if (typeof document !== "undefined") {
  const distance = document.querySelector("#distance");
  const reading = document.querySelector("#reading");
  const distanceOutput = document.querySelector("#distance-label");
  const baseline = document.querySelector('#baseline');
  const shift = document.querySelector("#shift");
  const result = document.querySelector("#inference");
  function draw() {
    const pc = Number(distance.value);
    const {angle, separation, lightYears, first, second} = observe(pc, baseline.valueAsNumber);
    distanceOutput.value = pc + " pc";
    document.querySelector('#baseline-label').value = baseline.value + ' AU';
    for (const [id, position] of [["first", first], ["second", second]]) {
      document.querySelector("#" + id).setAttribute("transform", "translate(" + (400 + position * 160) + " 152)");
    }
    reading.textContent = angle.toFixed(3) + " arcsec parallax · " + separation.toFixed(3) +
      " arcsec across the two dates · " + lightYears.toFixed(2) + " light-years";
  }
  function estimate() {
    try {
      result.textContent = inferDistance(shift.valueAsNumber, baseline.valueAsNumber).toFixed(2) + " pc from the apparent shift";
    } catch (error) {
      result.textContent = error.message;
    }
  }
  distance.addEventListener("input", draw);
  baseline.addEventListener('input', () => { draw(); estimate(); });
  document.querySelector('#use-shift').addEventListener('click', () => {
    shift.value = observe(distance.valueAsNumber, baseline.valueAsNumber).separation;
    estimate();
  });
  shift.addEventListener("input", estimate);
  draw();
  estimate();
}

// Evaluate independent settings without repeatedly moving the live controls.
export function scenarioValue(x, v) {
  return observe(x, v.baseline).separation;
}

export function sampleSettings(low, high, step) {
  if (![low, high, step].every(Number.isFinite) || step <= 0 || high < low) return [];
  const ticks = Math.floor((high - low) / step + 1e-9);
  const intervals = Math.min(6, ticks);
  return Array.from({length: intervals + 1}, (_, i) =>
    Number((low + Math.round(i * ticks / (intervals || 1)) * step).toPrecision(12)));
}

function mountScenarios() {
  const main = document.querySelector('main');
  if (!main) return;
  const control = document.getElementById('distance');
  const host = document.createElement('section');
  host.id = 'scenario-panel';
  host.setAttribute('aria-label', 'Apparent shift (arcsec) by Distance (pc)');
  host.style.cssText = 'display:block;grid-column:1/-1;margin:1rem auto;min-width:0;width:100%;box-sizing:border-box';
  main.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      article{background:#201a2b;color:#f9f3ff;border:1px solid #544364;border-radius:16px;padding:clamp(14px,2vw,24px);font:1rem/1.45 system-ui}
      h2{font-size:1.2rem;margin:0}p{margin:.45rem 0 .9rem;color:#dfd2ef}
      output{display:block;color:#8ef1da;font-weight:650;margin:.5rem 0}
      div{display:grid;gap:5px}
      button{display:grid;grid-template-columns: minmax(4rem,15%) 1fr minmax(5.5rem,20%);align-items:center;gap:.4rem;background:#30283d;color:inherit;cursor:pointer;padding:.45rem .65rem;border:1px solid transparent;border-radius:8px;min-height:44px;font:inherit;font-variant-numeric:tabular-nums;text-align:left}
      button:hover,button[aria-pressed=true]{background:#433457;border-color:#d9aaff}
      button:focus-visible{outline:3px solid #ffcf80;outline-offset:1px}
      button:disabled{color:#c7bbcf;cursor:default}
      b{text-align:right;overflow-wrap:anywhere}
      span{position:relative;background:#181320;height:.85rem;border-radius:4px}
      i{position:absolute;top:0;height:100%;border-radius:4px;background:#79ddcc}
      em{position:absolute;top:-3px;bottom:-3px;width:1px;background:#eee1ff}
      small{display:block;margin-top:.8rem;color:#dbcaed}
      @media(max-width:460px){button{font-size:.875rem;padding:.4rem;grid-template-columns:3.5rem 1fr 5.1rem}}
    </style>
    <article><h2>Apparent shift (arcsec)</h2><p>Double the distance and the apparent shift halves for a fixed baseline.</p>
      <output aria-live="polite"></output><div></div>
      <small>Select a row to update the diagram. Bars start at zero. A dash marks an unavailable result.</small>
    </article>`;
  const list = root.querySelector('div');
  const status = root.querySelector('output');
  const format = value => Number.isFinite(value) ? String(Number(value.toPrecision(5))) : '—';
  function refresh() {
    const inputs = [...main.querySelectorAll('input[id],select[id]')];
    if (control.disabled || inputs.some(input => !input.disabled && (!input.validity.valid || (input.type === 'number' && !Number.isFinite(input.valueAsNumber))))) {
      status.textContent = control.disabled ? 'Enable Distance (pc) to compare settings.' : 'Check the input values above.';
      list.replaceChildren();
      return;
    }
    const settings = Object.fromEntries(inputs.map(input => [input.id,
      input.type === 'checkbox' ? input.checked : input.tagName === 'SELECT' ? input.value : input.valueAsNumber]));
    const calculate = x => {
      try { return scenarioValue(x, settings); }
      catch (error) {
        if (error instanceof RangeError) return null;
        throw error;
      }
    };
    const current = control.valueAsNumber;
    let low = Number(control.min), high = Number(control.max);
    const step = control.step === 'any' ? (high-low)/6 : Number(control.step || 1);
    const samples = sampleSettings(low,high,step);
    const results = samples.map(calculate);
    const valid = results.filter(Number.isFinite);
    const min = Math.min(0,...valid), max = Math.max(0,...valid);
    const scale = 100 / (max-min || 1);
    const zero = -min * scale;
    status.textContent = 'Distance (pc) · ' + format(current) + ' → ' + format(calculate(current));
    while (list.childElementCount > samples.length) list.lastChild.remove();
    samples.forEach((x,index) => {
      const y = results[index];
      const row = list.children[index] || document.createElement('button');
      if (!row.parentNode) {
        row.type = 'button';
        row.innerHTML = '<strong></strong><span><i></i><em></em></span><b></b>';
        list.append(row);
      }
      row.disabled = !Number.isFinite(y);
      row.setAttribute('aria-pressed',String(Math.abs(current-x)<1e-9));
      row.setAttribute('aria-label','Distance (pc) ' + format(x) + ', Apparent shift (arcsec) ' + format(y));
      row.querySelector('strong').textContent = format(x);
      row.querySelector('b').textContent = format(y);
      const bar = row.querySelector('i');
      const width = row.disabled ? 0 : Math.abs(y)*scale;
      bar.style.width = width + '%';
      bar.style.left = (y < 0 ? zero-width : zero) + '%';
      bar.style.background = y < 0 ? '#ffc185' : '#79ddcc';
      row.querySelector('em').style.left = zero + '%';
      row.onclick = () => {
        control.value = String(x);
        control.dispatchEvent(new Event('input',{bubbles:true}));
        control.dispatchEvent(new Event('change',{bubbles:true}));
      };
    });
  }
  let frame;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; refresh(); });
  }
  for (const name of ['input','change','click','reset','pointerup']) main.addEventListener(name,schedule);
  main.addEventListener('pointermove', event => { if (event.buttons) schedule(); });
  refresh();
}

if (typeof document !== 'undefined') mountScenarios();
