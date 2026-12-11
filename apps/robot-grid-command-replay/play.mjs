import { get, make, setStatus } from '../../assets/game-editions.mjs';
import { replay } from './rules.mjs';

const levels = [
  ['First crossing', ['S..#.', '##.#.', '..G..', '.###.', '.....']],
  ['Switchback', ['S.#..', '#.#.#', '#...#', '###.#', 'G...#']],
  ['Around the island', ['S....', '.###.', '.#G#.', '.#.#.', '.....']],
];
const back = make('button', 'Previous step', { id: 'back', type: 'button' });
get('step').before(back);
let map, frames, cursor;

function render() {
  const { x, y, heading, collisions } = frames[cursor];
  const cells = map.flatMap((row, yy) => [...row].map((tile, xx) => {
    const robot = xx === x && yy === y;
    const kind = robot ? 'robot' : tile === '#' ? 'wall' : tile === 'G' ? 'target' : 'floor';
    return make('span', robot ? '→↓←↑'[heading] : tile === 'G' ? '◎' : '', { class: kind });
  }));
  get('board').style.gridTemplateColumns = 'repeat('+map[0].length+', 1fr)';
  get('board').replaceChildren(...cells);
  get('board').setAttribute('aria-label', 'Robot row ' + (y + 1) + ', column ' + (x + 1) + ', facing ' + ['east', 'south', 'west', 'north'][heading]);
  const total = frames.length - 1;
  get('progress').textContent = 'Command ' + cursor + ' of ' + total + ' · Collisions: ' + collisions;
  back.disabled = cursor === 0;
  get('step').disabled = total > 0 && cursor === total;
}

function reset() {
  map = levels[Number(get('challenge').value)][1];
  const commands = get('commands').value.toUpperCase().replace(/\s/g, '');
  frames = replay(map, /^[FLR]*$/.test(commands) && commands.length <= 120 ? commands : '');
  cursor = 0;
  render();
  setStatus('Write a program to finish on the marked goal.');
}

function go(to) {
  const end = frames.length - 1;
  if (!end) { setStatus('Enter up to 120 commands using F, L, and R.'); return; }
  cursor = Math.max(0, Math.min(to, end));
  const { command, atGoal, hit, collisions } = frames[cursor];
  if (cursor === end) {
    setStatus(atGoal ? (collisions ? 'Program finished at the goal with collisions.' : 'Program finished at the goal with no collisions!')
      : 'Program finished away from the goal.');
  } else if (!cursor) setStatus('Back at the start of the program.');
  else {
    const outcome = hit ? 'was blocked.' : !atGoal ? 'executed.'
      : frames[cursor - 1].atGoal ? 'turned on the goal.' : 'reached the goal.';
    setStatus('Command ' + cursor + ' (' + command + ') ' + outcome);
  }
  render();
}

levels.forEach(([name], i) => get('challenge').append(make('option', name, { value: i })));
get('challenge').onchange = reset;
get('reset').onclick = reset;
get('commands').oninput = reset;
get('step').onclick = () => go(cursor + 1);
back.onclick = () => go(cursor - 1);
get('program').onsubmit = event => { event.preventDefault(); reset(); go(frames.length - 1); };
reset();
