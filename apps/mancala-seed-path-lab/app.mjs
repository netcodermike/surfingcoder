const stores = [6, 13];
const pitGroups = [[0, 1, 2, 3, 4, 5], [7, 8, 9, 10, 11, 12]];
const playerNames = ['South', 'North'];
const scenarios = {
  opening: { counts: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], player: 0 },
  capture: { counts: [1, 0, 3, 2, 1, 2, 4, 2, 1, 2, 1, 5, 2, 3], player: 0 },
  again: { counts: [2, 1, 3, 2, 2, 1, 6, 3, 0, 2, 1, 2, 3, 5], player: 0 },
  finish: { counts: [0, 0, 0, 0, 0, 1, 19, 1, 2, 2, 2, 3, 1, 17], player: 0 },
};

export function position(name) {
  const source = Object.hasOwn(scenarios, name) && scenarios[name];
  if (!source) throw new RangeError('Unknown position');
  return { counts: [...source.counts], player: source.player };
}

function pitName(index) {
  return index === 6 || index === 13
    ? playerNames[index === 6 ? 0 : 1] + ' store'
    : playerNames[index < 6 ? 0 : 1] + ' pit ' + (index % 7 + 1);
}

export function sow(state, start) {
  const { counts, player } = state ?? {};
  if (![0, 1].includes(player) || !Array.isArray(counts) || counts.length !== 14 ||
      Array.from(counts).some(value => !Number.isSafeInteger(value) || value < 0) ||
      counts.reduce((sum, value) => sum + value, 0) > 120) {
    throw new RangeError('Use a two-player board with fourteen non-negative counts and at most 120 seeds');
  }
  const other = 1 - player;
  if (!pitGroups[player].includes(start) || !counts[start] ||
      pitGroups.some(group => group.every(pit => counts[pit] === 0))) {
    throw new RangeError('Choose a populated pit on the active side of a live board');
  }
  const next = [...counts];
  let hand = next[start];
  next[start] = 0;
  const frames = [{ counts: [...next], at: start, text: 'Pick up ' + hand + ' from ' + pitName(start) + '.' }];
  let landing = start;
  while (hand > 0) {
    landing = (landing + 1) % 14;
    if (landing === stores[other]) continue;
    next[landing] += 1;
    hand -= 1;
    frames.push({ counts: [...next], at: landing, text: 'Sow one in ' + pitName(landing) + ' · ' + hand + ' in hand.' });
  }
  const opposite = 12 - landing;
  let captured = 0;
  if (pitGroups[player].includes(landing) && next[landing] === 1 && next[opposite] > 0) {
    captured = next[landing] + next[opposite];
    next[landing] = 0;
    next[opposite] = 0;
    next[stores[player]] += captured;
    frames.push({ counts: [...next], at: stores[player], text: 'Capture ' + captured + ' seeds for ' + playerNames[player] + '.' });
  }
  const finished = pitGroups.some(group => group.every(pit => next[pit] === 0));
  const again = !finished && landing === stores[player];
  if (finished) {
    for (const side of [0, 1]) {
      for (const pit of pitGroups[side]) {
        next[stores[side]] += next[pit];
        next[pit] = 0;
      }
    }
    frames.push({ counts: [...next], at: null, text: 'Collect remaining seeds into the players’ stores.' });
  }
  return { counts: next, player: again ? player : other, finished, again, captured, frames };
}

