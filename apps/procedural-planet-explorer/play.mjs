import { canvasCell, get, make, setStatus } from '../../assets/game-editions.mjs';
import { elevationColor, generatePlanet, HEIGHT as height, WIDTH as width } from './rules.mjs';

const board = get('board'), ctx = board.getContext('2d');
const side=10;
const biomes = {
  Ocean: ['#30699d', 'Glowing plankton', 'Sea fog'],
  Ice: ['#d4cfff', 'Crystal lichens', 'Snowfall'],
  Mountain: ['#936c9b', 'Cloud moss', 'Gentle rain'],
  Desert: ['#d5a769', 'Burrowing beetles', 'Dust storm'],
  Forest: ['#5aa990', 'Fern grazers', 'Gentle rain'],
};
let sectors, cursor = [36, 18], seed;

const layer = make('select','',{id:'map-layer'});
layer.append(make('option','Biomes',{value:'biomes'}),make('option','Elevation',{value:'elevation'}));
const mapView=make('label','Map layer');
mapView.htmlFor=layer.id;
mapView.append(layer);
get('sector').before(mapView);
const readout = make('p','',{id:'map-key',class:'mini-details'});
get('sector').before(readout);

function generate() {
  const value = get('seed').valueAsNumber;
  if (!Number.isInteger(value) || value < 0 || value > 4294967295) {
    setStatus('Use a whole seed between 0 and 4,294,967,295.');
    return;
  }
  seed = value;
  sectors = generatePlanet(seed);
  render();
  setStatus('Planet ' + seed + ' generated. Select a sector to explore.');
}

function color(tile) {
  return layer.value==='elevation' ? elevationColor(tile.elevation) : biomes[tile.kind][0];
}
layer.onchange=()=>{render();setStatus(layer.value==='elevation'?'Showing elevation.':'Showing biomes.');};

function render() {
  sectors.forEach((tile, i) => {
    ctx.fillStyle = color(tile);
    ctx.fillRect(i % width * side, Math.floor(i / width) * side, side, side);
  });
  const [x, y] = cursor;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x * side + .5, y * side + .5, side - 1, side - 1);
  const {kind,elevation} = sectors[y * width + x];
  const [, life, weather] = biomes[kind];
  get('sector').replaceChildren(...[
    ['Sector', (x + 1) + ' · ' + (y + 1)], ['Biome', kind], ['Elevation index', elevation.toFixed(2)],
    ['Life', life], ['Weather', weather],
  ].flatMap(([label, value]) => [make('dt', label), make('dd', value)]));
  readout.textContent = layer.value === 'elevation'
    ? 'Deep blue · low ocean floor. Pale gold · high ground.'
    : 'Blue · ocean. Pale purple · ice. Mauve · mountain. Gold · desert. Mint · forest.';
  board.setAttribute('aria-label', 'Sector ' + (x + 1) + ', ' + (y + 1) + ': ' + kind + ', ' + life + ', ' + weather);
}

get('generator').onsubmit = event => { event.preventDefault(); generate(); };
get('random').onclick = () => { get('seed').value = crypto.getRandomValues(new Uint32Array(1))[0]; generate(); };
board.onclick = event => { cursor = canvasCell(board, event, width, height); render(); };
board.onkeydown = event => {
  const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
  if (!delta) return;
  event.preventDefault();
  cursor = [(cursor[0] + delta[0] + width) % width, Math.max(0, Math.min(height - 1, cursor[1] + delta[1]))];
  render();
};
get('download').onclick = () => {
  const pixels = sectors.map((tile, i) => '<rect x="' + i % width + '" y="' + Math.floor(i / width) + '" width="1" height="1" fill="' + color(tile) + '"/>');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 36" width="720" height="360" shape-rendering="crispEdges">' + pixels.join('') + '</svg>';
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const link = make('a', '', { href: url, download: 'planet-' + seed + '-' + layer.value + '.svg' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
generate();
