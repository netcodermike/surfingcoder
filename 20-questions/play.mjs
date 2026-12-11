import { groups, subjects } from './deck.mjs';
import { limit, nextTurn } from './game.mjs';

const $ = id => document.getElementById(id);
const answerButtons = [...document.querySelectorAll('[data-answer]')];
const labels = { yes: 'Yes', no: 'No', skip: 'Not sure' };
const history = [];
let turn;
let playing = false;
const category = $('category');
for (const [value, label] of Object.entries(groups)) category.add(new Option(label, value));

for (const [group, label] of Object.entries(groups)) {
  const entry = document.createElement('div');
  entry.dataset.group = group;
  const heading = document.createElement('h3');
  heading.textContent = label;
  const list = document.createElement('p');
  list.textContent = subjects.filter(subject => subject.group === group)
    .map(subject => subject.name.replace(/^(a|an) /, '')).join(' · ');
  entry.append(heading, list);
  $('catalog-list').append(entry);
}

function render(focus = false) {
  turn = playing ? nextTurn(history, category.value) : null;
  const active = turn?.kind === 'clue' || turn?.kind === 'guess';
  $('used').textContent = history.length;
  $('progress').value = history.length;
  $('turn-label').textContent = !playing ? 'Ready to play'
    : active ? (turn.kind === 'guess' ? 'Making a guess' : `Question ${history.length + 1} of ${limit}`)
      : 'Round complete';
  $('start').hidden = playing;
  $('actions').hidden = !playing;
  $('undo').disabled = !history.length;
  category.disabled = playing;
  for (const entry of $('catalog-list').children) entry.hidden = Boolean(category.value && category.value !== entry.dataset.group);
  $('possible').hidden = !active;
  $('possible').textContent = active ? turn.matches + (turn.matches === 1 ? ' possible answer' : ' possible answers') : '';
  for (const button of answerButtons) {
    button.hidden = !active || (button.dataset.answer === 'skip' && turn.kind === 'guess');
  }

  if (!turn) {
    $('prompt').textContent = 'Pick something familiar.';
    $('detail').textContent = category.value ? 'Choose one item from '+groups[category.value].toLowerCase()+' and keep it to yourself.'
      : 'Think of an animal, everyday object, food, place, or something you’d find by the ocean. Keep it to yourself.';
  } else if (active) {
    $('prompt').textContent = turn.prompt;
    $('detail').textContent = turn.kind === 'guess' ? 'Did the computer get it right?' : 'Answer yes or no. Choose Not sure to skip this clue.';
  } else if (turn.kind === 'won') {
    $('prompt').textContent = `I guessed it: ${turn.subject.name}!`;
    $('detail').textContent = `It took ${history.length} ${history.length === 1 ? 'question' : 'questions'}.`;
  } else {
    $('prompt').textContent = 'You stumped me!';
    const reasons = {
      limit: 'I ran out of questions.',
      rejected: 'You ruled out every remaining guess.',
      conflict: 'No catalog answers match those clues.',
    };
    $('detail').textContent = reasons[turn.reason] + ' Try a new round or undo your last answer.';
  }

  $('empty-log').hidden = history.length > 0;
  $('log').replaceChildren(...history.slice().reverse().map(entry => {
    const row = document.createElement('li');
    const response = document.createElement('strong');
    response.textContent = labels[entry.answer];
    row.append(`${entry.turn.prompt} `, response);
    return row;
  }));
  if (focus) $('prompt').focus({ preventScroll: true });
}

category.addEventListener('change', () => render());
$('start').addEventListener('click', () => {
  playing = true;
  $('catalog').open = false;
  render(true);
});
$('restart').addEventListener('click', () => {
  playing = false;
  history.length = 0;
  render();
  $('start').focus();
});
$('undo').addEventListener('click', () => {
  history.pop();
  render(true);
});
for (const button of answerButtons) {
  button.addEventListener('click', () => {
    if (button.hidden) return;
    history.push({ turn, answer: button.dataset.answer });
    render(true);
  });
}

render();
