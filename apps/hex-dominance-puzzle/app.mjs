export const boards = [
  { name: 'Shoal', radius: 1, rocks: ['0,0'] },
  { name: 'Tide pools', radius: 2, rocks: ['0,0', '-1,2', '2,-1'] },
  { name: 'Breakwater', radius: 3, rocks: ['0,0', '1,0', '-2,1', '0,3', '2,-2', '-1,-1'] },
];

export function makeBoard(radius, rocks) {
  const blocked = new Set(rocks);
  const tiles = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = Math.max(-radius, -radius - r); q <= Math.min(radius, radius - r); q++) {
      const key = q + ',' + r;
      tiles.push({ q, r, key, blocked: blocked.has(key) });
    }
  }
  return { radius, tiles };
}

export function covers(beacon, tile) {
  const q = beacon.q - tile.q;
  const r = beacon.r - tile.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 1;
}

export function solve(board, selected, budget) {
  if (!Number.isInteger(budget) || budget < 0 || selected.length > budget || new Set(selected).size !== selected.length) return null;
  const tiles = board.tiles.filter(tile => !tile.blocked);
  const bits = tiles.map((_, i) => 1n << BigInt(i));
  const indices = new Map(tiles.map((tile, i) => [tile.key, i]));
  if (selected.some(key => !indices.has(key))) return null;
  const neighbors = tiles.map(beacon => tiles.flatMap((tile, i) => covers(beacon, tile) ? [i] : []));
  const masks = neighbors.map(group => group.reduce((mask, i) => mask | bits[i], 0n));
  const all = (1n << BigInt(tiles.length)) - 1n;
  const covered = selected.reduce((mask, key) => mask | masks[indices.get(key)], 0n);
  const deadEnds = new Set();

  function search(uncovered, slots) {
    if (uncovered === 0n) return [];
    if (slots === 0) return null;
    const signature = uncovered.toString(16) + '/' + slots;
    if (deadEnds.has(signature)) return null;

    // Every solution has to cover this cell. Try the most constrained cell first.
    let options;
    for (const [i, bit] of bits.entries()) {
      if (!(uncovered & bit)) continue;
      if (!options || neighbors[i].length < options.length) options = neighbors[i];
    }
    for (const index of options) {
      const tail = search(uncovered & ~masks[index], slots - 1);
      if (tail) return [tiles[index].key, ...tail];
    }
    deadEnds.add(signature);
    return null;
  }

  const extra = search(all & ~covered, budget - selected.length);
  return extra ? [...selected, ...extra] : null;
}

export function addedCoverage(board, position, selected) {
  const open = board.tiles.filter(tile => !tile.blocked);
  const candidate = open.find(tile => tile.key === position);
  if (!candidate) return [];
  const selectedKeys = new Set(selected);
  const beacons = open.filter(tile => selectedKeys.has(tile.key));
  return open.filter(tile => covers(candidate, tile) && !beacons.some(beacon => covers(beacon, tile))).map(tile => tile.key);
}

export function minimumBeacons(board) {
  for (let budget = 0; budget <= board.tiles.length; budget++) {
    const solution = solve(board, [], budget);
    if (solution) return solution;
  }
  throw new Error('A board must have a solution.');
}

