export const initial = [
  [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
  [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
  [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],
];

export function stepTime(step, bpm, swing) {
  if (!Number.isInteger(step) || step < 0 || step > 15 || !Number.isFinite(bpm)
      || !Number.isFinite(swing) || bpm < 30 || bpm > 240 || swing < 0 || swing > .45) {
    throw new RangeError('Choose a step 0–15, tempo 30–240 and swing 0–45%.');
  }
  return (step + (step % 2 ? swing : 0)) * 15 / bpm;
}

export function validate(pattern) {
  const validRow = row => Array.isArray(row) && row.length === 16
    && Array.from(row).every(value => value === 0 || value === 1);
  if (!Array.isArray(pattern) || pattern.length !== 3 || !Array.from(pattern).every(validRow)) {
    throw new TypeError('Expected three rows of sixteen binary steps.');
  }
  return pattern;
}
