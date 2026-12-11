export function adjacent(a, b) {
  return a.length === b.length && [...a].filter((letter, i) => letter !== b[i]).length === 1;
}

export function shortestLadder(start, goal, words, used = []) {
  const queue = [start];
  const visited = new Set([...used, start]);
  const previous = new Map([[start, null]]);
  for (const word of queue) {
    if (word === goal) {
      const ladder = [];
      for (let current = goal; current !== null; current = previous.get(current)) ladder.push(current);
      return ladder.reverse();
    }
    for (const candidate of words) {
      if (visited.has(candidate) || !adjacent(word, candidate)) continue;
      visited.add(candidate);
      previous.set(candidate, word);
      queue.push(candidate);
    }
  }
  return null;
}
