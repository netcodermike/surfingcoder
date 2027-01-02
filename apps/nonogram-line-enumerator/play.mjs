import { get, make, setStatus } from '../../assets/game-editions.mjs';
import { analyze } from './rules.mjs';

const levels = [[7, [3, 3]], [8, [4, 2]], [10, [2, 4, 2]], [11, [1, 2, 3]], [12, [2, 1, 2]]];
const undo = make('button', 'Undo mark', { id: 'undo-mark', type: 'button' });
get('reset').before(undo);
let marks, runs, history;
const labels = ['unknown', 'filled', 'marked blank'];
const pattern = () => marks.map(mark => '?#.'[mark]).join('');

const toggle=make('button','Show cell counts',{id:'counts',type:'button','aria-pressed':'false'});
const chart=make('div');
chart.className='rule-grid';
const legend=make('p','',{class:'mini-details'});
get('hint').after(toggle);
get('row').after(chart,legend);
toggle.onclick=()=>{
  const on=toggle.getAttribute('aria-pressed')==='false';
  toggle.setAttribute('aria-pressed',String(on));
  toggle.textContent=on?'Hide cell counts':'Show cell counts';
  render();
};

function render(focus) {
  get('row').replaceChildren(...marks.map((mark, i) => {
    const cell = make('button', ['', '■', '×'][mark], {
      type: 'button', 'aria-label': 'Cell ' + (i + 1) + ', ' + labels[mark], 'data-state': mark,
    });
    cell.onclick = () => {
      setMark(i, (mark + 1) % 3);
      setStatus('Cell ' + (i + 1) + ' is ' + labels[marks[i]] + '.');
      render(i);
    };
    return cell;
  }));
  const show=toggle.getAttribute('aria-pressed')==='true';
  const {count,filled}=analyze({pattern:pattern(),runs},show);
  chart.replaceChildren();
  legend.textContent='';
  chart.style.setProperty('--columns',marks.length);
  if(show && count){
    filled.forEach((n,i)=>{
      const cell=make('span',String(n),{'aria-label':'Cell '+(i+1)+' filled in '+n+' of '+count});
      cell.style.background='rgba(77,175,164,'+(.08+.45*n/count)+')';
      cell.style.fontSize='clamp(11px,3vw,16px)';
      chart.append(cell);
    });
    legend.textContent='Times each cell is filled out of '+count+' valid rows. Zero means blank.';
  }else if(show)legend.textContent='No valid rows. Undo a conflicting mark.';
  get('clue-count').textContent = marks.length + ' cells · ' + count
    + (count === 1 ? ' possible completion' : ' possible completions');
  undo.disabled = !history.length;
  if (focus != null) get('row').children[focus].focus({ preventScroll: true });
}

function setMark(index, next) {
  history.push([index, marks[index]]);
  marks[index] = next;
}

function reset() {
  const [length, clues] = levels[Number(get('challenge').value)];
  marks = Array(length).fill(0);
  runs = clues;
  history = [];
  get('row').style.setProperty('--columns', length);
  get('clues').textContent = 'Clues  ' + clues.join(' · ');
  setStatus('Fill the runs shown in the clue.');
  render();
}

levels.forEach(([length, clues], i) => get('challenge').append(make('option', length + ' cells · ' + clues.join(' / '), { value: i })));
get('challenge').onchange = reset;
get('reset').onclick = reset;
undo.onclick = () => {
  const [index, previous] = history.pop();
  marks[index] = previous;
  setStatus('Undid the mark in cell ' + (index + 1) + '.');
  render();
  if (undo.disabled) get('row').children[index].focus({ preventScroll: true });
};
get('check').onclick = () => {
  const row = pattern();
  if (analyze({ pattern: row.replaceAll('?', '.'), runs }).count) {
    setStatus('Solved! The runs match the clues.');
  } else if (!analyze({ pattern: row, runs }).count) {
    setStatus('Some marks conflict with the clues. Undo or change a mark.');
  } else {
    const filled = row.match(/#+/g)?.map(run => run.length).join(' / ') ?? 'empty';
    setStatus('Your filled runs are ' + filled + '.');
  }
};
get('hint').onclick = () => {
  const row = pattern(), { count, forced } = analyze({ pattern: row, runs });
  if (!count) { setStatus('Some marks conflict with the clues.'); return; }
  if (!row.includes('?')) { setStatus('The row is solved.'); return; }
  const index = [...forced].findIndex((mark, i) => mark !== '?' && row[i] === '?');
  if (index < 0) { setStatus('No unmarked cell is forced by the current clues.'); return; }
  setMark(index, forced[index] === '#' ? 1 : 2);
  setStatus('Cell ' + (index + 1) + ' must be ' + (marks[index] === 1 ? 'filled.' : 'blank.'));
  render();
};
reset();
