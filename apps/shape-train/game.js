'use strict';

const shapeNames = ['circle', 'square', 'triangle'];
const descriptions = {
  circle: 'a circle. Round and smooth.',
  square: 'a square. Four equal sides.',
  triangle: 'a triangle. Three sides.',
};
const roundLength = 5;
const turn = document.querySelector('#turn');
const task = document.querySelector('#task');
const target = document.querySelector('#target');
const options = document.querySelector('#options');
const message = document.querySelector('#message');
const next = document.querySelector('#next');
const progress = [...document.querySelectorAll('#progress li')];
const cargoCount = document.querySelector('#cargo-count');
const story = document.querySelector('.story');
const finish = document.querySelector('#finished');
const finishTitle = document.querySelector('#finish-title');
const playAgain = document.querySelector('#play-again');
const sound = document.querySelector('#sound');
const soundLabel = document.querySelector('#sound-label');
const listen = document.querySelector('#listen');
const grownUpDialog = document.querySelector('#grown-up-dialog');
const practice = document.querySelector('#practice-round');
const narration = new Audio();

let soundOn = true;
let sequence = [];
let index = 0;
let mistakes = 0;
let matched = false;
let lastPosition = -1;
let twoShapes = false;

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const swap = Math.floor(Math.random() * (i + 1));
    [result[i], result[swap]] = [result[swap], result[i]];
  }
  return result;
}

function stopNarration() {
  narration.onended = null;
  narration.pause();
}

function playNarration(clips, once = false) {
  stopNarration();
  if ((!soundOn && !once) || document.hidden) return;

  function playClip(position) {
    narration.src = `audio/${clips[position]}.wav`;
    narration.onended = position + 1 < clips.length ? () => playClip(position + 1) : null;
    // Speech supplements the visible prompts. A blocked player leaves the round usable.
    narration.play().catch(() => {});
  }
  playClip(0);
}

function say(...clips) {
  playNarration(clips);
}

function updateSound() {
  sound.setAttribute('aria-pressed', String(soundOn));
  soundLabel.textContent = soundOn ? 'Sound on' : 'Sound off';
  listen.setAttribute('aria-label', soundOn ? 'Listen to the instruction' : 'Listen once while sound is off');
}

function hearCurrentPrompt(once = false) {
  const clips = !finish.hidden ? ['done', 'outdoors']
    : matched || mistakes >= 2 ? [sequence[index]]
    : [index === 0 ? 'welcome' : 'next'];
  playNarration(clips, once);
}

function makeCar(shape) {
  const car = document.createElement('button');
  car.type = 'button';
  car.className = 'car';
  car.dataset.shape = shape;

  const symbol = document.createElement('span');
  symbol.className = 'shape';
  symbol.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'car-label';
  label.textContent = shape[0].toUpperCase() + shape.slice(1);
  car.append(symbol, label);
  car.addEventListener('click', () => choose(car));
  return car;
}

function showTurn() {
  const shape = sequence[index];
  const variants = ['standard', 'standard', 'standard', 'small', 'tilted'];
  turn.dataset.steps = String(index + 1);
  target.dataset.shape = shape;
  target.dataset.variant = variants[index];
  target.setAttribute('aria-label', `Shape to match: ${shape}`);
  const choices = shuffle(twoShapes || index < 2 ? shapeNames.slice(0, 2) : shapeNames);
  const position = choices.indexOf(shape);
  // Change the answer's screen position across turns to invite comparison.
  if (choices.length > 2 && position === lastPosition) choices.push(choices.shift());
  lastPosition = choices.indexOf(shape);
  options.dataset.count = String(choices.length);
  options.replaceChildren(...choices.map(makeCar));
  matched = false;
  mistakes = 0;
  next.hidden = true;
  message.textContent = 'Tap the matching car.';
}

function choose(car) {
  if (matched) return;
  const shape = sequence[index];
  if (car.dataset.shape !== shape) {
    mistakes += 1;
    if (mistakes === 1) {
      message.textContent = 'Try another car.';
      say('try');
    } else {
      options.querySelector(`[data-shape="${shape}"]`).classList.add('is-hinted');
      message.textContent = 'Look for the outlined car.';
      say(shape);
    }
    return;
  }

  matched = true;
  car.classList.remove('is-hinted');
  car.classList.add('is-matched');
  for (const option of options.children) {
    option.setAttribute('aria-disabled', 'true');
    option.tabIndex = -1;
  }
  progress[index].dataset.shape = shape;
  progress[index].firstElementChild.classList.add('shape');
  progress[index].classList.add('is-loaded');
  progress[index].setAttribute('aria-label', `Loaded ${shape}`);
  cargoCount.textContent = `${index + 1} of ${roundLength} loaded`;
  message.textContent = `It’s ${descriptions[shape]}`;
  next.firstChild.textContent = index === roundLength - 1 ? 'All aboard ' : 'Next shape ';
  next.hidden = false;
  next.focus({ preventScroll: true });
  say('match', shape);
}

function startRound() {
  const first = shuffle(shapeNames.slice(0, 2));
  sequence = [...first, twoShapes ? first[0] : 'triangle', 'circle', 'square'];
  index = 0;
  lastPosition = -1;
  story.classList.remove('is-ready');
  progress.forEach(car => {
    delete car.dataset.shape;
    car.classList.remove('is-loaded');
    car.firstElementChild.classList.remove('shape');
    car.setAttribute('aria-label', 'Empty car');
  });
  cargoCount.textContent = `0 of ${roundLength} loaded`;
  finish.hidden = true;
  turn.hidden = false;
  showTurn();
}

next.addEventListener('click', () => {
  if (!matched) return;
  index += 1;
  if (index === roundLength) {
    turn.hidden = true;
    finish.hidden = false;
    story.classList.add('is-ready');
    finishTitle.focus({ preventScroll: true });
    say('done', 'outdoors');
  } else {
    showTurn();
    task.focus({ preventScroll: true });
    say('next');
  }
});

playAgain.addEventListener('click', () => {
  startRound();
  task.focus({ preventScroll: true });
  say('welcome');
});

sound.addEventListener('click', () => {
  soundOn = !soundOn;
  updateSound();
  if (!soundOn) stopNarration();
  else hearCurrentPrompt();
});

listen.addEventListener('click', () => {
  hearCurrentPrompt(true);
});

document.querySelector('#grown-ups').addEventListener('click', () => {
  stopNarration();
  practice.textContent = twoShapes ? 'Start a mixed round' : 'Start a two-shape round';
  grownUpDialog.showModal();
});

practice.addEventListener('click', () => {
  twoShapes = !twoShapes;
  grownUpDialog.close();
  startRound();
  task.focus({ preventScroll: true });
  say('welcome');
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopNarration();
});

startRound();
