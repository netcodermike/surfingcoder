const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // east, south, west, north

export function replay(map, commands) {
  const startRow = map.findIndex(row => row.includes('S'));
  let x = map[startRow].indexOf('S'), y = startRow, heading = 0, collisions = 0;
  const frames = [{ x, y, heading, collisions, atGoal: false }];
  if (!/^[FLR]*$/.test(commands)) throw new RangeError('Use only F, L and R commands.');
  for (const command of commands) {
    let hit = false;
    if (command === 'F') {
      const [dx, dy] = directions[heading];
      const tile = map[y+dy]?.[x+dx];
      hit = !tile || tile === '#';
      if (hit) collisions++;
      else { x += dx; y += dy; }
    } else heading = (heading + (command === 'R' ? 1 : 3)) % directions.length;
    frames.push({ x, y, heading, collisions, command, hit, atGoal: map[y][x] === 'G' });
  }
  return frames;
}
