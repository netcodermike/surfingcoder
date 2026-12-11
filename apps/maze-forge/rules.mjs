export const steps = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function neighbor(cell, direction, columns, rows) {
  const [dx,dy] = steps[direction];
  const x = cell%columns+dx, y = Math.floor(cell/columns)+dy;
  return x < 0 || x >= columns || y < 0 || y >= rows ? -1 : y*columns+x;
}

export function findRoute(passages, columns, rows, start, goal) {
  const previous = new Map([[start, null]]);
  const queue = [start];
  for (const cell of queue) {
    if (cell === goal) {
      const route = [];
      for (let point = goal; point != null; point = previous.get(point)) route.push(point);
      return route.reverse();
    }
    for (let direction = 0; direction < steps.length; direction++) {
      const target = neighbor(cell, direction, columns, rows);
      if (!passages[target] || previous.has(target)) continue;
      previous.set(target, cell);
      queue.push(target);
    }
  }
  return [];
}
