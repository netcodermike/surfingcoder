import { mountNotebook } from './notebook.mjs';
export function planCurb(total, segments) {
  if (!Number.isFinite(total) || total <= 0 || total > 5000) throw new Error("Frontage must be between 0 and 5,000 feet.");
  if (!Array.isArray(segments) || !segments.length || segments.length > 20) throw new Error("Enter between one and twenty segments.");
  let used = 0;
  const blocks = segments.map(({name, feet}) => {
    if (typeof name !== "string" || !name.trim() || name.length > 50 || !Number.isFinite(feet) || feet <= 0 || feet > 5000) {
      throw new Error("Each segment needs a name and a positive length up to 5,000 feet.");
    }
    const from = used;
    used += feet;
    return {name, feet, from, to: used};
  });
  const difference = total - used;
  const tolerance = Number.EPSILON * Math.max(total, used) * blocks.length;
  return {blocks, used, remaining: Math.abs(difference) <= tolerance ? 0 : difference};
}

export function readSegments(text) {
  return text.trim().split(/\r?\n/).filter(line => line.trim()).map(line => {
    const parts = line.split(",");
    if (parts.length !== 2 || !parts[1].trim()) throw new Error("Use a name and length on each line, separated by a comma.");
    return {name: parts[0].trim(), feet: Number(parts[1])};
  });
}

if (typeof document !== "undefined") {
  const form = document.querySelector("#curb-form");
  const strip = document.querySelector("#curb-strip");
  const rows = document.querySelector("#curb-rows");
  const reading = document.querySelector("#reading");
  const format = new Intl.NumberFormat(undefined, {maximumFractionDigits: 2});
  const colors = ["#c096f0", "#74d5cd", "#f6bd83", "#8aa9ff", "#f09aba"];
  const svg = (tag, options) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(options)) node.setAttribute(name, value);
    return node;
  };
  form.addEventListener("submit", event => {
    event.preventDefault();
    try {
      const frontage = Number(form.elements.frontage.value);
      const result = planCurb(frontage, readSegments(form.elements.segments.value));
      const scale = 700 / Math.max(frontage, result.used);
      const x = length => 30 + length * scale;
      strip.replaceChildren(svg("rect", {x: 30, y: 45, width: 700, height: 54, rx: 8, fill: "#2c2638"}));
      rows.replaceChildren();
      result.blocks.forEach(({name, feet, from, to}, index) => {
        const color = colors[index % colors.length];
        const rect = svg("rect", {x: x(from), y: 45, width: feet * scale, height: 54, fill: color});
        const title = svg("title", {});
        title.textContent = name + " · " + format.format(feet) + " ft";
        rect.append(title);
        strip.append(rect);
        const row = document.createElement("tr");
        const excess = result.remaining < 0 ? Math.min(feet, Math.max(0, to - frontage)) : 0;
        for (const value of [name, format.format(from), format.format(to), format.format(feet), format.format(excess)]) {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.append(cell);
        }
        row.firstElementChild.style.borderInlineStart = "4px solid " + color;
        rows.append(row);
      });
      if (result.remaining < 0) {
        const overrun = svg("rect", {class: "overrun", x: x(frontage), y: 45, width: -result.remaining * scale,
          height: 54, fill: "#941f46", "fill-opacity": .46, stroke: "#ff8fa4", "stroke-width": 2});
        overrun.style.pointerEvents = "none";
        strip.append(overrun);
      }
      strip.append(svg("line", {x1: x(frontage), x2: x(frontage), y1: 30, y2: 116, stroke: "#fff2dc", "stroke-width": 3}));
      const end = svg("text", {x: Math.max(140, x(frontage)), y: 141, fill: "#f1e6ff", "text-anchor": "end"});
      end.textContent = "Frontage " + format.format(frontage) + " ft";
      strip.append(end);
      reading.textContent = format.format(result.used) + " ft assigned · " +
        format.format(Math.abs(result.remaining)) + (result.remaining < 0 ? " ft over frontage" : " ft available");
    } catch (error) {
      strip.replaceChildren();
      rows.replaceChildren();
      reading.textContent = error.message;
    }
  });
  form.addEventListener("input", () => { if (form.checkValidity()) form.requestSubmit(); });
  form.requestSubmit();
}

if (typeof document !== 'undefined') {
  mountNotebook("Frontage alternatives", "Compare proposed curb allocations and check the space remaining on each block.", "curb-use-strip-planner", () => {
    const fields = {};
    const labels = {
      "Frontage (ft)": "frontage",
      "Assignments": "segments",
      "Capacity": "reading"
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
    if (!document.querySelector('#curb-rows tr')) return null;
    fields['Spare feet'] = Number(planCurb(Number(fields['Frontage (ft)']), readSegments(fields.Assignments)).remaining.toFixed(2));
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
