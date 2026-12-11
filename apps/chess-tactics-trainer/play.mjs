import { get, make, setStatus } from '../../assets/game-editions.mjs';

const exercises = [
  { piece: 'queen', from: 'd2', to: 'e2', prompt: 'Give check with the queen along the e-file.' },
  { piece: 'knight', from: 'd5', to: 'f6', prompt: 'Give check with the knight from the f-file.' },
  { piece: 'rook', from: 'a2', to: 'a8', prompt: 'Give check with the rook along the eighth rank.' },
];
const glyph = { queen: '♕', knight: '♘', rook: '♖' };
const passed = new Set();
let index = 0;
let selected, demonstration = false;
const replay = make('button', 'Replay starting position', { id: 'replay', type: 'button' });
get('next').before(replay);
function squareButton(square) {
  return get('board').querySelector('[data-square="' + square + '"]');
}

function render() {
  const puzzle = exercises[index];
  const squareWithPiece = demonstration ? puzzle.to : puzzle.from;
  replay.disabled = !demonstration;
  get('prompt').textContent = puzzle.prompt;
  get('progress').textContent = 'Exercise ' + (index + 1) + ' of ' + exercises.length + ' · Solved ' + passed.size;
  const squares = Array.from({ length: 64 }, (_, i) => {
    const x = i % 8, y = Math.floor(i / 8);
    const square = 'abcdefgh'[x] + (8 - y);
    const icons = { e8: '♚', e1: '♔', [squareWithPiece]: glyph[puzzle.piece] };
    const name = { e8: 'black king', e1: 'white king', [squareWithPiece]: 'white ' + puzzle.piece };
    const cell = make('button', icons[square] || '', {
      class: 'square-chess ' + ((x + y) % 2 ? 'black-square' : 'white-square') + (square === selected ? ' selected' : ''),
      'aria-label': square + (name[square] ? ', ' + name[square] : ''),
      'aria-pressed': String(square === selected), 'data-square': square,
    });
    cell.onclick = () => {
      if (demonstration) { setStatus('The checking move is on the board. Replay the start to try again.'); return; }
      if (square === puzzle.from || !selected) {
        if (square !== puzzle.from) { setStatus('Select the white ' + puzzle.piece + ' first.'); return; }
        selected = square;
        render();
        squareButton(square).focus({ preventScroll: true });
      } else check(selected + square, true);
    };
    return cell;
  });
  get('board').replaceChildren(...squares);
}

function check(move, focus = false) {
  const { from, to } = exercises[index];
  if (move !== from + to) { setStatus('Try another move that fits the prompt.'); return; }
  passed.add(index);
  selected = null;
  demonstration = true;
  render();
  if (focus) squareButton(to).focus({ preventScroll: true });
  setStatus('Check! ' + from + ' to ' + to + '.' + (passed.size === exercises.length ? ' All exercises solved.' : ''));
}

get('submit-move').onsubmit = event => {
  event.preventDefault();
  check(get('move').value.toLowerCase().replace(/[\s-]/g, ''));
};
get('hint').onclick = () => {
  const { from, to } = exercises[index];
  setStatus('Try ' + from + ' to ' + to + '.');
};
replay.onclick = () => {
  demonstration = false;
  selected = null;
  get('move').value = '';
  setStatus('Starting position restored. White to move.');
  render();
  squareButton(exercises[index].from).focus({ preventScroll: true });
};
get('next').onclick = () => {
  demonstration = false;
  index = (index + 1) % exercises.length;
  selected = null;
  get('move').value = '';
  setStatus('White to move.');
  render();
};
setStatus('White to move.');
render();