function init() {
  const byId = id => document.getElementById(id);
  const scenario = byId('scenario');
  const board = byId('board');
  let state = position(scenario.value);
  let move = null;
  let frame = -1;
  let log = [];

  function draw() {
    const current = move?.frames[frame];
    showAnalysis(() => {
      if(move)return ['Finish sowing to compare the next turn.'];
      if(state.finished)return ['The game is complete.'];
      return moveOptions(state).map(row=>pitName(row.pit)+' · +'+row.gain+' in store'+
        (row.captured?' · capture '+row.captured:'')+(row.again?' · extra turn':'')+(row.finished?' · end':''));
    });
    const counts = current?.counts ?? state.counts;
    board.replaceChildren();
    const label = side => {
      const element = document.createElement('div');
      element.className = 'side' + (state.player === side && !state.finished ? ' active' : '');
      element.style.gridRow = side === 1 ? '1' : '4';
      element.textContent = playerNames[side] + (state.player === side && !state.finished ? ' · active' : '');
      return element;
    };
    const store = side => {
      const element = document.createElement('div');
      element.className = 'store store-' + playerNames[side].toLowerCase();
      const name = document.createElement('span');
      name.textContent = 'Store';
      const value = document.createElement('strong');
      value.textContent = counts[stores[side]];
      element.append(name, value);
      element.setAttribute('aria-label', pitName(stores[side]) + ', ' + value.textContent + ' seeds');
      if (current?.at === stores[side]) element.classList.add('last');
      return element;
    };
    function pit(index, side) {
      const button = document.createElement('button');
      const available = !move && !state.finished && state.player === side && counts[index] > 0;
      button.type = 'button';
      button.className = 'pit' + (available ? ' playable' : '') + (current?.at === index ? ' last' : '');
      button.style.gridRow = side === 1 ? '2' : '3';
      button.style.gridColumn = String(side === 1 ? 14 - index : index + 2);
      button.dataset.pit = index;
      button.disabled = !available;
      button.setAttribute('aria-label', pitName(index) + ', ' + counts[index] + ' seeds');
      const name = document.createElement('span');
      name.className = 'pit-label';
      name.textContent = index % 7 + 1;
      const value = document.createElement('strong');
      value.textContent = counts[index];
      button.append(name, value);
      button.addEventListener('click', () => {
        move = sow(state, index);
        frame = 0;
        log = [move.frames[0].text];
        draw();
        byId('step').focus();
      });
      return button;
    }
    board.append(label(1), store(1), store(0), ...[...pitGroups[1]].reverse().map(index => pit(index, 1)),
      ...pitGroups[0].map(index => pit(index, 0)), label(0));
    byId('step').disabled = !move;
    byId('back').disabled = !move || frame === 0;
    byId('frame-count').textContent = move ? 'Step ' + (frame + 1) + ' / ' + move.frames.length : '';
    byId('complete').disabled = !move;
    const winner = counts[6] === counts[13] ? 'Tie game.' : playerNames[counts[6] > counts[13] ? 0 : 1] + ' wins.';
    byId('status').textContent = current?.text ?? (state.finished ? winner : playerNames[state.player] +
      (state.again ? ' gets another turn.' : ' to play. Choose a highlighted pit.'));
    byId('history').replaceChildren(...log.slice(-5).map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  function advance(finish) {
    if (!move) return;
    const end = finish ? move.frames.length : frame + 2;
    log.push(...move.frames.slice(frame + 1, end).map(item => item.text));
    frame = end - 1;
    if (frame >= move.frames.length - 1) {
      state = move;
      move = null;
    }
    draw();
    if (!move) (board.querySelector('button:not(:disabled)') ?? byId('reset')).focus();
  }

  function reset() {
    state = position(scenario.value);
    log = [];
    move = null;
    frame = -1;
    draw();
  }
  byId('back').addEventListener('click', () => {
    if (!move || frame === 0) return;
    frame -= 1;
    log.pop();
    draw();
    if (frame === 0) byId('step').focus();
  });
  byId('step').addEventListener('click', () => advance(false));
  byId('complete').addEventListener('click', () => advance(true));
  byId('reset').addEventListener('click', reset);
  scenario.addEventListener('change', reset);
  reset();
}

if (typeof document !== 'undefined') {
  init();
  document.documentElement.dataset.ready = 'true';
}

export function moveOptions(state) {
  if(state.finished)return [];
  const store=stores[state.player];
  return pitGroups[state.player].filter(i=>state.counts[i]>0).map(pit=>{
    const {again,finished,captured,counts}=sow(state,pit);
    return {pit,again,finished,captured,gain:counts[store]-state.counts[store]};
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
    title.textContent='Compare legal moves';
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