if (typeof document !== 'undefined') {
  const byId = id => document.getElementById(id);
  const selector = byId('level');
  const stage = byId('board');
  const reading = byId('reading');
  const guidance = byId('guidance');
  const selected = new Set();
  let board, budget, suggested, preview;

  function repaint() {
    const beacons = board.tiles.filter(tile => selected.has(tile.key));
    showAnalysis(() => {
      const audit=coverageAudit(board,selected);
      return ['Uncovered · '+audit.free,'Covered once · '+audit.single,'Overlapping · '+audit.shared,
        ...audit.loss.map(([name,n])=>'Remove ('+name+') · lose '+n+' tiles')];
    });
    const open = board.tiles.filter(tile => !tile.blocked);
    const previewMode = byId('preview').checked;
    const gain = new Set(previewMode && preview !== undefined ? addedCoverage(board, preview, selected) : []);
    byId('preview-reading').textContent = !previewMode ? '' : preview === undefined
      ? 'Select an open tile to preview its added coverage.'
      : 'Tile ' + preview + ' adds ' + gain.size + (gain.size === 1 ? ' uncovered tile.' : ' uncovered tiles.');
    let covered = 0;
    for (const [i, tile] of board.tiles.entries()) {
      const control = stage.children[i];
      const isBeacon = selected.has(tile.key);
      const isCovered = !tile.blocked && beacons.some(beacon => covers(beacon, tile));
      const state = tile.blocked ? 'blocked' : isBeacon ? 'beacon' : isCovered ? 'covered' : 'open';
      if (isCovered) covered++;
      control.dataset.state = state;
      control.dataset.hint = String(tile.key === suggested);
      control.dataset.preview = String(gain.has(tile.key));
      control.textContent = isBeacon ? '✦' : tile.blocked ? '×' : tile.key === suggested ? '◇' : '';
      control.setAttribute('aria-label', state + ' tile ' + tile.key + (tile.key === suggested ? ', hint' : '') +
        (gain.has(tile.key) ? ', newly covered in preview' : ''));
      if (!tile.blocked) control.setAttribute('aria-pressed', String(isBeacon));
    }
    reading.textContent = 'Covered ' + covered + ' of ' + open.length + ' · Beacons left ' + (budget - selected.size);
    if (covered === open.length) guidance.textContent = 'Solved with ' + selected.size + ' beacons.';
  }

  function toggle(tile) {
    if (byId('preview').checked) {
      preview = tile.key;
      repaint();
      return;
    }
    guidance.textContent = '';
    suggested = undefined;
    if (selected.has(tile.key)) selected.delete(tile.key);
    else if (selected.size < budget) selected.add(tile.key);
    else guidance.textContent = 'Remove a beacon before placing another.';
    repaint();
  }

  function load(index) {
    const preset = boards[index];
    board = makeBoard(preset.radius, preset.rocks);
    budget = minimumBeacons(board).length;
    const span = 2 * preset.radius + 1;
    const rise = 1.5 * preset.radius + 1;
    selected.clear();
    suggested = undefined;
    preview = undefined;
    guidance.textContent = '';
    stage.style.aspectRatio = String(Math.sqrt(3) / 2 * span / rise);
    stage.replaceChildren(...board.tiles.map(tile => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hex-cell';
      button.dataset.tile = tile.key;
      button.style.left = ((tile.q + tile.r / 2 + preset.radius + .5) * 100 / span) + '%';
      button.style.top = ((.75 * (tile.r + preset.radius) + .5) * 100 / rise) + '%';
      button.style.width = (96 / span) + '%';
      button.style.height = (96 / rise) + '%';
      button.disabled = tile.blocked;
      button.onclick = () => toggle(tile);
      return button;
    }));
    repaint();
  }

  boards.forEach((board, index) => selector.append(new Option(board.name, index)));
  selector.onchange = () => load(Number(selector.value));
  byId('reset').onclick = () => load(Number(selector.value));
  byId('preview').onchange = () => { preview = undefined; repaint(); };
  byId('hint').onclick = () => {
    const solution = solve(board, [...selected], budget);
    suggested = solution?.find(key => !selected.has(key));
    guidance.textContent = suggested ? 'Try the outlined tile.' :
      solution ? 'Every open tile is covered.' : 'Move a beacon to make room for a solution.';
    repaint();
  };
  load(0);
}

export function coverageAudit(board,selected) {
  const open=board.tiles.filter(tile=>!tile.blocked);
  const beacons=open.filter(tile=>selected.has(tile.key));
  const costs=new Map(beacons.map(b=>[b.key,0]));
  let free=0,single=0,shared=0;
  for(const tile of open){
    const hits=beacons.filter(b=>covers(b,tile));
    if(!hits.length)free++;
    else if(hits.length===1){
      single++;
      const key=hits[0].key;
      costs.set(key,costs.get(key)+1);
    }else shared++;
  }
  return {free,single,shared,loss:[...costs]};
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
    title.textContent='Coverage audit';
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
