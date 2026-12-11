import { get, make, setStatus } from '../../assets/game-editions.mjs';
import { adjacent, shortestLadder } from './rules.mjs';

const challenges = [
  ['COLD', 'WARM', 'CORD CARD WARD WORD WORM WORE CORE CARE WARE BOLD BALD BARD BARM FARM HARD HARM WARM COLD'],
  ['HEAD', 'TAIL', 'HEAD HEAL TEAL TELL TALL TAIL MEAL REAL DEAL DEAR YEAR HEAR TEAR PEAR HAIL BAIL HALL MAIL'],
  ['LEAD', 'GOLD', 'LEAD LOAD GOAD GOLD BOLD COLD SOLD FOLD MOLD HOLD TOLD LOAN LOAF LEAF BEAD BEAR GOLF'],
];
let list, words, goal, optimal;
const result = make('p', '', { id: 'ladder-progress', class: 'mini-details' });
get('status').before(result);

function render() {
  get('ladder').replaceChildren(...list.map(word => make('span', word)));
  const won = list.at(-1) === goal;
  result.textContent = Number.isFinite(optimal) ? (list.length - 1) + ' moves taken · Shortest ladder ' + optimal + ' moves' : '';
  get('submit-word').querySelectorAll('input,button').forEach(control => control.disabled = won);
  get('undo').disabled = list.length === 1;
}

function reset() {
  const [start, end, bank] = challenges[Number(get('challenge').value)];
  list = [start];
  goal = end;
  words = [...new Set(bank.split(' '))].sort();
  optimal = (shortestLadder(start, goal, words)?.length ?? Infinity) - 1;
  get('summary').textContent = start + ' → ' + goal;
  get('dictionary').textContent = words.join(' · ');
  get('word').value = '';
  setStatus('Enter a word one letter away from ' + start + '.');
  render();
}

challenges.forEach(([start, end], i) => get('challenge').append(make('option', start + ' → ' + end, { value: i })));
get('challenge').onchange = reset;
get('reset').onclick = reset;
get('undo').onclick = () => { list.pop(); setStatus('Back to ' + list.at(-1) + '.'); render(); };
get('submit-word').onsubmit = event => {
  event.preventDefault();
  const word = get('word').value.trim().toUpperCase();
  if (!words.includes(word)) { setStatus('Choose a four-letter word from the challenge list.'); return; }
  if (list.includes(word)) { setStatus('This word is already in the ladder. Undo to retrace your steps.'); return; }
  if (!adjacent(list.at(-1), word)) { setStatus('Change exactly one letter.'); return; }
  list.push(word);
  get('word').value = '';
  const steps = list.length - 1;
  setStatus(word === goal ? steps === optimal ? 'Goal reached in the fewest moves!' : 'Goal reached in ' + steps + ' moves.'
    : 'Keep going from ' + word + '.');
  render();
};
get('hint').onclick = () => {
  const start = list.at(-1);
  if (start === goal) { setStatus('You already reached the goal.'); return; }
  const route = shortestLadder(start, goal, words, list);
  if (!route) { setStatus('No unused route from this word. Try undoing your last move.'); return; }
  const steps = route.length - 1;
  setStatus('Try ' + route[1] + '. The goal is ' + steps + (steps === 1 ? ' move' : ' moves') + ' away.');
};
reset();
