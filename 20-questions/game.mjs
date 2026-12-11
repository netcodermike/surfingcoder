import { questions, subjects } from './deck.mjs';

export const limit = 20;

export function nextTurn(history, category = '') {
  let clueMatches = category ? subjects.filter(subject => subject.group === category) : subjects;
  const rejected = new Set();
  const asked = new Set();
  for (const { turn, answer } of history) {
    if (turn.kind === 'guess') {
      if (answer === 'yes') return { kind: 'won', subject: turn.subject };
      if (answer === 'no') rejected.add(turn.subject.id);
      continue;
    }
    asked.add(turn.key);
    if (answer !== 'skip') {
      clueMatches = clueMatches.filter(subject => subject.traits.has(turn.key) === (answer === 'yes'));
    }
  }

  const candidates = clueMatches.filter(subject => !rejected.has(subject.id));
  const matches = candidates.length;
  if (!matches || history.length >= limit) {
    return { kind: 'lost', matches, reason: matches ? 'limit' : clueMatches.length ? 'rejected' : 'conflict' };
  }

  let bestKey;
  let bestSplit = 0;
  for (const key of Object.keys(questions)) {
    if (asked.has(key)) continue;
    const yes = candidates.filter(subject => subject.traits.has(key)).length;
    const smallerSide = Math.min(yes, candidates.length - yes);
    if (smallerSide > bestSplit) {
      bestKey = key;
      bestSplit = smallerSide;
    }
  }

  // Keep the last question available for a guess, even if some clues were skipped.
  if (!bestKey || history.length === limit - 1) {
    const [subject] = candidates;
    return { kind: 'guess', subject, matches, prompt: `Is it ${subject.name}?` };
  }

  return { kind: 'clue', key: bestKey, matches, prompt: questions[bestKey] };
}
