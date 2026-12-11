export function vectors(lines) {
  const tokens = lines.map(line => line.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? []);
  const frequencies = new Map();
  const documents = tokens.map(row => {
    const terms = new Map();
    for (const token of row) terms.set(token, (terms.get(token) ?? 0) + 1);
    for (const term of terms.keys()) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
    return terms;
  });
  const vocab = [...frequencies.keys()].sort();
  const idf = vocab.map(term => Math.log((1 + lines.length) / (1 + frequencies.get(term))) + 1);
  const values = documents.map((terms, index) =>
    vocab.map((term, column) => (terms.get(term) ?? 0) / (tokens[index].length || 1) * idf[column]));
  return { vocab, values };
}

export function cosine(a, b) {
  if (a.length !== b.length) throw new RangeError('Similarity requires matching vector dimensions.');
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] ** 2;
    bb += b[i] ** 2;
  }
  if (!aa || !bb) return 0;
  const ratio = dot / Math.sqrt(aa * bb);
  return Math.min(1, Math.max(-1, ratio));
}

export function buildMap(lines, minimum = 0) {
  if (!Number.isFinite(minimum) || minimum < 0 || minimum > 1) {
    throw new RangeError('Similarity must be between 0% and 100%.');
  }
  const { vocab, values } = vectors(lines);
  const documents = lines.map(text => ({text, matches: []}));
  const norms = values.map(vector => Math.sqrt(vector.reduce((sum, value) => sum + value ** 2, 0)));
  for (let left = 0; left < lines.length; left++) {
    for (let right = left + 1; right < lines.length; right++) {
      if (!norms[left] || !norms[right]) continue;
      const score = cosine(values[left], values[right]);
      const similarity = score > 1 - 4 * Number.EPSILON ? 1 : score;
      if (similarity <= 0 || similarity < minimum) continue;
      documents[left].matches.push({ index: right, text: lines[right], similarity });
      documents[right].matches.push({ index: left, text: lines[left], similarity });
    }
  }
  for (const item of documents) {
    item.matches.sort((a, b) => b.similarity - a.similarity || a.index - b.index);
    item.matches.length = Math.min(3, item.matches.length);
  }
  return { vocab, values, documents };
}

export function neighbors(lines) {
  return buildMap(lines).documents;
}
