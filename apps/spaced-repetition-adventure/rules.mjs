export function parseDeck(source) {
  const lines=source.split(/\r?\n/).filter(line => line.trim() && !line.trimStart().startsWith('#'));
  const cards=lines.map(line => line.split('\t').map(field => field.trim()));
  if (!cards.length || cards.some(card => card.length !== 2 || card.some(field => !field))) {
    throw new RangeError('Each card needs a question and answer separated by one tab.');
  }
  return [...new Map(cards.map(card => [JSON.stringify(card),card])).values()];
}

export function nextDue(deck, reviews, now) {
  let earliest=Infinity;
  for (const card of deck) {
    const due=reviews[JSON.stringify(card)]?.due;
    if (Number.isFinite(due) && due > now) earliest=Math.min(due,earliest);
  }
  return Number.isFinite(earliest) && earliest <= 8.64e15 ? earliest : null;
}
