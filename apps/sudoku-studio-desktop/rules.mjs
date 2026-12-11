export const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const empty = Array.from({ length: 81 }, (_, i) => i);
export const row = i => Math.floor(i / 9);
export const col = i => i % 9;
const box = i => 3 * Math.floor(row(i) / 3) + Math.floor(col(i) / 3);
export const peers = empty.map(i => empty.filter(j => i !== j && (row(i) === row(j) || col(i) === col(j) || box(i) === box(j))));
export function candidates(grid, cell) {
  const used = new Set(peers[cell].map(peer => grid[peer]));
  return digits.filter(value => !used.has(value));
}

export function moveSelection(cell, direction) {
  const [dx,dy] = direction;
  const x = Math.max(0,Math.min(8,col(cell)+dx));
  const y = Math.max(0,Math.min(8,row(cell)+dy));
  return 9*y+x;
}
