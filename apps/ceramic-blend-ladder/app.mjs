import { mountNotebook } from './notebook.mjs';
export function blendLadder(grams, steps, start = 0, end = 100) {
  if (!Number.isFinite(grams) || grams < .01 || grams > 100000) throw Error("Enter 0.01 to 100,000 grams per sample.");
  if (!Number.isInteger(steps) || steps < 3 || steps > 21) throw Error("Enter a whole number of samples from 3 to 21.");
  if (![start, end].every(value => Number.isFinite(value) && value >= 0 && value <= 100) || start >= end) {
    throw Error("Choose an increasing start and end percentage from 0 to 100.");
  }
  const total = Math.round(Number(grams + "e2"));
  return Array.from({ length: steps }, (_, index) => {
    const fraction = start / 100 + (end - start) / 100 * index / (steps - 1);
    const b = Math.round(total * fraction);
    return { number: index + 1, ratioB: fraction, a: total - b, b };
  });
}

export function blendCsv(samples) {
  const output = ["sample,percent_b,blend_a_g,blend_b_g"];
  for (const { number, ratioB, a, b } of samples) {
    output.push([number, (ratioB * 100).toFixed(2), (a / 100).toFixed(2), (b / 100).toFixed(2)].join(","));
  }
  return output.join("\r\n") + "\r\n";
}

if (typeof document !== "undefined") {
  const grams = document.querySelector("#grams");
  const steps = document.querySelector("#steps");
  const start = document.querySelector("#start-b"), end = document.querySelector("#end-b");
  const rows = document.querySelector("#blend-rows");
  const status = document.querySelector("#reading");
  const exportButton = document.querySelector("#export-scale");
  let samples;
  function draw() {
    rows.replaceChildren();
    try {
      samples = blendLadder(grams.valueAsNumber, steps.valueAsNumber, start.valueAsNumber, end.valueAsNumber);
      for (const { number, ratioB, a, b } of samples) {
        const row = rows.insertRow();
        const starting = [207, 158, 120], ending = [106, 187, 184];
        const color = starting.map((channel, index) => Math.round(channel + ratioB * (ending[index] - channel)));
        for (const [index, value] of [number, (ratioB * 100).toFixed(1) + "%", (a / 100).toFixed(2), (b / 100).toFixed(2)].entries()) {
          const cell = row.insertCell();
          cell.textContent = value;
          if (index === 0) cell.style.borderInlineStart = "5px solid rgb(" + color.join(" ") + ")";
        }
      }
      const totals = samples.reduce(({ a, b }, sample) => ({ a: a + sample.a, b: b + sample.b }), { a: 0, b: 0 });
      status.textContent = samples.length + " samples · " + (totals.a / 100).toFixed(2) + " g A + " +
        (totals.b / 100).toFixed(2) + " g B · " + ((totals.a + totals.b) / 100).toFixed(2) + " g total";
      exportButton.disabled = false;
    } catch (error) {
      samples = undefined;
      status.textContent = error.message;
      exportButton.disabled = true;
    }
  }
  for (const input of [grams, steps, start, end]) input.addEventListener("input", draw);
  exportButton.addEventListener("click", () => {
    if (!samples) return;
    const href = URL.createObjectURL(new Blob([blendCsv(samples)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = "ceramic-blend-ladder.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
  draw();
}

if (typeof document !== 'undefined') {
  mountNotebook("Blend batch log", "Compare batch sizes and retain material totals and individual sample weights.", "ceramic-blend-ladder", () => {
    const fields = {};
    const labels = {
      "Grams per sample": "grams",
      "Samples": "steps",
      "Start B (%)": "start-b",
      "End B (%)": "end-b",
      "Totals": "reading",
      "Weighing sheet": "blend-rows"
    };
    for (const [name,id] of Object.entries(labels)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.matches('input,textarea') && !node.disabled && (!node.validity.valid || (node.type === 'number' && !node.value))) return null;
      fields[name] = node.tagName === 'SELECT' ? node.selectedOptions[0]?.textContent ?? '—'
        : (node.value ?? node.innerText).trim();
    }
    const statsPanel = document.querySelector('#stats,#metrics');
    if (statsPanel) {
      for (const term of statsPanel.querySelectorAll('dt')) {
        fields[term.textContent.trim()] = term.nextElementSibling.textContent.trim();
      }
      if (!statsPanel.querySelector('dt')) return null;
    }
    if (!document.querySelector('#blend-rows tr')) return null;
    for (const [j,key] of ['A','B'].entries()) fields['Material '+key] = (Array.from(document.querySelectorAll('#blend-rows tr')).reduce((sum,row) => sum + Number(row.cells[j+2].textContent),0)).toFixed(2)+' g';
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
