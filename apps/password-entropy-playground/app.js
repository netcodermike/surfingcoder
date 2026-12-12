import { $, field, button, on, show, plot } from './ui.js';
import { entropy, passphrase, words, wordsForBits } from './src/core.js';

$('controls').innerHTML =
  field('Uniform alphabet size', 'alphabet', 'number', 94, 'min="2" max="1000000" required') +
  field('Random character count', 'length', 'number', 16, 'min="1" max="1000" required') +
  field('Random word count', 'count', 'number', 12, 'min="4" max="20" required') +
  button('Compare entropy models', 'compare') +
  button('Match character model', 'match') +
  button('Generate local passphrase', 'generate');

function value(id) {
  const field = $(id);
  if (!field.checkValidity()) {
    throw new Error(`${field.labels[0].textContent} must be a whole number from ${field.min} to ${field.max}.`);
  }
  return field.valueAsNumber;
}

function characterBits() {
  return entropy(value('alphabet'), value('length'));
}

function draw() {
  $('metric').textContent = '';
  show('');
  plot([]);
  const bits = characterBits();
  const wordBits = entropy(words.length, value('count'));
  const equivalent = wordsForBits(bits);
  $('metric').textContent = bits.toFixed(1) + ' bits';
  show(`Uniform character model: ${bits.toFixed(2)} bits
Uniform word model: ${wordBits.toFixed(2)} bits
Word-list size: ${words.length}
Minimum words to match the character model: ${equivalent}

These values apply only to independent, uniformly random generation. They do not estimate the strength of a human-chosen password. No existing password is requested.`);
  plot(Array.from({length: 20}, (_, i) => entropy(words.length, i + 1)));
}

on('compare', draw);
on('match', () => {
  const count = wordsForBits(characterBits());
  if (count > 20) throw new Error(`Matching this model requires ${count} words. This generator supports up to 20.`);
  $('count').value = Math.max(4, count);
  draw();
});
on('generate', () => {
  draw();
  $('output').textContent += '\n\nGenerated on this device:\n' + passphrase(value('count'));
  $('status').textContent = 'Generated with Web Crypto and rejection sampling. This app does not save the result.';
});

for (const id of ['alphabet', 'length', 'count']) {
  $(id).addEventListener('input', () => {
    $('status').textContent = '';
    $('metric').textContent = '';
    show('');
    plot([]);
  });
}

draw();
