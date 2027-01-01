const step = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const deflection = {"/": [1, 0, 3, 2], "\\": [3, 2, 1, 0]};
const key = (x, y) => x + "," + y;
const turned = mirror => mirror === "/" ? String.fromCharCode(92) : "/";
export const levels = [
  {width: 6, height: 6, source: [0, 4], receiver: [5, 1], mirrors: {"2,4": "\\", "2,1": "\\"}},
  {width: 7, height: 6, source: [0, 5], receiver: [6, 4], mirrors: {"2,5": "/", "2,1": "\\", "4,1": "/", "4,4": "/"}},
];

export function traceBeam({width, height, source, receiver}, mirrors, direction = 1) {
  const validTile = point => Array.isArray(point) && point.length === 2 &&
    point.every((value, axis) => Number.isInteger(value) && value >= 0 && value < (axis === 0 ? width : height));
  if (![width, height].every(size => Number.isInteger(size) && size > 0 && size <= 100) ||
      !validTile(source) || !validTile(receiver) || key(...source) === key(...receiver)) {
    throw new RangeError("Use distinct source and beacon tiles inside a grid up to 100 by 100.");
  }
  if (!Number.isInteger(direction) || direction < 0 || direction > 3) throw new RangeError("Use one of the four beam directions.");
  if (!mirrors || typeof mirrors !== "object" || Array.isArray(mirrors) || Object.entries(mirrors).some(([position, mirror]) => {
    const tile = position.split(",").map(Number);
    return !validTile(tile) || key(...tile) !== position || typeof mirror !== "string" || !Object.hasOwn(deflection, mirror);
  })) {
    throw new RangeError("Use valid mirror coordinates and orientations.");
  }
  let [x, y] = source;
  const path = [source];
  const seen = new Set();
  while (true) {
    const state = key(x, y) + "," + direction;
    if (seen.has(state)) return {path, outcome: "loop"};
    seen.add(state);
    const [dx, dy] = step[direction];
    x += dx;
    y += dy;
    if (x < 0 || x >= width || y < 0 || y >= height) return {path, outcome: "edge"};
    path.push([x, y]);
    if (x === receiver[0] && y === receiver[1]) return {path, outcome: "lit"};
    const mirror = mirrors[key(x, y)];
    if (mirror) direction = deflection[mirror][direction];
  }
}

export function shortestHint(board, mirrors) {
  const positions = Object.keys(mirrors);
  if (positions.length > 12) throw new RangeError("Hints support up to 12 mirrors.");
  if (traceBeam(board, mirrors).outcome === "lit") return [];
  let best = null;
  for (let mask = 1; mask < 2 ** positions.length; mask++) {
    const changes = positions.filter((_, index) => (mask & (1 << index)) !== 0);
    if (best && best.length <= changes.length) continue;
    const candidate = {...mirrors};
    changes.forEach(position => { candidate[position] = turned(candidate[position]); });
    if (traceBeam(board, candidate).outcome === "lit") best = changes;
  }
  return best;
}

if (typeof document !== "undefined") {
  const board = document.querySelector("#mirror-board");
  const level = document.querySelector("#level");
  const reading = document.querySelector("#reading");
  let current;
  let mirrors;
  let tiles;
  let hint;
  function draw() {
    const {path, outcome} = traceBeam(current, mirrors);
    showAnalysis(() => {
      return compareTurns(current,mirrors).map(row=>'('+row.position+') · '+
        (row.changed?row.outcome+' · '+row.length+' tiles on path':'path unchanged'));
    });
    const selected = new Set(path.map(([x, y]) => key(x, y)));
    for (const [position, tile] of tiles) {
      tile.dataset.lit = selected.has(position);
      tile.dataset.hint = String(position === hint);
      if (mirrors[position]) {
        tile.textContent = mirrors[position];
        tile.setAttribute("aria-label", "Mirror at " + position + ", angled " + (mirrors[position] === "/" ? "forward" : "back") +
          (position === hint ? ", suggested rotation" : ""));
      }
    }
    reading.textContent = {lit: "Beacon lit!", edge: "The beam exits the board.", loop: "The beam is caught in a loop."}[outcome];
  }
  function reset() {
    current = levels[Number(level.value)];
    mirrors = {...current.mirrors};
    hint = undefined;
    document.querySelector("#hint-reading").textContent = "";
    tiles = new Map();
    board.style.setProperty("--columns", current.width);
    board.replaceChildren();
    for (let y = 0; y < current.height; y++) {
      for (let x = 0; x < current.width; x++) {
        const position = key(x, y);
        const tile = document.createElement(mirrors[position] ? "button" : "span");
        tile.className = "mirror-tile";
        tile.dataset.position = position;
        if (mirrors[position]) {
          tile.type = "button";
          tile.addEventListener("click", () => {
            mirrors[position] = turned(mirrors[position]);
            hint = undefined;
            document.querySelector("#hint-reading").textContent = "";
            draw();
          });
        } else if (position === current.source.join(",")) {
          tile.textContent = "→";
          tile.setAttribute("aria-label", "Beam source");
        } else if (position === current.receiver.join(",")) {
          tile.textContent = "✦";
          tile.setAttribute("aria-label", "Beacon");
        }
        tiles.set(position, tile);
        board.append(tile);
      }
    }
    draw();
  }
  document.querySelector("#hint").addEventListener("click", () => {
    const solution = shortestHint(current, mirrors);
    hint = solution?.[0];
    document.querySelector("#hint-reading").textContent = hint
      ? "Try turning the outlined mirror. Shortest route needs " + solution.length + (solution.length === 1 ? " turn." : " turns.")
      : solution ? "The beacon is already lit." : "There is no route from this layout.";
    draw();
  });
  document.querySelector("#reset").addEventListener("click", reset);
  level.addEventListener("change", reset);
  reset();
}

export function compareTurns(level,mirrors) {
  const current=traceBeam(level,mirrors);
  return Object.keys(mirrors).map(position=>{
    const result=traceBeam(level,{...mirrors,[position]:turned(mirrors[position])});
    return {position,outcome:result.outcome,length:result.path.length,
      changed:current.outcome!==result.outcome||JSON.stringify(current.path)!==JSON.stringify(result.path)};
  });
}

// Keep the disclosure and keyboard focus in place across board updates.
function showAnalysis(describe) {
  let box=document.querySelector('.analysis');
  if(!box){
    box=document.createElement('div');
    box.className='analysis';
    const title=document.createElement('button');
    title.type='button';
    title.setAttribute('aria-expanded','false');
    title.textContent='Mirror turn preview';
    const list=document.createElement('ul');
    list.setAttribute('aria-live','polite');
    list.hidden=true;
    list.id='analysis-list';
    title.setAttribute('aria-controls',list.id);
    title.onclick=()=>{
      list.hidden=!list.hidden;
      title.setAttribute('aria-expanded',String(!list.hidden));
      if(!list.hidden)box.refreshAnalysis();
    };
    box.append(title,list);
    document.querySelector('.workspace .panel.controls, .workspace .panel.settings').append(box);
  }
  function refresh(){
    if(box.querySelector('ul').hidden)return;
    const list=box.querySelector('ul');
    list.replaceChildren(...describe().map(text=>{
      const item=document.createElement('li');
      item.textContent=text;
      return item;
    }));
  }
  box.refreshAnalysis=refresh;
  refresh();
}
